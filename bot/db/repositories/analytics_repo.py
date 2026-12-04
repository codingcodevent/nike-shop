"""Repository for product engagement events and Admin Dashboard analytics."""

from __future__ import annotations

from collections import defaultdict
from datetime import timedelta
from decimal import Decimal
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from bot.db.models import Order, Product, ProductEvent, User, ensure_utc, utc_now


class AnalyticsRepository:
    """Portable analytics queries for Admin Dashboard KPIs, charts, and product stats."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def record_product_event(
        self,
        *,
        product: Product,
        event_type: str,
        user_telegram_id: int | None = None,
    ) -> None:
        """Increment product counter and insert timestamped ProductEvent."""
        if event_type == "view":
            product.views_count += 1
        elif event_type == "cart_add":
            product.cart_adds_count += 1
        else:
            return

        self._session.add(
            ProductEvent(
                product_id=product.id,
                user_telegram_id=user_telegram_id,
                event_type=event_type,
            )
        )
        await self._session.flush()

    async def get_dashboard_overview(self, *, days: int = 14) -> dict[str, Any]:
        """Compute high-level KPIs, daily revenue/order series, and top product rankings."""
        days = max(7, min(90, int(days)))
        products = list((await self._session.scalars(select(Product))).all())
        orders = list((await self._session.scalars(select(Order))).all())
        total_users = int((await self._session.scalar(select(func.count(User.id)))) or 0)
        registered_users = int(
            (
                await self._session.scalar(
                    select(func.count(User.id)).where(User.is_registered.is_(True))
                )
            )
            or 0
        )

        valid_orders = [o for o in orders if o.status != "cancelled"]
        total_revenue = sum((Decimal(o.total_amount) for o in valid_orders), Decimal("0.00"))
        total_orders = len(orders)
        avg_order_value = (
            (total_revenue / Decimal(len(valid_orders))).quantize(Decimal("0.01"))
            if valid_orders
            else Decimal("0.00")
        )
        total_views = sum(p.views_count for p in products)
        total_cart_adds = sum(p.cart_adds_count for p in products)
        active_products = sum(1 for p in products if p.is_active)
        discounted_products = sum(1 for p in products if p.is_active and p.discount_percent > 0)
        conversion_rate = (
            round((len(valid_orders) / total_views) * 100, 2) if total_views > 0 else 0.0
        )

        status_counts: dict[str, int] = defaultdict(int)
        for o in orders:
            status_counts[o.status] += 1

        # Portable daily bucketing across SQLite & PostgreSQL
        today = utc_now().date()
        date_keys = [(today - timedelta(days=offset)).isoformat() for offset in range(days - 1, -1, -1)]
        daily_rev: dict[str, Decimal] = {d: Decimal("0.00") for d in date_keys}
        daily_orders: dict[str, int] = {d: 0 for d in date_keys}
        daily_views: dict[str, int] = {d: 0 for d in date_keys}

        for o in valid_orders:
            created = ensure_utc(o.created_at)
            if created is not None:
                key = created.date().isoformat()
                if key in daily_rev:
                    daily_rev[key] += Decimal(o.total_amount)
                    daily_orders[key] += 1

        start_dt = utc_now() - timedelta(days=days)
        events = list(
            (
                await self._session.scalars(
                    select(ProductEvent).where(
                        ProductEvent.created_at >= start_dt,
                        ProductEvent.event_type == "view",
                    )
                )
            ).all()
        )
        for ev in events:
            created = ensure_utc(ev.created_at)
            if created is not None:
                key = created.date().isoformat()
                if key in daily_views:
                    daily_views[key] += 1

        series = [
            {
                "date": d,
                "revenue": float(daily_rev[d]),
                "orders": daily_orders[d],
                "views": daily_views[d],
            }
            for d in date_keys
        ]

        top_selling = sorted(products, key=lambda p: (p.units_sold, p.revenue_total), reverse=True)[:5]
        top_viewed = sorted(products, key=lambda p: (p.views_count, p.cart_adds_count), reverse=True)[:5]

        return {
            "kpis": {
                "total_revenue": float(total_revenue),
                "total_orders": total_orders,
                "valid_orders": len(valid_orders),
                "avg_order_value": float(avg_order_value),
                "active_products": active_products,
                "discounted_products": discounted_products,
                "total_views": total_views,
                "total_cart_adds": total_cart_adds,
                "conversion_rate": conversion_rate,
                "total_users": total_users,
                "registered_users": registered_users,
            },
            "status_breakdown": dict(status_counts),
            "daily_series": series,
            "top_selling": [self._product_stat_row(p) for p in top_selling],
            "top_viewed": [self._product_stat_row(p) for p in top_viewed],
        }

    async def get_products_stats(self, *, sort_by: str = "revenue") -> list[dict[str, Any]]:
        """Return detailed analytics metrics for every product."""
        products = list((await self._session.scalars(select(Product))).all())
        rows = [self._product_stat_row(p) for p in products]
        key_map = {
            "revenue": lambda r: (r["revenue_total"], r["units_sold"]),
            "sold": lambda r: (r["units_sold"], r["revenue_total"]),
            "views": lambda r: (r["views_count"], r["cart_adds_count"]),
            "conversion": lambda r: (r["conversion_rate"], r["units_sold"]),
            "stock": lambda r: (-r["stock_qty"], r["units_sold"]),
        }
        rows.sort(key=key_map.get(sort_by, key_map["revenue"]), reverse=True)
        return rows

    @staticmethod
    def _product_stat_row(p: Product) -> dict[str, Any]:
        conv = round((p.orders_count / p.views_count) * 100, 2) if p.views_count > 0 else 0.0
        return {
            "id": p.id,
            "slug": p.slug,
            "name": p.name,
            "brand_slug": p.brand_slug,
            "primary_image": p.primary_image,
            "price": float(p.price),
            "original_price": float(p.original_price) if p.original_price is not None else None,
            "discount_percent": p.discount_percent,
            "stock_qty": p.stock_qty,
            "is_active": p.is_active,
            "views_count": p.views_count,
            "cart_adds_count": p.cart_adds_count,
            "orders_count": p.orders_count,
            "units_sold": p.units_sold,
            "revenue_total": float(p.revenue_total),
            "conversion_rate": conv,
        }
