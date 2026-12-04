"""Integration tests for FastAPI SPA serving, static assets, and API route precedence."""

from __future__ import annotations

from pathlib import Path


async def test_spa_routes_and_static_assets(api_client) -> None:
    """Verify React SPA index, nested routes, sneaker images, and API 404 behavior."""
    client, _ = api_client

    dist_index = Path(__file__).resolve().parent.parent / "frontend" / "dist" / "index.html"
    assert dist_index.exists(), "frontend/dist/index.html must be built before running SPA tests"

    for route in ("/", "/admin", "/shop/all", "/product/af1-07", "/cart", "/profile"):
        res = await client.get(route)
        assert res.status_code == 200, f"Expected 200 for {route}, got {res.status_code}"
        assert "text/html" in res.headers.get("content-type", "")
        assert '<div id="root"></div>' in res.text

    img_res = await client.get("/assets/images/hero-sneaker.jpg")
    assert img_res.status_code == 200
    assert img_res.headers.get("content-type", "").startswith("image/")

    missing_api = await client.get("/api/does-not-exist")
    assert missing_api.status_code == 404
