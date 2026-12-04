"""Tests for product catalog seeding, Moderator CRUD, discounts, soft-delete, and image upload."""

from __future__ import annotations

from tests.conftest import build_telegram_init_data

MODERATOR_ID = 5065091729

# Minimal valid 1x1 PNG header + body bytes
TINY_PNG = (
    b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
    b"\x08\x02\x00\x00\x00\x90wS\xde\x00\x00\x00\x0cIDATx\x9cc`\xf8\xcf\xc0"
    b"\x00\x00\x03\x01\x01\x00\xc9\xfe\x92\xef\x00\x00\x00\x00IEND\xaeB`\x82"
)


async def test_store_bootstrap_seeded_with_initial_8_products(api_client) -> None:
    """Verify initial 8 sneakers, brands, and categories are seeded into SQLite."""
    client, _ = api_client
    res = await client.get("/api/store/bootstrap")
    assert res.status_code == 200
    data = res.json()
    assert len(data["products"]) == 8
    assert any(p["slug"] == "af1-07" for p in data["products"])
    assert len(data["brands"]) == 4
    assert len(data["categories"]) == 8


async def test_moderator_product_crud_discount_upload_and_soft_delete(
    api_client,
    test_settings,
) -> None:
    """Verify full Moderator workflow: image upload, add product, edit, skidka, archive/restore."""
    client, _ = api_client
    mod_headers = {
        "X-Telegram-Init-Data": build_telegram_init_data(
            user_id=MODERATOR_ID,
            bot_token=test_settings.BOT_TOKEN.get_secret_value(),
            first_name="Moderator",
        )
    }

    # 1. Invalid upload extension rejected
    bad_ext = await client.post(
        "/api/admin/uploads/image",
        headers=mod_headers,
        files={"file": ("script.txt", b"hello", "text/plain")},
    )
    assert bad_ext.status_code == 400

    # 2. Spoofed .jpg with non-image bytes rejected
    bad_magic = await client.post(
        "/api/admin/uploads/image",
        headers=mod_headers,
        files={"file": ("fake.jpg", b"not-an-image", "image/jpeg")},
    )
    assert bad_magic.status_code == 400

    # 3. Valid PNG upload succeeds and file is served under /uploads/
    up_res = await client.post(
        "/api/admin/uploads/image",
        headers=mod_headers,
        files={"file": ("jordan.png", TINY_PNG, "image/png")},
    )
    assert up_res.status_code == 200
    uploaded_url = up_res.json()["url"]
    assert uploaded_url.startswith("/uploads/")
    served = await client.get(uploaded_url)
    assert served.status_code == 200
    assert served.content == TINY_PNG

    # 4. Create product with uploaded image
    create_res = await client.post(
        "/api/admin/products",
        headers=mod_headers,
        json={
            "name": "Nike Jordan Retro High",
            "short_name": "Jordan Retro",
            "brand_slug": "nike",
            "price": 200.0,
            "discount_percent": 0,
            "description_uz": "Yangi original Jordan modeli",
            "description_en": "Original Jordan Retro High",
            "sizes": [40, 41, 42],
            "colors": [{"name": "Bred", "hex": "#dc2626", "image": uploaded_url}],
            "category_slugs": ["lifestyle", "classic"],
            "primary_image": uploaded_url,
            "stock_qty": 15,
            "is_trending": True,
        },
    )
    assert create_res.status_code == 201
    prod = create_res.json()
    prod_id = prod["id"]
    assert prod["price"] == 200.0
    assert prod["discountPercent"] == 0

    # Storefront bootstrap immediately includes the new product
    boot = (await client.get("/api/store/bootstrap")).json()
    assert any(p["id"] == prod_id for p in boot["products"])

    # 5. Apply 25% discount (skidka)
    disc_res = await client.patch(
        f"/api/admin/products/{prod_id}/discount",
        headers=mod_headers,
        json={"discount_percent": 25},
    )
    assert disc_res.status_code == 200
    disc_prod = disc_res.json()
    assert disc_prod["originalPrice"] == 200.0
    assert disc_prod["price"] == 150.0
    assert disc_prod["discountPercent"] == 25
    assert "sale" in disc_prod["categories"]

    # Remove discount -> original price restored
    clear_disc = await client.patch(
        f"/api/admin/products/{prod_id}/discount",
        headers=mod_headers,
        json={"discount_percent": 0},
    )
    assert clear_disc.status_code == 200
    assert clear_disc.json()["price"] == 200.0
    assert clear_disc.json()["originalPrice"] is None
    assert "sale" not in clear_disc.json()["categories"]

    # 6. Soft delete hides product from storefront, keeps it in archived list
    del_res = await client.delete(f"/api/admin/products/{prod_id}", headers=mod_headers)
    assert del_res.status_code == 200
    assert del_res.json()["isActive"] is False

    boot_after = (await client.get("/api/store/bootstrap")).json()
    assert all(p["id"] != prod_id for p in boot_after["products"])

    archived = (
        await client.get("/api/admin/products?status=archived", headers=mod_headers)
    ).json()
    assert any(p["id"] == prod_id for p in archived)

    # 7. Restore brings product back
    restore_res = await client.post(
        f"/api/admin/products/{prod_id}/restore", headers=mod_headers
    )
    assert restore_res.status_code == 200
    assert restore_res.json()["isActive"] is True
