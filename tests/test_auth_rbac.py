"""Tests for Telegram initData verification, OTP login, /admin bot flow, and RBAC."""

from __future__ import annotations

import re
import time

from bot.db.repositories.user_repo import UserRepository
from tests.conftest import (
    build_telegram_init_data,
    make_callback_update,
    make_text_update,
)

ADMIN_ID = 6146333627
MODERATOR_ID = 5065091729
CUSTOMER_ID = 111222333


async def test_telegram_init_data_auth_and_tamper_rejection(
    api_client,
    test_settings,
) -> None:
    """Verify valid, tampered, and expired initData behavior."""
    client, _ = api_client
    token = test_settings.BOT_TOKEN.get_secret_value()

    valid_init = build_telegram_init_data(
        user_id=ADMIN_ID, bot_token=token, first_name="Boss", username="admin_boss"
    )
    res = await client.post("/api/auth/telegram", json={"init_data": valid_init})
    assert res.status_code == 200
    body = res.json()
    assert body["role"] == "admin"
    assert body["telegram_id"] == ADMIN_ID
    assert body["token"]

    # Tampered hash must be rejected
    tampered = valid_init[:-4] + "dead"
    res_tampered = await client.post("/api/auth/telegram", json={"init_data": tampered})
    assert res_tampered.status_code == 401

    # Expired auth_date must be rejected
    expired_init = build_telegram_init_data(
        user_id=ADMIN_ID,
        bot_token=token,
        auth_date=int(time.time()) - (test_settings.INIT_DATA_TTL_SECONDS + 120),
    )
    res_expired = await client.post("/api/auth/telegram", json={"init_data": expired_init})
    assert res_expired.status_code == 401


async def test_rbac_strict_boundary_between_admin_moderator_and_customer(
    api_client,
    test_settings,
    db_session_factory,
) -> None:
    """Verify Moderator can manage products & promos but gets 403 on Admin-only endpoints."""
    client, _ = api_client
    bot_token = test_settings.BOT_TOKEN.get_secret_value()

    async with db_session_factory() as session:
        repo = UserRepository(session)
        cust = await repo.get_or_create(
            telegram_id=CUSTOMER_ID, username="cust_user", tg_first_name="Customer"
        )
        await repo.complete_registration(cust, "Vali", "Aliyev", "+998901112233")
        await session.commit()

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
            user_id=CUSTOMER_ID, bot_token=bot_token, first_name="Cust"
        )
    }

    # Customer blocked from staff endpoints
    assert (await client.get("/api/admin/products", headers=cust_headers)).status_code == 403
    assert (await client.get("/api/admin/promos", headers=cust_headers)).status_code == 403
    assert (await client.get("/api/admin/dashboard/overview", headers=cust_headers)).status_code == 403

    # Moderator allowed on products & promos
    assert (await client.get("/api/admin/products", headers=mod_headers)).status_code == 200
    assert (await client.get("/api/admin/promos", headers=mod_headers)).status_code == 200
    rec_res = await client.get("/api/admin/promos/recipients", headers=mod_headers)
    assert rec_res.status_code == 200
    # Moderator must NOT receive customer phone numbers via promo recipients
    for rec in rec_res.json():
        assert "phone_number" not in rec

    # Moderator blocked (403) from Admin-only analytics, orders, users, settings, audit
    for admin_only_url in (
        "/api/admin/dashboard/overview",
        "/api/admin/dashboard/products-stats",
        "/api/admin/orders",
        "/api/admin/users",
        "/api/admin/settings",
        "/api/admin/audit-logs",
    ):
        r = await client.get(admin_only_url, headers=mod_headers)
        assert r.status_code == 403, f"Expected 403 for moderator on {admin_only_url}"

    # Admin allowed on every endpoint
    for admin_only_url in (
        "/api/admin/dashboard/overview",
        "/api/admin/dashboard/products-stats",
        "/api/admin/orders",
        "/api/admin/users",
        "/api/admin/settings",
        "/api/admin/audit-logs",
    ):
        r = await client.get(admin_only_url, headers=admin_headers)
        assert r.status_code == 200

    # Admin can promote customer -> moderator, and cannot demote env-locked Admin
    promote = await client.patch(
        f"/api/admin/users/{CUSTOMER_ID}/role",
        headers=admin_headers,
        json={"role": "moderator"},
    )
    assert promote.status_code == 200
    assert promote.json()["role"] == "moderator"
    assert (await client.get("/api/admin/products", headers=cust_headers)).status_code == 200

    demote_env_admin = await client.patch(
        f"/api/admin/users/{ADMIN_ID}/role",
        headers=admin_headers,
        json={"role": "customer"},
    )
    assert demote_env_admin.status_code == 400


async def test_bot_admin_command_and_otp_browser_login(
    bot_and_dp,
    api_client,
    test_settings,
) -> None:
    """Verify /admin bypasses registration middleware and issues single-use browser OTP."""
    bot, dp, mock_session = bot_and_dp
    client, _ = api_client

    # Unauthorized customer trying /admin gets denied
    await dp.feed_update(
        bot, make_text_update(update_id=101, user_id=CUSTOMER_ID, text="/admin")
    )
    assert "huquqi mavjud emas" in mock_session.sent_messages[-1].text

    # Unregistered Moderator trying /admin receives WebApp panel button directly
    await dp.feed_update(
        bot, make_text_update(update_id=102, user_id=MODERATOR_ID, text="/admin")
    )
    msg = mock_session.sent_messages[-1]
    assert "Moderator Panel" in msg.text
    btn = msg.reply_markup.inline_keyboard[0][0]
    assert btn.web_app is not None
    assert btn.web_app.url == test_settings.admin_webapp_url

    # Moderator requests OTP for browser login
    await dp.feed_update(
        bot,
        make_callback_update(
            update_id=103, user_id=MODERATOR_ID, data="admin_browser_otp"
        ),
    )
    otp_text = mock_session.sent_messages[-1].text
    match = re.search(r"<code>(\d{6})</code>", otp_text)
    assert match is not None
    otp_code = match.group(1)

    # First OTP login succeeds and returns bearer token
    login_res = await client.post("/api/auth/otp-login", json={"code": otp_code})
    assert login_res.status_code == 200
    bearer = login_res.json()["token"]
    assert login_res.json()["role"] == "moderator"

    me_res = await client.get(
        "/api/auth/me", headers={"Authorization": f"Bearer {bearer}"}
    )
    assert me_res.status_code == 200
    assert me_res.json()["telegram_id"] == MODERATOR_ID

    # Reusing same OTP fails
    replay_res = await client.post("/api/auth/otp-login", json={"code": otp_code})
    assert replay_res.status_code == 401
