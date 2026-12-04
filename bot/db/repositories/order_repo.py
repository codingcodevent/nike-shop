"""Repository for Order creation, listing, and status updates."""

from __future__ import annotations

import secrets
from decimal import Decimal
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from bot.db.models import Order, OrderItem, Product, utc_now
from bot.db.repositories.product_repo import ProductRepository, quantize_money
from bot.db.repositories.promo_repo import PromoRepository


class OrderValidationError(ValueError):
    """Raised when an order request references invalid products or promo code."""


class OrderRepository:
    """Data access layer for orders and atomic inventory/stat updates."""

    VALID_STATUSES = ("new", "confirmed", "delivering", "completed", "cancelled")

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def create_order(
        self,
        *,
        user_telegram_id: int,
        customer_name: str,
        customer_phone: str,
        customer_address: str,
        delivery_method: str,
        note: str | None,
        items_input: list[dict[str, Any]],
        promo_code_str: str | None = None,
    ) -> Order:
        """Create an order from validated catalog items, applying promo & updating product stats."""
        if not items_input:
            raise OrderValidationError("Savat bo'sh")

        product_repo = ProductRepository(self._session)
        promo_repo = PromoRepository(self._session)
        settings = await product_repo.get_settings()

        subtotal = Decimal("0.00")
        prepared_items: list[tuple[Product, str, int, int, Decimal, Decimal]] = []

        for raw in items_input:
            product = await self._resolve_product(product_repo, raw)
            if product is None or not product.is_active:
                raise OrderValidationError("Tanlangan mahsulot topilmadi yoki faol emas")

            qty = max(1, int(raw.get("qty", 1)))
            size = int(raw.get("size") or (product.sizes[0] if product.sizes else 40))
            color_name = str(raw.get("color") or "Default").strip() or "Default"
            unit_price = quantize_money(product.price)
            line_total = quantize_money(unit_price * qty)
            subtotal += line_total
            prepared_items.append((product, color_name, size, qty, unit_price, line_total))

        discount_amount = Decimal("0.00")
        applied_promo = None
        if promo_code_str and promo_code_str.strip():
            promo_res = await promo_repo.validate_for_order(
                code=promo_code_str,
                subtotal=subtotal,
                user_telegram_id=user_telegram_id,
            )
            if not promo_res.valid or promo_res.promo is None:
                raise OrderValidationError(promo_res.message)
            applied_promo = promo_res.promo
            discount_amount = promo_res.discount_amount

        delivery_fee = Decimal("0.00")
        if delivery_method == "courier" and settings.delivery_fee > Decimal("0.00"):
            if (
                settings.free_delivery_threshold <= Decimal("0.00")
                or (subtotal - discount_amount) < settings.free_delivery_threshold
            ):
                delivery_fee = quantize_money(settings.delivery_fee)

        total_amount = max(Decimal("0.00"), quantize_money(subtotal - discount_amount + delivery_fee))
        order_number = f"AT-{utc_now().strftime('%y%m%d')}-{secrets.token_hex(2).upper()}"

        order = Order(
            order_number=order_number,
            user_telegram_id=user_telegram_id,
            customer_name=customer_name.strip(),
            customer_phone=customer_phone.strip(),
            customer_address=customer_address.strip(),
            delivery_method=delivery_method,
            note=note.strip() if note else None,
            subtotal_amount=subtotal,
            discount_amount=discount_amount,
            delivery_fee=delivery_fee,
            total_amount=total_amount,
            currency=settings.currency,
            promo_code_id=applied_promo.id if applied_promo else None,
            promo_code_text=applied_promo.code if applied_promo else None,
            status="new",
        )
        self._session.add(order)
        await self._session.flush()

        seen_products_in_order: set[int] = set()
        for product, color_name, size, qty, unit_price, line_total in prepared_items:
            order_item = OrderItem(
                order_id=order.id,
                product_id=product.id,
                product_slug=product.slug,
                product_name=product.name,
                color_name=color_name,
                size=size,
                qty=qty,
                unit_price=unit_price,
                line_total=line_total,
            )
            self._session.add(order_item)

            if product.id not in seen_products_in_order:
                product.orders_count += 1
                seen_products_in_order.add(product.id)
            product.units_sold += qty
            product.revenue_total = quantize_money(Decimal(product.revenue_total) + line_total)
            product.stock_qty = max(0, product.stock_qty - qty)

        if applied_promo is not None:
            await promo_repo.record_usage(
                promo=applied_promo,
                user_telegram_id=user_telegram_id,
                order_id=order.id,
                discount_applied=discount_amount,
            )

        await self._session.flush()
        await self._session.refresh(order, attribute_names=["items"])
        return order

    @staticmethod
    async def _resolve_product(
        repo: ProductRepository, raw: dict[str, Any]
    ) -> Product | None:
        if raw.get("product_id") is not None:
            return await repo.get_by_id(int(raw["product_id"]))
        slug_or_id = raw.get("slug") or raw.get("id")
        if slug_or_id is None:
            return None
        if isinstance(slug_or_id, int) or (isinstance(slug_or_id, str) and slug_or_id.isdigit()):
            found = await repo.get_by_id(int(slug_or_id))
            if found is not None:
                return found
        return await repo.get_by_slug(str(slug_or_id))

    async def list_orders(
        self,
        *,
        status: str | None = None,
        user_telegram_id: int | None = None,
        limit: int = 100,
    ) -> list[Order]:
        """List orders filtered optionally by status or customer telegram_id."""
        stmt = select(Order).order_by(Order.created_at.desc(), Order.id.desc()).limit(limit)
        if status and status != "all":
            stmt = stmt.where(Order.status == status)
        if user_telegram_id is not None:
            stmt = stmt.where(Order.user_telegram_id == user_telegram_id)
        return list((await self._session.scalars(stmt)).all())

    async def get_by_id(self, order_id: int) -> Order | None:
        """Fetch an order by ID."""
        return await self._session.get(Order, order_id)

    async def update_status(self, order: Order, new_status: str) -> Order:
        """Transition order status."""
        if new_status not in self.VALID_STATUSES:
            raise OrderValidationError("Noto'g'ri buyurtma holati")
        order.status = new_status
        await self._session.flush()
        return order
