"""Admin-ONLY routes: Analytics Dashboard, Orders, Users & Roles, Settings, Brands/Categories, Audit."""

from __future__ import annotations

from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from api.deps import (
    StaffContext,
    get_db,
    get_notification_service,
    get_settings_dep,
    require_admin,
)
from api.schemas import (
    AuditLogOut,
    BrandCreateIn,
    BrandOut,
    CategoryCreateIn,
    CategoryOut,
    OrderOut,
    OrderStatusUpdateIn,
    StoreSettingsOut,
    StoreSettingsUpdateIn,
    UserAdminOut,
    UserRoleUpdateIn,
)
from api.security import resolve_effective_role
from api.serializers import (
    serialize_brand,
    serialize_category,
    serialize_order,
    serialize_settings,
)
from bot.config import Settings
from bot.db.repositories.analytics_repo import AnalyticsRepository
from bot.db.repositories.auth_repo import AuthAuditRepository
from bot.db.repositories.order_repo import OrderRepository, OrderValidationError
from bot.db.repositories.product_repo import ProductRepository
from bot.db.repositories.user_repo import UserRepository
from bot.services.notifications import NotificationService

router = APIRouter(prefix="/api/admin", tags=["admin-only"])


@router.get("/dashboard/overview")
async def dashboard_overview(
    days: int = Query(default=14, ge=7, le=90),
    _admin: StaffContext = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict:
    """Return store KPIs, daily charts, and top-performing products (Admin only)."""
    overview = await AnalyticsRepository(db).get_dashboard_overview(days=days)
    settings = await ProductRepository(db).get_settings()
    overview["currency"] = settings.currency
    overview["currency_symbol"] = settings.currency_symbol
    return overview


@router.get("/dashboard/products-stats")
async def dashboard_products_stats(
    sort_by: str = Query(default="revenue"),
    _admin: StaffContext = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> list[dict]:
    """Return per-product view, cart, sales, revenue, and conversion stats (Admin only)."""
    return await AnalyticsRepository(db).get_products_stats(sort_by=sort_by)


@router.get("/orders", response_model=list[OrderOut])
async def list_orders(
    status_filter: str = Query(default="all", alias="status"),
    _admin: StaffContext = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> list[OrderOut]:
    """List storefront orders filtered by status (Admin only)."""
    orders = await OrderRepository(db).list_orders(status=status_filter, limit=200)
    return [serialize_order(o) for o in orders]


@router.patch("/orders/{order_id}/status", response_model=OrderOut)
async def update_order_status(
    order_id: int,
    body: OrderStatusUpdateIn,
    admin: StaffContext = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
    notifier: NotificationService = Depends(get_notification_service),
) -> OrderOut:
    """Update order status and optionally notify customer via Telegram (Admin only)."""
    repo = OrderRepository(db)
    order = await repo.get_by_id(order_id)
    if order is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Buyurtma topilmadi")

    prev_status = order.status
    try:
        updated = await repo.update_status(order, body.status)
    except OrderValidationError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    if body.notify_customer and prev_status != updated.status:
        await notifier.notify_order_status(updated)

    await AuthAuditRepository(db).add_audit(
        actor_telegram_id=admin.telegram_id,
        actor_role=admin.role,
        action="order.status",
        entity_type="order",
        entity_id=updated.id,
        details={"order_number": updated.order_number, "from": prev_status, "to": updated.status},
    )
    return serialize_order(updated)


@router.get("/users", response_model=list[UserAdminOut])
async def list_users(
    search: str | None = None,
    _admin: StaffContext = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings_dep),
) -> list[UserAdminOut]:
    """List registered users and staff roles (Admin only)."""
    users = await UserRepository(db).list_users(search=search)
    return [
        UserAdminOut(
            id=u.id,
            telegram_id=u.telegram_id,
            username=u.username,
            full_name=u.full_name,
            phone_number=u.phone_number,
            role=resolve_effective_role(
                telegram_id=u.telegram_id, db_role=u.role, settings=settings
            ),
            is_locked_by_env=u.telegram_id in settings.ADMIN_IDS
            or u.telegram_id in settings.MODERATOR_IDS,
            is_registered=u.is_registered,
            is_subscribed=u.is_subscribed,
            created_at=u.created_at,
        )
        for u in users
    ]


@router.patch("/users/{telegram_id}/role", response_model=UserAdminOut)
async def update_user_role(
    telegram_id: int,
    body: UserRoleUpdateIn,
    admin: StaffContext = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings_dep),
) -> UserAdminOut:
    """Assign or revoke admin/moderator role for a Telegram user (Admin only)."""
    if telegram_id in settings.ADMIN_IDS and body.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Konfiguratsiyadagi asosiy Admin rolini pasaytirib bo'lmaydi",
        )
    if telegram_id in settings.MODERATOR_IDS and body.role == "customer":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Konfiguratsiyadagi Moderator rolini o'chirib bo'lmaydi",
        )

    user_repo = UserRepository(db)
    user = await user_repo.get_or_create(telegram_id=telegram_id)
    await user_repo.set_role(user, body.role)

    await AuthAuditRepository(db).add_audit(
        actor_telegram_id=admin.telegram_id,
        actor_role=admin.role,
        action="user.role",
        entity_type="user",
        entity_id=telegram_id,
        details={"new_role": body.role},
    )
    return UserAdminOut(
        id=user.id,
        telegram_id=user.telegram_id,
        username=user.username,
        full_name=user.full_name,
        phone_number=user.phone_number,
        role=resolve_effective_role(
            telegram_id=user.telegram_id, db_role=user.role, settings=settings
        ),
        is_locked_by_env=user.telegram_id in settings.ADMIN_IDS
        or user.telegram_id in settings.MODERATOR_IDS,
        is_registered=user.is_registered,
        is_subscribed=user.is_subscribed,
        created_at=user.created_at,
    )


@router.get("/settings", response_model=StoreSettingsOut)
async def get_store_settings(
    _admin: StaffContext = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> StoreSettingsOut:
    """Read global store settings (Admin only)."""
    s = await ProductRepository(db).get_settings()
    return serialize_settings(s)


@router.patch("/settings", response_model=StoreSettingsOut)
async def update_store_settings(
    body: StoreSettingsUpdateIn,
    admin: StaffContext = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> StoreSettingsOut:
    """Update global store currency, delivery fee, and contacts (Admin only)."""
    fields = body.model_dump(exclude_unset=True)
    for money_key in ("delivery_fee", "free_delivery_threshold"):
        if money_key in fields and fields[money_key] is not None:
            fields[money_key] = Decimal(str(fields[money_key]))

    updated = await ProductRepository(db).update_settings(**fields)
    await AuthAuditRepository(db).add_audit(
        actor_telegram_id=admin.telegram_id,
        actor_role=admin.role,
        action="settings.update",
        entity_type="store_settings",
        entity_id=1,
        details=body.model_dump(exclude_unset=True),
    )
    return serialize_settings(updated)


@router.post("/brands", response_model=BrandOut, status_code=status.HTTP_201_CREATED)
async def create_brand(
    body: BrandCreateIn,
    admin: StaffContext = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> BrandOut:
    brand = await ProductRepository(db).create_brand(
        name=body.name, slug=body.slug, icon_svg=body.icon_svg
    )
    await AuthAuditRepository(db).add_audit(
        actor_telegram_id=admin.telegram_id,
        actor_role=admin.role,
        action="brand.create",
        entity_type="brand",
        entity_id=brand.id,
        details={"slug": brand.slug, "name": brand.name},
    )
    return serialize_brand(brand)


@router.delete("/brands/{brand_id}")
async def delete_brand(
    brand_id: int,
    admin: StaffContext = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict[str, str]:
    ok = await ProductRepository(db).delete_brand(brand_id)
    if not ok:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Brend topilmadi yoki tizimli brendni o'chirib bo'lmaydi",
        )
    await AuthAuditRepository(db).add_audit(
        actor_telegram_id=admin.telegram_id,
        actor_role=admin.role,
        action="brand.delete",
        entity_type="brand",
        entity_id=brand_id,
    )
    return {"status": "deleted"}


@router.post("/categories", response_model=CategoryOut, status_code=status.HTTP_201_CREATED)
async def create_category(
    body: CategoryCreateIn,
    admin: StaffContext = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> CategoryOut:
    cat = await ProductRepository(db).create_category(
        title_uz=body.title_uz,
        title_en=body.title_en,
        subtitle_uz=body.subtitle_uz,
        subtitle_en=body.subtitle_en,
        image_url=body.image_url,
        slug=body.slug,
    )
    await AuthAuditRepository(db).add_audit(
        actor_telegram_id=admin.telegram_id,
        actor_role=admin.role,
        action="category.create",
        entity_type="category",
        entity_id=cat.id,
        details={"slug": cat.slug},
    )
    return serialize_category(cat)


@router.delete("/categories/{category_id}")
async def delete_category(
    category_id: int,
    admin: StaffContext = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> dict[str, str]:
    ok = await ProductRepository(db).delete_category(category_id)
    if not ok:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Kategoriya topilmadi yoki asosiy kategoriyani o'chirib bo'lmaydi",
        )
    await AuthAuditRepository(db).add_audit(
        actor_telegram_id=admin.telegram_id,
        actor_role=admin.role,
        action="category.delete",
        entity_type="category",
        entity_id=category_id,
    )
    return {"status": "deleted"}


@router.get("/audit-logs", response_model=list[AuditLogOut])
async def list_audit_logs(
    limit: int = Query(default=100, ge=1, le=500),
    _admin: StaffContext = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
) -> list[AuditLogOut]:
    """Return latest Admin and Moderator audit trail (Admin only)."""
    logs = await AuthAuditRepository(db).list_audit_logs(limit=limit)
    return [
        AuditLogOut(
            id=entry.id,
            actor_telegram_id=entry.actor_telegram_id,
            actor_role=entry.actor_role,
            action=entry.action,
            entity_type=entry.entity_type,
            entity_id=entry.entity_id,
            details=entry.details,
            created_at=entry.created_at,
        )
        for entry in logs
    ]
