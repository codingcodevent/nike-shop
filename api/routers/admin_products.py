"""Staff routes (Admin & Moderator) for product CRUD, discounts, soft-delete, and image upload."""

from __future__ import annotations

import uuid
from decimal import Decimal
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from sqlalchemy.ext.asyncio import AsyncSession

from api.deps import StaffContext, get_current_staff, get_db, get_settings_dep
from api.schemas import (
    ProductAdminOut,
    ProductCreateIn,
    ProductDiscountIn,
    ProductUpdateIn,
)
from api.serializers import serialize_brand, serialize_category, serialize_product_admin
from bot.config import Settings
from bot.db.repositories.auth_repo import AuthAuditRepository
from bot.db.repositories.product_repo import ProductRepository

router = APIRouter(prefix="/api/admin", tags=["admin-products"])

_IMAGE_SIGNATURES: dict[str, tuple[str, ...]] = {
    ".jpg": ("jpg",),
    ".jpeg": ("jpg",),
    ".png": ("png",),
    ".webp": ("webp",),
}


def _detect_image_type(header: bytes) -> str | None:
    if header.startswith(b"\xff\xd8\xff"):
        return "jpg"
    if header.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if len(header) >= 12 and header[:4] == b"RIFF" and header[8:12] == b"WEBP":
        return "webp"
    return None


@router.get("/products", response_model=list[ProductAdminOut])
async def list_admin_products(
    status_filter: str = Query(default="active", alias="status"),
    search: str | None = None,
    brand: str | None = None,
    category: str | None = None,
    discounted_only: bool = False,
    _staff: StaffContext = Depends(get_current_staff),
    db: AsyncSession = Depends(get_db),
) -> list[ProductAdminOut]:
    """List products for Admin/Moderator with status and search filters."""
    repo = ProductRepository(db)
    include_inactive = status_filter in ("all", "archived")
    only_inactive = status_filter == "archived"
    products = await repo.list_products(
        include_inactive=include_inactive,
        only_inactive=only_inactive,
        search=search,
        brand=brand,
        category=category,
        discounted_only=discounted_only,
    )
    return [serialize_product_admin(p) for p in products]


@router.get("/products/meta")
async def get_catalog_meta(
    _staff: StaffContext = Depends(get_current_staff),
    db: AsyncSession = Depends(get_db),
) -> dict:
    """Return brands and categories for product creation forms."""
    repo = ProductRepository(db)
    brands = await repo.list_brands(active_only=True)
    categories = await repo.list_categories(active_only=True)
    return {
        "brands": [serialize_brand(b).model_dump() for b in brands if b.slug != "all"],
        "categories": [serialize_category(c).model_dump() for c in categories if c.slug not in ("all", "sale")],
    }


@router.post("/products", response_model=ProductAdminOut, status_code=status.HTTP_201_CREATED)
async def create_product(
    body: ProductCreateIn,
    staff: StaffContext = Depends(get_current_staff),
    db: AsyncSession = Depends(get_db),
) -> ProductAdminOut:
    """Create a new sneaker product (Admin & Moderator)."""
    repo = ProductRepository(db)
    product = await repo.create_product(
        name=body.name,
        short_name=body.short_name,
        brand_slug=body.brand_slug,
        price=Decimal(str(body.price)),
        discount_percent=body.discount_percent,
        original_price=Decimal(str(body.original_price)) if body.original_price else None,
        description_uz=body.description_uz,
        description_en=body.description_en,
        sizes=body.sizes,
        colors=[c.model_dump() for c in body.colors],
        category_slugs=body.category_slugs,
        primary_image=body.primary_image,
        stock_qty=body.stock_qty,
        is_trending=body.is_trending,
        created_by_id=staff.telegram_id,
    )
    await AuthAuditRepository(db).add_audit(
        actor_telegram_id=staff.telegram_id,
        actor_role=staff.role,
        action="product.create",
        entity_type="product",
        entity_id=product.id,
        details={"name": product.name, "price": float(product.price)},
    )
    return serialize_product_admin(product)


@router.patch("/products/{product_id}", response_model=ProductAdminOut)
async def update_product(
    product_id: int,
    body: ProductUpdateIn,
    staff: StaffContext = Depends(get_current_staff),
    db: AsyncSession = Depends(get_db),
) -> ProductAdminOut:
    """Update product information, images, sizes, or pricing (Admin & Moderator)."""
    repo = ProductRepository(db)
    product = await repo.get_by_id(product_id)
    if product is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Mahsulot topilmadi")

    fields = body.model_dump(exclude_unset=True)
    if "colors" in fields and fields["colors"] is not None:
        fields["colors"] = [c.model_dump() if hasattr(c, "model_dump") else c for c in fields["colors"]]

    updated = await repo.update_product(product, **fields)
    await AuthAuditRepository(db).add_audit(
        actor_telegram_id=staff.telegram_id,
        actor_role=staff.role,
        action="product.update",
        entity_type="product",
        entity_id=updated.id,
        details={"fields": sorted(fields.keys())},
    )
    return serialize_product_admin(updated)


@router.patch("/products/{product_id}/discount", response_model=ProductAdminOut)
async def set_product_discount(
    product_id: int,
    body: ProductDiscountIn,
    staff: StaffContext = Depends(get_current_staff),
    db: AsyncSession = Depends(get_db),
) -> ProductAdminOut:
    """Apply or remove product discount ('skidka') (Admin & Moderator)."""
    repo = ProductRepository(db)
    product = await repo.get_by_id(product_id)
    if product is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Mahsulot topilmadi")

    updated = await repo.apply_discount(
        product,
        discount_percent=body.discount_percent,
        new_price=Decimal(str(body.new_price)) if body.new_price is not None else None,
    )
    await AuthAuditRepository(db).add_audit(
        actor_telegram_id=staff.telegram_id,
        actor_role=staff.role,
        action="product.discount",
        entity_type="product",
        entity_id=updated.id,
        details={
            "discount_percent": updated.discount_percent,
            "price": float(updated.price),
            "original_price": float(updated.original_price) if updated.original_price else None,
        },
    )
    return serialize_product_admin(updated)


@router.delete("/products/{product_id}", response_model=ProductAdminOut)
async def archive_product(
    product_id: int,
    staff: StaffContext = Depends(get_current_staff),
    db: AsyncSession = Depends(get_db),
) -> ProductAdminOut:
    """Soft-delete (archive) a product so storefront hides it while preserving analytics."""
    repo = ProductRepository(db)
    product = await repo.get_by_id(product_id)
    if product is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Mahsulot topilmadi")

    archived = await repo.soft_delete(product)
    await AuthAuditRepository(db).add_audit(
        actor_telegram_id=staff.telegram_id,
        actor_role=staff.role,
        action="product.delete",
        entity_type="product",
        entity_id=archived.id,
        details={"name": archived.name},
    )
    return serialize_product_admin(archived)


@router.post("/products/{product_id}/restore", response_model=ProductAdminOut)
async def restore_product(
    product_id: int,
    staff: StaffContext = Depends(get_current_staff),
    db: AsyncSession = Depends(get_db),
) -> ProductAdminOut:
    """Restore an archived product back into the active storefront catalog."""
    repo = ProductRepository(db)
    product = await repo.get_by_id(product_id)
    if product is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Mahsulot topilmadi")

    restored = await repo.restore(product)
    await AuthAuditRepository(db).add_audit(
        actor_telegram_id=staff.telegram_id,
        actor_role=staff.role,
        action="product.restore",
        entity_type="product",
        entity_id=restored.id,
        details={"name": restored.name},
    )
    return serialize_product_admin(restored)


@router.post("/uploads/image")
async def upload_product_image(
    file: UploadFile = File(...),
    _staff: StaffContext = Depends(get_current_staff),
    settings: Settings = Depends(get_settings_dep),
) -> dict[str, str]:
    """Upload a product image (JPG/PNG/WEBP) to UPLOAD_DIR and return public URL."""
    ext = Path(file.filename or "").suffix.lower()
    if ext not in _IMAGE_SIGNATURES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Faqat JPG, PNG yoki WEBP rasm yuklash mumkin",
        )

    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    content = await file.read(max_bytes + 1)
    if len(content) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail=f"Rasm hajmi {settings.MAX_UPLOAD_SIZE_MB} MB dan oshmasligi kerak",
        )

    detected = _detect_image_type(content[:16])
    if detected is None or detected not in _IMAGE_SIGNATURES[ext]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Fayl haqiqiy JPG/PNG/WEBP rasm emas",
        )

    upload_root = Path(settings.UPLOAD_DIR)
    upload_root.mkdir(parents=True, exist_ok=True)
    out_ext = ".jpg" if detected == "jpg" else f".{detected}"
    filename = f"{uuid.uuid4().hex}{out_ext}"
    (upload_root / filename).write_bytes(content)

    return {"url": f"/uploads/{filename}", "filename": filename}
