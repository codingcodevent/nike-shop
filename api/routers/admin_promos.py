"""Staff routes (Admin & Moderator) for PromoCode CRUD and Telegram promo delivery."""

from __future__ import annotations

from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from api.deps import (
    StaffContext,
    get_current_staff,
    get_db,
    get_notification_service,
)
from api.schemas import (
    PromoCreateIn,
    PromoOut,
    PromoRecipientOut,
    PromoSendIn,
    PromoUpdateIn,
)
from api.serializers import serialize_promo
from bot.db.models import User
from bot.db.repositories.auth_repo import AuthAuditRepository
from bot.db.repositories.product_repo import ProductRepository
from bot.db.repositories.promo_repo import PromoRepository
from bot.services.notifications import NotificationService

router = APIRouter(prefix="/api/admin/promos", tags=["admin-promos"])


@router.get("", response_model=list[PromoOut])
async def list_promos(
    _staff: StaffContext = Depends(get_current_staff),
    db: AsyncSession = Depends(get_db),
) -> list[PromoOut]:
    """List all promotional codes (Admin & Moderator)."""
    promos = await PromoRepository(db).list_promos()
    return [serialize_promo(p) for p in promos]


@router.post("", response_model=PromoOut, status_code=status.HTTP_201_CREATED)
async def create_promo(
    body: PromoCreateIn,
    staff: StaffContext = Depends(get_current_staff),
    db: AsyncSession = Depends(get_db),
) -> PromoOut:
    """Create a new promo code (Admin & Moderator)."""
    if body.discount_type == "percent" and body.discount_value > 95:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Foizli promo kod 95% dan oshmasligi kerak",
        )

    repo = PromoRepository(db)
    existing = await repo.get_by_code(body.code)
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Bu promo kod allaqachon mavjud",
        )

    promo = await repo.create_promo(
        code=body.code,
        discount_type=body.discount_type,
        discount_value=Decimal(str(body.discount_value)),
        min_order_amount=Decimal(str(body.min_order_amount)),
        max_uses=body.max_uses,
        per_user_limit=body.per_user_limit,
        expires_at=body.expires_at,
        is_active=body.is_active,
        note=body.note,
        created_by_id=staff.telegram_id,
    )
    await AuthAuditRepository(db).add_audit(
        actor_telegram_id=staff.telegram_id,
        actor_role=staff.role,
        action="promo.create",
        entity_type="promo",
        entity_id=promo.id,
        details={"code": promo.code, "type": promo.discount_type, "value": float(promo.discount_value)},
    )
    return serialize_promo(promo)


@router.patch("/{promo_id}", response_model=PromoOut)
async def update_promo(
    promo_id: int,
    body: PromoUpdateIn,
    staff: StaffContext = Depends(get_current_staff),
    db: AsyncSession = Depends(get_db),
) -> PromoOut:
    """Update promo active status, limits, or expiration (Admin & Moderator)."""
    repo = PromoRepository(db)
    promo = await repo.get_by_id(promo_id)
    if promo is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Promo kod topilmadi")

    fields = body.model_dump(exclude_unset=True)
    for k, v in fields.items():
        setattr(promo, k, v)
    await db.flush()

    await AuthAuditRepository(db).add_audit(
        actor_telegram_id=staff.telegram_id,
        actor_role=staff.role,
        action="promo.update",
        entity_type="promo",
        entity_id=promo.id,
        details=fields,
    )
    return serialize_promo(promo)


@router.delete("/{promo_id}")
async def delete_promo(
    promo_id: int,
    staff: StaffContext = Depends(get_current_staff),
    db: AsyncSession = Depends(get_db),
) -> dict[str, str]:
    """Delete an unused promo code, or deactivate it if already used in orders."""
    repo = PromoRepository(db)
    promo = await repo.get_by_id(promo_id)
    if promo is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Promo kod topilmadi")

    code = promo.code
    if promo.used_count > 0:
        promo.is_active = False
        await db.flush()
        action_status = "deactivated"
    else:
        await db.delete(promo)
        await db.flush()
        action_status = "deleted"

    await AuthAuditRepository(db).add_audit(
        actor_telegram_id=staff.telegram_id,
        actor_role=staff.role,
        action="promo.delete",
        entity_type="promo",
        entity_id=promo_id,
        details={"code": code, "result": action_status},
    )
    return {"status": action_status}


@router.get("/recipients", response_model=list[PromoRecipientOut])
async def list_promo_recipients(
    search: str | None = None,
    _staff: StaffContext = Depends(get_current_staff),
    db: AsyncSession = Depends(get_db),
) -> list[PromoRecipientOut]:
    """Return non-PII user identities (no phone numbers) so Moderator/Admin can send promo codes."""
    stmt = select(User).order_by(User.created_at.desc()).limit(100)
    users = list((await db.scalars(stmt)).all())
    if search:
        q = search.strip().lower()
        users = [
            u
            for u in users
            if q in u.full_name.lower()
            or q in (u.username or "").lower()
            or q in str(u.telegram_id)
        ]
    return [
        PromoRecipientOut(
            telegram_id=u.telegram_id,
            full_name=u.full_name,
            username=u.username,
        )
        for u in users
    ]


@router.post("/{promo_id}/send")
async def send_promo_to_customer(
    promo_id: int,
    body: PromoSendIn,
    staff: StaffContext = Depends(get_current_staff),
    db: AsyncSession = Depends(get_db),
    notifier: NotificationService = Depends(get_notification_service),
) -> dict[str, str]:
    """Deliver a promo code directly to a Telegram user via Bot API."""
    repo = PromoRepository(db)
    promo = await repo.get_by_id(promo_id)
    if promo is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Promo kod topilmadi")
    if not promo.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Faol bo'lmagan promo kodni yuborib bo'lmaydi",
        )

    store_settings = await ProductRepository(db).get_settings()
    ok, err = await notifier.send_promo_to_user(
        telegram_id=body.telegram_id,
        promo=promo,
        currency_symbol=store_settings.currency_symbol,
        custom_message=body.custom_message,
    )
    if not ok:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Telegram xabari yuborilmadi: {err or 'Foydalanuvchi botni ishga tushirmagan bo‘lishi mumkin'}",
        )

    await AuthAuditRepository(db).add_audit(
        actor_telegram_id=staff.telegram_id,
        actor_role=staff.role,
        action="promo.send",
        entity_type="promo",
        entity_id=promo.id,
        details={"code": promo.code, "recipient_telegram_id": body.telegram_id},
    )
    return {"status": "sent"}
