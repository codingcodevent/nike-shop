"""Pydantic v2 request and response schemas for FastAPI endpoints."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, Field


class ColorVariantSchema(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    hex: str = Field(default="#18181b", max_length=24)
    image: str = Field(min_length=1, max_length=512)


class TelegramAuthRequest(BaseModel):
    init_data: str = Field(min_length=5)


class OtpLoginRequest(BaseModel):
    code: str = Field(min_length=4, max_length=16)


class AuthUserOut(BaseModel):
    telegram_id: int
    first_name: str
    last_name: str = ""
    username: str = ""
    role: str
    permissions: list[str]
    token: str | None = None


class BrandOut(BaseModel):
    id: int
    slug: str
    name: str
    icon_svg: str | None = None


class CategoryOut(BaseModel):
    id: int
    slug: str
    title: dict[str, str]
    subtitle: dict[str, str]
    image: str


class StoreSettingsOut(BaseModel):
    store_name: str
    currency: str
    currency_symbol: str
    delivery_fee: float
    free_delivery_threshold: float
    contact_phone: str
    instagram_handle: str
    store_address: str


class ProductOut(BaseModel):
    id: int
    slug: str
    name: str
    shortName: str
    brand: str
    price: float
    originalPrice: float | None = None
    discountPercent: int = 0
    rating: float
    reviews: int
    trending: bool
    categories: list[str]
    sizes: list[int]
    description: dict[str, str]
    colors: list[ColorVariantSchema]
    primaryImage: str
    stockQty: int
    isActive: bool = True


class ProductAdminOut(ProductOut):
    viewsCount: int = 0
    cartAddsCount: int = 0
    ordersCount: int = 0
    unitsSold: int = 0
    revenueTotal: float = 0.0
    conversionRate: float = 0.0
    deletedAt: datetime | None = None
    createdAt: datetime


class ProductCreateIn(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    short_name: str | None = Field(default=None, max_length=120)
    brand_slug: str = Field(min_length=1, max_length=64)
    price: float = Field(gt=0)
    discount_percent: int = Field(default=0, ge=0, le=95)
    original_price: float | None = Field(default=None, gt=0)
    description_uz: str = Field(default="", max_length=3000)
    description_en: str = Field(default="", max_length=3000)
    sizes: list[int] = Field(default_factory=lambda: [38, 39, 40, 41, 42, 43])
    colors: list[ColorVariantSchema] = Field(default_factory=list)
    category_slugs: list[str] = Field(default_factory=lambda: ["lifestyle"])
    primary_image: str = Field(min_length=1, max_length=512)
    stock_qty: int = Field(default=20, ge=0, le=100000)
    is_trending: bool = False


class ProductUpdateIn(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=160)
    short_name: str | None = Field(default=None, max_length=120)
    brand_slug: str | None = Field(default=None, min_length=1, max_length=64)
    price: float | None = Field(default=None, gt=0)
    discount_percent: int | None = Field(default=None, ge=0, le=95)
    original_price: float | None = Field(default=None, gt=0)
    description_uz: str | None = Field(default=None, max_length=3000)
    description_en: str | None = Field(default=None, max_length=3000)
    sizes: list[int] | None = None
    colors: list[ColorVariantSchema] | None = None
    category_slugs: list[str] | None = None
    primary_image: str | None = Field(default=None, min_length=1, max_length=512)
    stock_qty: int | None = Field(default=None, ge=0, le=100000)
    is_trending: bool | None = None


class ProductDiscountIn(BaseModel):
    discount_percent: int = Field(default=0, ge=0, le=95)
    new_price: float | None = Field(default=None, gt=0)


class ProductEventIn(BaseModel):
    product_id: int | str
    event_type: Literal["view", "cart_add"]


class PromoValidateIn(BaseModel):
    code: str = Field(min_length=1, max_length=40)
    subtotal: float = Field(ge=0)


class PromoValidateOut(BaseModel):
    valid: bool
    code: str
    discount_type: str | None = None
    discount_value: float = 0.0
    discount_amount: float = 0.0
    final_total: float = 0.0
    message: str


class PromoCreateIn(BaseModel):
    code: str = Field(min_length=2, max_length=40)
    discount_type: Literal["percent", "fixed"] = "percent"
    discount_value: float = Field(gt=0)
    min_order_amount: float = Field(default=0.0, ge=0)
    max_uses: int | None = Field(default=None, ge=1)
    per_user_limit: int = Field(default=1, ge=1, le=100)
    expires_at: datetime | None = None
    is_active: bool = True
    note: str | None = Field(default=None, max_length=255)


class PromoUpdateIn(BaseModel):
    is_active: bool | None = None
    max_uses: int | None = Field(default=None, ge=1)
    per_user_limit: int | None = Field(default=None, ge=1, le=100)
    expires_at: datetime | None = None
    note: str | None = Field(default=None, max_length=255)


class PromoOut(BaseModel):
    id: int
    code: str
    discount_type: str
    discount_value: float
    min_order_amount: float
    max_uses: int | None
    used_count: int
    per_user_limit: int
    expires_at: datetime | None
    is_active: bool
    note: str | None
    created_at: datetime


class PromoSendIn(BaseModel):
    telegram_id: int = Field(gt=0)
    custom_message: str | None = Field(default=None, max_length=500)


class PromoRecipientOut(BaseModel):
    telegram_id: int
    full_name: str
    username: str | None = None


class OrderItemIn(BaseModel):
    product_id: int | str | None = None
    id: int | str | None = None
    slug: str | None = None
    color: str = "Default"
    size: int = Field(default=40, ge=20, le=55)
    qty: int = Field(default=1, ge=1, le=50)


class OrderCreateIn(BaseModel):
    customer_name: str = Field(min_length=2, max_length=128)
    customer_phone: str = Field(min_length=5, max_length=32)
    customer_address: str = Field(min_length=2, max_length=300)
    delivery_method: Literal["courier", "pickup"] = "courier"
    note: str | None = Field(default=None, max_length=500)
    promo_code: str | None = Field(default=None, max_length=40)
    items: list[OrderItemIn] = Field(min_length=1)


class OrderItemOut(BaseModel):
    id: int
    product_id: int | None
    product_slug: str
    product_name: str
    color_name: str
    size: int
    qty: int
    unit_price: float
    line_total: float


class OrderOut(BaseModel):
    id: int
    order_number: str
    user_telegram_id: int
    customer_name: str
    customer_phone: str
    customer_address: str
    delivery_method: str
    note: str | None
    subtotal_amount: float
    discount_amount: float
    delivery_fee: float
    total_amount: float
    currency: str
    promo_code_text: str | None
    status: str
    items: list[OrderItemOut]
    created_at: datetime


class OrderStatusUpdateIn(BaseModel):
    status: Literal["new", "confirmed", "delivering", "completed", "cancelled"]
    notify_customer: bool = True


class UserAdminOut(BaseModel):
    id: int
    telegram_id: int
    username: str | None
    full_name: str
    phone_number: str | None
    role: str
    is_locked_by_env: bool = False
    is_registered: bool
    is_subscribed: bool
    created_at: datetime


class UserRoleUpdateIn(BaseModel):
    role: Literal["admin", "moderator", "customer"]


class StoreSettingsUpdateIn(BaseModel):
    store_name: str | None = Field(default=None, min_length=2, max_length=120)
    currency: Literal["EUR", "USD", "UZS"] | None = None
    delivery_fee: float | None = Field(default=None, ge=0)
    free_delivery_threshold: float | None = Field(default=None, ge=0)
    contact_phone: str | None = Field(default=None, max_length=32)
    instagram_handle: str | None = Field(default=None, max_length=64)
    store_address: str | None = Field(default=None, max_length=255)


class BrandCreateIn(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    slug: str | None = Field(default=None, max_length=64)
    icon_svg: str | None = None


class CategoryCreateIn(BaseModel):
    title_uz: str = Field(min_length=1, max_length=120)
    title_en: str | None = Field(default=None, max_length=120)
    subtitle_uz: str = Field(default="", max_length=160)
    subtitle_en: str = Field(default="", max_length=160)
    image_url: str = Field(default="", max_length=512)
    slug: str | None = Field(default=None, max_length=64)


class AuditLogOut(BaseModel):
    id: int
    actor_telegram_id: int
    actor_role: str
    action: str
    entity_type: str
    entity_id: str | None
    details: dict[str, Any] | None
    created_at: datetime
