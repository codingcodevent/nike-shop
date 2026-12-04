"""Tests for promo codes, Telegram promo delivery, orders, and product analytics."""

from __future__ import annotations

from tests.conftest import build_telegram_init_data

ADMIN_ID = 6146333627
MODERATOR_ID = 5065091729
CUSTOMER_ID = 555666777


async def test_promo_lifecycle_order_analytics_and_notifications(
    api_client,
    test_settings,
) -> None:
    """Verify promo creation/delivery, checkout persistence, stats, and order status alerts."""
    client, mock_session = api_client
    bot_token = test_settings.BOT_TOKEN.get_secret_value()

    mod_headers = {
        "X-Telegram-Init-Data": build_telegram_init_data(
            user_id=MODERATOR_ID, bot_token=bot_token, first_name="Mod"
        )
    }
    admin_headers = {
        "X-Telegram-Init-Data": build_telegram_init_data(
            user_id=ADMIN_ID, bot_token=bot_token, first_name="Admin"
        )
    }
    cust_headers = {
        "X-Telegram-Init-Data": build_telegram_init_data(
            user_id=CUSTOMER_ID, bot_token=bot_token, first_name="Aziz"
        )
    }

    # 1. Moderator creates a 20% promo code with per_user_limit=1
    promo_res = await client.post(
        "/api/admin/promos",
        headers=mod_headers,
        json={
            "code": "spring20",
            "discount_type": "percent",
            "discount_value": 20,
            "min_order_amount": 50,
            "max_uses": 10,
            "per_user_limit": 1,
            "note": "Test promo",
        },
    )
    assert promo_res.status_code == 201
    promo = promo_res.json()
    assert promo["code"] == "SPRING20"

    # Moderator sends promo to customer via Bot API
    send_res = await client.post(
        f"/api/admin/promos/{promo['id']}/send",
        headers=mod_headers,
        json={"telegram_id": CUSTOMER_ID, "custom_message": "Sizga sovg'a!"},
    )
    assert send_res.status_code == 200
    assert any(
        int(m.chat_id) == CUSTOMER_ID and "SPRING20" in m.text
        for m in mock_session.sent_messages
    )

    # 2. Pick product #1 (Nike Air Force 1 '07, price 129.00) and record view + cart_add
    boot = (await client.get("/api/store/bootstrap", headers=cust_headers)).json()
    af1 = next(p for p in boot["products"] if p["slug"] == "af1-07")

    assert (
        await client.post(
            "/api/store/events",
            headers=cust_headers,
            json={"product_id": af1["id"], "event_type": "view"},
        )
    ).status_code == 202
    assert (
        await client.post(
            "/api/store/events",
            headers=cust_headers,
            json={"product_id": af1["id"], "event_type": "view"},
        )
    ).status_code == 202
    assert (
        await client.post(
            "/api/store/events",
            headers=cust_headers,
            json={"product_id": af1["id"], "event_type": "cart_add"},
        )
    ).status_code == 202

    # 3. Validate promo code against subtotal 258.00 (qty 2 * 129)
    val_low = await client.post(
        "/api/store/promo/validate",
        headers=cust_headers,
        json={"code": "SPRING20", "subtotal": 40.0},
    )
    assert val_low.json()["valid"] is False

    val_ok = await client.post(
        "/api/store/promo/validate",
        headers=cust_headers,
        json={"code": "SPRING20", "subtotal": 258.0},
    )
    assert val_ok.json()["valid"] is True
    assert val_ok.json()["discount_amount"] == 51.6
    assert val_ok.json()["final_total"] == 206.4

    # 4. Customer submits order with SPRING20
    order_res = await client.post(
        "/api/store/orders",
        headers=cust_headers,
        json={
            "customer_name": "Aziz Karimov",
            "customer_phone": "+998901234567",
            "customer_address": "Toshkent, Chilonzor 7",
            "delivery_method": "courier",
            "promo_code": "SPRING20",
            "items": [
                {
                    "product_id": af1["id"],
                    "color": "Light Bone",
                    "size": 42,
                    "qty": 2,
                }
            ],
        },
    )
    assert order_res.status_code == 201
    order = order_res.json()
    assert order["subtotal_amount"] == 258.0
    assert order["discount_amount"] == 51.6
    assert order["total_amount"] == 206.4
    assert order["promo_code_text"] == "SPRING20"

    # Bot notified Admin and Customer
    assert any(
        int(m.chat_id) == ADMIN_ID and order["order_number"] in m.text
        for m in mock_session.sent_messages
    )
    assert any(
        int(m.chat_id) == CUSTOMER_ID and order["order_number"] in m.text
        for m in mock_session.sent_messages
    )

    # Reusing single-use promo code by same customer must be rejected
    reuse = await client.post(
        "/api/store/promo/validate",
        headers=cust_headers,
        json={"code": "SPRING20", "subtotal": 129.0},
    )
    assert reuse.json()["valid"] is False

    # 5. Admin inspects Dashboard KPIs and per-product statistics
    overview = (
        await client.get("/api/admin/dashboard/overview?days=14", headers=admin_headers)
    ).json()
    assert overview["kpis"]["total_revenue"] == 206.4
    assert overview["kpis"]["total_orders"] == 1
    assert overview["kpis"]["total_views"] == 2
    assert overview["kpis"]["total_cart_adds"] == 1
    assert overview["kpis"]["conversion_rate"] == 50.0
    assert len(overview["daily_series"]) == 14

    pstats = (
        await client.get(
            "/api/admin/dashboard/products-stats?sort_by=revenue",
            headers=admin_headers,
        )
    ).json()
    af1_stat = next(r for r in pstats if r["id"] == af1["id"])
    assert af1_stat["views_count"] == 2
    assert af1_stat["cart_adds_count"] == 1
    assert af1_stat["units_sold"] == 2
    assert af1_stat["revenue_total"] == 258.0
    assert af1_stat["stock_qty"] == 23

    # 6. Admin updates order status -> customer gets Telegram alert
    status_res = await client.patch(
        f"/api/admin/orders/{order['id']}/status",
        headers=admin_headers,
        json={"status": "delivering", "notify_customer": True},
    )
    assert status_res.status_code == 200
    assert status_res.json()["status"] == "delivering"
    assert any(
        int(m.chat_id) == CUSTOMER_ID and "Yetkazib berilmoqda" in m.text
        for m in mock_session.sent_messages
    )

    # Customer sees order in /api/store/orders/my
    my_orders = (await client.get("/api/store/orders/my", headers=cust_headers)).json()
    assert len(my_orders) == 1
    assert my_orders[0]["status"] == "delivering"
