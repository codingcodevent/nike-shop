"""Repository for PromoCode management and validation."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from bot.db.models import PromoCode, PromoUsage, ensure_utc, utc_now
from bot.db.repositories.product_repo import quantize_money


@dataclass(slots=True)
class PromoValidationResult:
    """Result of validating a promo code against a cart subtotal."""

    valid: bool
    promo: PromoCode | None
    discount_amount: Decimal
    message: str


class PromoRepository:
    """Data access layer for PromoCode creation, validation, and usage tracking."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def list_promos(self) -> list[PromoCode]:
        """Return all promo codes newest first."""
        stmt = select(PromoCode).order_by(PromoCode.created_at.desc(), PromoCode.id.desc())
        return list((await self._session.scalars(stmt)).all())

    async def get_by_id(self, promo_id: int) -> PromoCode | None:
        """Fetch promo code by ID."""
        return await self._session.get(PromoCode, promo_id)

    async def get_by_code(self, code: str) -> PromoCode | None:
        """Fetch promo code by normalized uppercase code."""
        cleaned = code.strip().upper()
        stmt = select(PromoCode).where(PromoCode.code == cleaned)
        return await self._session.scalar(stmt)

    async def create_promo(
        self,
        *,
        code: str,
        discount_type: str,
        discount_value: Decimal,
        min_order_amount: Decimal = Decimal("0.00"),
        max_uses: int | None = None,
        per_user_limit: int = 1,
        expires_at: datetime | None = None,
        is_active: bool = True,
        note: str | None = None,
        created_by_id: int | None = None,
    ) -> PromoCode:
        """Create a new promo code."""
        promo = PromoCode(
            code=code.strip().upper(),
            discount_type=discount_type,
            discount_value=quantize_money(discount_value),
            min_order_amount=quantize_money(min_order_amount),
            max_uses=max_uses,
            per_user_limit=max(1, int(per_user_limit)),
            expires_at=expires_at,
            is_active=is_active,
            note=note.strip() if note else None,
            created_by_id=created_by_id,
        )
        self._session.add(promo)
        await self._session.flush()
        return promo

    async def count_user_usages(self, promo_id: int, user_telegram_id: int) -> int:
        """Count how many times a given Telegram user has used a promo code."""
        if user_telegram_id <= 0:
            return 0
        stmt = select(func.count(PromoUsage.id)).where(
            PromoUsage.promo_code_id == promo_id,
            PromoUsage.user_telegram_id == user_telegram_id,
        )
        return int((await self._session.scalar(stmt)) or 0)

    async def validate_for_order(
        self,
        *,
        code: str,
        subtotal: Decimal,
        user_telegram_id: int,
    ) -> PromoValidationResult:
        """Validate promo code rules and calculate exact discount amount."""
        promo = await self.get_by_code(code)
        if promo is None:
            return PromoValidationResult(False, None, Decimal("0.00"), "Promo kod topilmadi")
        if not promo.is_active:
            return PromoValidationResult(False, promo, Decimal("0.00"), "Promo kod faol emas")

        now = utc_now()
        exp = ensure_utc(promo.expires_at)
        if exp is not None and exp < now:
            return PromoValidationResult(False, promo, Decimal("0.00"), "Promo kod muddati tugagan")

        if promo.max_uses is not None and promo.used_count >= promo.max_uses:
            return PromoValidationResult(False, promo, Decimal("0.00"), "Promo kod limiti tugagan")

        if subtotal < promo.min_order_amount:
            return PromoValidationResult(
                False,
                promo,
                Decimal("0.00"),
                f"Minimal buyurtma summasi: {promo.min_order_amount}",
            )

        if user_telegram_id > 0:
            user_used = await self.count_user_usages(promo.id, user_telegram_id)
            if user_used >= promo.per_user_limit:
                return PromoValidationResult(
                    False,
                    promo,
                    Decimal("0.00"),
                    "Siz bu promo koddan maksimal marta foydalandingiz",
                )

        if promo.discount_type == "percent":
            discount = quantize_money(subtotal * promo.discount_value / Decimal("100"))
        else:
            discount = quantize_money(promo.discount_value)

        discount = min(discount, subtotal)
        return PromoValidationResult(True, promo, discount, "Promo kod muvaffaqiyatli qo'llandi")

    async def record_usage(
        self,
        *,
        promo: PromoCode,
        user_telegram_id: int,
        order_id: int,
        discount_applied: Decimal,
    ) -> PromoUsage:
        """Increment promo used_count and persist PromoUsage row."""
        promo.used_count += 1
        usage = PromoUsage(
            promo_code_id=promo.id,
            user_telegram_id=user_telegram_id,
            order_id=order_id,
            discount_applied=quantize_money(discount_applied),
        )
        self._session.add(usage)
        await self._session.flush()
        return usage
