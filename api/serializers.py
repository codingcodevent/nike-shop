"""Shared ORM-to-Pydantic serializers to avoid duplication across routers."""

from __future__ import annotations

from api.schemas import (
    BrandOut,
    CategoryOut,
    ColorVariantSchema,
    OrderItemOut,
    OrderOut,
    ProductAdminOut,
    ProductOut,
    PromoOut,
    StoreSettingsOut,
)
from bot.db.models import Brand, Category, Order, Product, PromoCode, StoreSetting


def serialize_product(p: Product) -> ProductOut:
    """Serialize a Product ORM object for public storefront responses."""
    colors = [
        ColorVariantSchema(
            name=str(c.get("name", "Default")),
            hex=str(c.get("hex", "#18181b")),
            image=str(c.get("image", p.primary_image)),
        )
        for c in (p.colors or [])
    ]
    if not colors:
        colors = [ColorVariantSchema(name="Default", hex="#18181b", image=p.primary_image)]

    return ProductOut(
        id=p.id,
        slug=p.slug,
        name=p.name,
        shortName=p.short_name,
        brand=p.brand_slug,
        price=float(p.price),
        originalPrice=float(p.original_price) if p.original_price is not None else None,
        discountPercent=p.discount_percent,
        rating=float(p.rating),
        reviews=p.reviews_count,
        trending=p.is_trending,
        categories=list(p.category_slugs or ["all"]),
        sizes=list(p.sizes or [38, 39, 40, 41, 42, 43]),
        description={
            "uz": p.description_uz or p.description_en or "",
            "en": p.description_en or p.description_uz or "",
        },
        colors=colors,
        primaryImage=p.primary_image,
        stockQty=p.stock_qty,
        isActive=p.is_active,
    )


def serialize_product_admin(p: Product) -> ProductAdminOut:
    """Serialize a Product ORM object with full statistics for Admin/Moderator."""
    base = serialize_product(p)
    conv = round((p.orders_count / p.views_count) * 100, 2) if p.views_count > 0 else 0.0
    return ProductAdminOut(
        **base.model_dump(),
        viewsCount=p.views_count,
        cartAddsCount=p.cart_adds_count,
        ordersCount=p.orders_count,
        unitsSold=p.units_sold,
        revenueTotal=float(p.revenue_total),
        conversionRate=conv,
        deletedAt=p.deleted_at,
        createdAt=p.created_at,
    )


def serialize_brand(b: Brand) -> BrandOut:
    return BrandOut(id=b.id, slug=b.slug, name=b.name, icon_svg=b.icon_svg)


def serialize_category(c: Category) -> CategoryOut:
    return CategoryOut(
        id=c.id,
        slug=c.slug,
        title={"en": c.title_en, "uz": c.title_uz},
        subtitle={"en": c.subtitle_en, "uz": c.subtitle_uz},
        image=c.image_url,
    )


def serialize_settings(s: StoreSetting) -> StoreSettingsOut:
    return StoreSettingsOut(
        store_name=s.store_name,
        currency=s.currency,
        currency_symbol=s.currency_symbol,
        delivery_fee=float(s.delivery_fee),
        free_delivery_threshold=float(s.free_delivery_threshold),
        contact_phone=s.contact_phone,
        instagram_handle=s.instagram_handle,
        store_address=s.store_address,
    )


def serialize_promo(promo: PromoCode) -> PromoOut:
    return PromoOut(
        id=promo.id,
        code=promo.code,
        discount_type=promo.discount_type,
        discount_value=float(promo.discount_value),
        min_order_amount=float(promo.min_order_amount),
        max_uses=promo.max_uses,
        used_count=promo.used_count,
        per_user_limit=promo.per_user_limit,
        expires_at=promo.expires_at,
        is_active=promo.is_active,
        note=promo.note,
        created_at=promo.created_at,
    )


def serialize_order(order: Order) -> OrderOut:
    return OrderOut(
        id=order.id,
        order_number=order.order_number,
        user_telegram_id=order.user_telegram_id,
        customer_name=order.customer_name,
        customer_phone=order.customer_phone,
        customer_address=order.customer_address,
        delivery_method=order.delivery_method,
        note=order.note,
        subtotal_amount=float(order.subtotal_amount),
        discount_amount=float(order.discount_amount),
        delivery_fee=float(order.delivery_fee),
        total_amount=float(order.total_amount),
        currency=order.currency,
        promo_code_text=order.promo_code_text,
        status=order.status,
        items=[
            OrderItemOut(
                id=item.id,
                product_id=item.product_id,
                product_slug=item.product_slug,
                product_name=item.product_name,
                color_name=item.color_name,
                size=item.size,
                qty=item.qty,
                unit_price=float(item.unit_price),
                line_total=float(item.line_total),
            )
            for item in order.items
        ],
        created_at=order.created_at,
    )
