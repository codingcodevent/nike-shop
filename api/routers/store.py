"""Public storefront API endpoints: catalog bootstrap, events, promo check, orders."""

from __future__ import annotations

from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from api.deps import (
    get_db,
    get_notification_service,
    get_optional_tg_user,
    get_settings_dep,
)
from api.schemas import (
    OrderCreateIn,
    OrderOut,
    ProductEventIn,
    PromoValidateIn,
    PromoValidateOut,
)
from api.security import TelegramInitUser, resolve_effective_role
from api.serializers import (
    serialize_brand,
    serialize_category,
    serialize_order,
    serialize_product,
    serialize_settings,
)
from bot.config import Settings
from bot.db.models import User
from bot.db.repositories.analytics_repo import AnalyticsRepository
from bot.db.repositories.order_repo import OrderRepository, OrderValidationError
from bot.db.repositories.product_repo import ProductRepository, quantize_money
from bot.db.repositories.promo_repo import PromoRepository
from bot.db.repositories.user_repo import UserRepository
from bot.services.notifications import NotificationService

router = APIRouter(prefix="/api/store", tags=["store"])


@router.get("/bootstrap")
async def store_bootstrap(
    db: AsyncSession = Depends(get_db),
    tg_user: TelegramInitUser | None = Depends(get_optional_tg_user),
    settings: Settings = Depends(get_settings_dep),
) -> dict:
    """Load active storefront products, brands, categories, settings, and viewer role."""
    repo = ProductRepository(db)
    products = await repo.list_products(include_inactive=False)
    brands = await repo.list_brands(active_only=True)
    categories = await repo.list_categories(active_only=True)
    store_settings = await repo.get_settings()

    viewer_role = "customer"
    if tg_user is not None:
        db_user = await UserRepository(db).get_by_telegram_id(tg_user.id)
        viewer_role = resolve_effective_role(
            telegram_id=tg_user.id,
            db_role=db_user.role if db_user else None,
            settings=settings,
        )

    return {
        "products": [serialize_product(p).model_dump() for p in products],
        "brands": [serialize_brand(b).model_dump() for b in brands],
        "categories": [serialize_category(c).model_dump() for c in categories],
        "settings": serialize_settings(store_settings).model_dump(),
        "viewer_role": viewer_role,
    }


@router.post("/events", status_code=status.HTTP_202_ACCEPTED)
async def track_product_event(
    body: ProductEventIn,
    db: AsyncSession = Depends(get_db),
    tg_user: TelegramInitUser | None = Depends(get_optional_tg_user),
) -> dict[str, str]:
    """Record a lightweight product view or add-to-cart analytics event."""
    prod_repo = ProductRepository(db)
    raw = str(body.product_id)
    product = (
        await prod_repo.get_by_id(int(raw))
        if raw.isdigit()
        else await prod_repo.get_by_slug(raw)
    )
    if product is not None:
        await AnalyticsRepository(db).record_product_event(
            product=product,
            event_type=body.event_type,
            user_telegram_id=tg_user.id if tg_user else None,
        )
    return {"status": "ok"}


@router.post("/promo/validate", response_model=PromoValidateOut)
async def validate_promo(
    body: PromoValidateIn,
    db: AsyncSession = Depends(get_db),
    tg_user: TelegramInitUser | None = Depends(get_optional_tg_user),
) -> PromoValidateOut:
    """Validate a promo code against cart subtotal and current user."""
    subtotal = quantize_money(body.subtotal)
    result = await PromoRepository(db).validate_for_order(
        code=body.code,
        subtotal=subtotal,
        user_telegram_id=tg_user.id if tg_user else 0,
    )
    final_total = max(Decimal("0.00"), subtotal - result.discount_amount)
    return PromoValidateOut(
        valid=result.valid,
        code=result.promo.code if result.promo else body.code.strip().upper(),
        discount_type=result.promo.discount_type if result.promo else None,
        discount_value=float(result.promo.discount_value) if result.promo else 0.0,
        discount_amount=float(result.discount_amount),
        final_total=float(final_total),
        message=result.message,
    )


@router.post("/orders", response_model=OrderOut, status_code=status.HTTP_201_CREATED)
async def create_order(
    body: OrderCreateIn,
    db: AsyncSession = Depends(get_db),
    tg_user: TelegramInitUser | None = Depends(get_optional_tg_user),
    settings: Settings = Depends(get_settings_dep),
    notifier: NotificationService = Depends(get_notification_service),
) -> OrderOut:
    """Persist a WebApp checkout order, update analytics, and notify admins via Bot API."""
    user_tg_id = tg_user.id if tg_user else 0
    order_repo = OrderRepository(db)
    try:
        order = await order_repo.create_order(
            user_telegram_id=user_tg_id,
            customer_name=body.customer_name,
            customer_phone=body.customer_phone,
            customer_address=body.customer_address,
            delivery_method=body.delivery_method,
            note=body.note,
            items_input=[item.model_dump() for item in body.items],
            promo_code_str=body.promo_code,
        )
    except OrderValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)
        ) from exc

    # Gather all admin IDs (env + DB promoted admins)
    db_admin_ids = list(
        (
            await db.scalars(
                select(User.telegram_id).where(User.role == "admin")
            )
        ).all()
    )
    all_admins = list(dict.fromkeys([*settings.ADMIN_IDS, *db_admin_ids]))
    await notifier.notify_new_order(order, all_admins)

    return serialize_order(order)


@router.get("/orders/my", response_model=list[OrderOut])
async def my_orders(
    db: AsyncSession = Depends(get_db),
    tg_user: TelegramInitUser | None = Depends(get_optional_tg_user),
) -> list[OrderOut]:
    """Return authenticated Telegram shopper's order history."""
    if tg_user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Buyurtmalarni ko'rish uchun Telegram WebApp orqali kiring",
        )
    orders = await OrderRepository(db).list_orders(user_telegram_id=tg_user.id, limit=25)
    return [serialize_order(o) for o in orders]
