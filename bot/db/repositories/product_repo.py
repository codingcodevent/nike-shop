"""Repository for Product, Brand, Category, and StoreSetting persistence."""

from __future__ import annotations

import re
from decimal import Decimal, ROUND_HALF_UP
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from bot.db.models import Brand, Category, Product, StoreSetting, utc_now


def slugify(text: str) -> str:
    """Create a URL-safe slug from product/brand/category name."""
    cleaned = re.sub(r"[^a-z0-9]+", "-", text.lower().strip()).strip("-")
    return cleaned or "item"


def quantize_money(value: Decimal | float | int | str) -> Decimal:
    """Round monetary amount cleanly to 2 decimal places."""
    return Decimal(str(value)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def compute_discount_fields(
    *,
    base_price: Decimal,
    discount_percent: int = 0,
    original_price: Decimal | None = None,
) -> tuple[Decimal, Decimal | None, int]:
    """Normalize price, original_price, and discount_percent consistently."""
    pct = max(0, min(95, int(discount_percent or 0)))
    if pct > 0:
        anchor = quantize_money(original_price if original_price and original_price > base_price else base_price)
        discounted = quantize_money(anchor * (Decimal("100") - Decimal(pct)) / Decimal("100"))
        if discounted < Decimal("0.01"):
            discounted = Decimal("0.01")
        return discounted, anchor, pct

    if original_price is not None and quantize_money(original_price) > quantize_money(base_price):
        orig = quantize_money(original_price)
        curr = quantize_money(base_price)
        inferred_pct = int(
            ((orig - curr) * Decimal("100") / orig).quantize(Decimal("1"), rounding=ROUND_HALF_UP)
        )
        return curr, orig, max(1, min(95, inferred_pct))

    return quantize_money(base_price), None, 0


class ProductRepository:
    """Data access layer for storefront catalog and product management."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def list_products(
        self,
        *,
        include_inactive: bool = False,
        only_inactive: bool = False,
        search: str | None = None,
        brand: str | None = None,
        category: str | None = None,
        discounted_only: bool = False,
    ) -> list[Product]:
        """Fetch products filtered by status, brand, category, and search query."""
        stmt = select(Product).order_by(Product.is_trending.desc(), Product.id.asc())
        if only_inactive:
            stmt = stmt.where(Product.is_active.is_(False))
        elif not include_inactive:
            stmt = stmt.where(Product.is_active.is_(True))

        if brand and brand != "all":
            stmt = stmt.where(Product.brand_slug == brand)

        if discounted_only:
            stmt = stmt.where(Product.discount_percent > 0)

        rows = list((await self._session.scalars(stmt)).all())
        if category and category != "all":
            rows = [p for p in rows if category in (p.category_slugs or [])]
        if search:
            q = search.strip().lower()
            rows = [
                p
                for p in rows
                if q in p.name.lower()
                or q in p.short_name.lower()
                or q in p.brand_slug.lower()
                or q in (p.description_uz or "").lower()
                or q in (p.description_en or "").lower()
            ]
        return rows

    async def get_by_id(self, product_id: int) -> Product | None:
        """Return product by primary key."""
        return await self._session.get(Product, product_id)

    async def get_by_slug(self, slug: str) -> Product | None:
        """Return product by unique slug."""
        stmt = select(Product).where(Product.slug == slug)
        return await self._session.scalar(stmt)

    async def ensure_unique_slug(self, base_text: str) -> str:
        """Return a unique slug derived from base_text."""
        base = slugify(base_text)[:70]
        candidate = base
        idx = 2
        while await self.get_by_slug(candidate) is not None:
            candidate = f"{base}-{idx}"
            idx += 1
        return candidate

    async def create_product(
        self,
        *,
        name: str,
        short_name: str | None,
        brand_slug: str,
        price: Decimal,
        discount_percent: int = 0,
        original_price: Decimal | None = None,
        description_uz: str = "",
        description_en: str = "",
        sizes: list[int] | None = None,
        colors: list[dict[str, Any]] | None = None,
        category_slugs: list[str] | None = None,
        primary_image: str,
        stock_qty: int = 20,
        is_trending: bool = False,
        created_by_id: int | None = None,
        slug: str | None = None,
        rating: Decimal = Decimal("4.80"),
        reviews_count: int = 0,
    ) -> Product:
        """Create and flush a new Product record."""
        final_price, final_orig, final_pct = compute_discount_fields(
            base_price=price,
            discount_percent=discount_percent,
            original_price=original_price,
        )
        cats = self._normalize_categories(category_slugs, has_discount=final_pct > 0)
        color_list = colors if colors else [{"name": "Default", "hex": "#18181b", "image": primary_image}]
        size_list = sorted({int(s) for s in (sizes or [38, 39, 40, 41, 42, 43])})
        resolved_slug = slug or await self.ensure_unique_slug(name)

        product = Product(
            slug=resolved_slug,
            name=name.strip(),
            short_name=(short_name or name).strip(),
            brand_slug=brand_slug.strip().lower(),
            price=final_price,
            original_price=final_orig,
            discount_percent=final_pct,
            description_uz=description_uz.strip(),
            description_en=(description_en or description_uz).strip(),
            sizes=size_list,
            colors=color_list,
            category_slugs=cats,
            primary_image=primary_image.strip(),
            stock_qty=max(0, int(stock_qty)),
            rating=rating,
            reviews_count=reviews_count,
            is_trending=bool(is_trending),
            is_active=True,
            created_by_id=created_by_id,
        )
        self._session.add(product)
        await self._session.flush()
        return product

    async def update_product(self, product: Product, **fields: Any) -> Product:
        """Update editable fields on a Product and recalculate discount/categories."""
        for key in (
            "name",
            "short_name",
            "brand_slug",
            "description_uz",
            "description_en",
            "primary_image",
            "stock_qty",
            "is_trending",
        ):
            if key in fields and fields[key] is not None:
                val = fields[key]
                if isinstance(val, str):
                    val = val.strip()
                if key == "brand_slug":
                    val = val.lower()
                setattr(product, key, val)

        if "sizes" in fields and fields["sizes"] is not None:
            product.sizes = sorted({int(s) for s in fields["sizes"]})

        if "colors" in fields and fields["colors"] is not None:
            colors = fields["colors"]
            product.colors = colors or [
                {"name": "Default", "hex": "#18181b", "image": product.primary_image}
            ]
            if product.colors and not fields.get("primary_image"):
                product.primary_image = product.colors[0].get("image") or product.primary_image

        if "price" in fields or "discount_percent" in fields or "original_price" in fields:
            raw_price = (
                quantize_money(fields["price"])
                if fields.get("price") is not None
                else (product.original_price or product.price)
            )
            pct = (
                int(fields["discount_percent"])
                if fields.get("discount_percent") is not None
                else product.discount_percent
            )
            orig = (
                quantize_money(fields["original_price"])
                if fields.get("original_price") is not None
                else (product.original_price if fields.get("price") is None else None)
            )
            final_price, final_orig, final_pct = compute_discount_fields(
                base_price=raw_price,
                discount_percent=pct,
                original_price=orig,
            )
            product.price = final_price
            product.original_price = final_orig
            product.discount_percent = final_pct

        base_cats = (
            fields["category_slugs"]
            if fields.get("category_slugs") is not None
            else product.category_slugs
        )
        product.category_slugs = self._normalize_categories(
            base_cats, has_discount=product.discount_percent > 0
        )
        await self._session.flush()
        return product

    async def apply_discount(
        self,
        product: Product,
        *,
        discount_percent: int,
        new_price: Decimal | None = None,
    ) -> Product:
        """Apply or clear a product discount and sync the 'sale' category."""
        pct = max(0, min(95, int(discount_percent)))
        if pct == 0 and new_price is None:
            if product.original_price is not None:
                product.price = product.original_price
            product.original_price = None
            product.discount_percent = 0
        elif new_price is not None:
            anchor = product.original_price or product.price
            if quantize_money(new_price) >= anchor:
                product.price = quantize_money(new_price)
                product.original_price = None
                product.discount_percent = 0
            else:
                final_price, final_orig, final_pct = compute_discount_fields(
                    base_price=quantize_money(new_price),
                    discount_percent=0,
                    original_price=anchor,
                )
                product.price = final_price
                product.original_price = final_orig
                product.discount_percent = final_pct
        else:
            anchor = product.original_price or product.price
            final_price, final_orig, final_pct = compute_discount_fields(
                base_price=anchor,
                discount_percent=pct,
                original_price=anchor,
            )
            product.price = final_price
            product.original_price = final_orig
            product.discount_percent = final_pct

        product.category_slugs = self._normalize_categories(
            product.category_slugs, has_discount=product.discount_percent > 0
        )
        await self._session.flush()
        return product

    async def soft_delete(self, product: Product) -> Product:
        """Archive product so storefront hides it while preserving order history."""
        product.is_active = False
        product.deleted_at = utc_now()
        await self._session.flush()
        return product

    async def restore(self, product: Product) -> Product:
        """Restore an archived product back to active catalog."""
        product.is_active = True
        product.deleted_at = None
        await self._session.flush()
        return product

    @staticmethod
    def _normalize_categories(
        categories: list[str] | None, *, has_discount: bool
    ) -> list[str]:
        cleaned = [str(c).strip().lower() for c in (categories or []) if str(c).strip()]
        if "all" not in cleaned:
            cleaned.insert(0, "all")
        if has_discount and "sale" not in cleaned:
            cleaned.append("sale")
        elif not has_discount:
            cleaned = [c for c in cleaned if c != "sale"]
        # Preserve order without duplicates
        return list(dict.fromkeys(cleaned))

    async def list_brands(self, *, active_only: bool = True) -> list[Brand]:
        """List brands ordered by sort_order."""
        stmt = select(Brand).order_by(Brand.sort_order.asc(), Brand.id.asc())
        if active_only:
            stmt = stmt.where(Brand.is_active.is_(True))
        return list((await self._session.scalars(stmt)).all())

    async def list_categories(self, *, active_only: bool = True) -> list[Category]:
        """List categories ordered by sort_order."""
        stmt = select(Category).order_by(Category.sort_order.asc(), Category.id.asc())
        if active_only:
            stmt = stmt.where(Category.is_active.is_(True))
        return list((await self._session.scalars(stmt)).all())

    async def create_brand(self, *, name: str, slug: str | None = None, icon_svg: str | None = None) -> Brand:
        """Create a brand entry."""
        clean_slug = slugify(slug or name)
        brand = Brand(slug=clean_slug, name=name.strip(), icon_svg=icon_svg)
        self._session.add(brand)
        await self._session.flush()
        return brand

    async def delete_brand(self, brand_id: int) -> bool:
        """Delete a non-'all' brand."""
        brand = await self._session.get(Brand, brand_id)
        if brand is None or brand.slug == "all":
            return False
        await self._session.delete(brand)
        await self._session.flush()
        return True

    async def create_category(
        self,
        *,
        title_uz: str,
        title_en: str | None = None,
        subtitle_uz: str = "",
        subtitle_en: str = "",
        image_url: str = "",
        slug: str | None = None,
    ) -> Category:
        """Create a category entry."""
        clean_slug = slugify(slug or title_en or title_uz)
        cat = Category(
            slug=clean_slug,
            title_uz=title_uz.strip(),
            title_en=(title_en or title_uz).strip(),
            subtitle_uz=subtitle_uz.strip(),
            subtitle_en=(subtitle_en or subtitle_uz).strip(),
            image_url=image_url.strip(),
        )
        self._session.add(cat)
        await self._session.flush()
        return cat

    async def delete_category(self, category_id: int) -> bool:
        """Delete a non-system category."""
        cat = await self._session.get(Category, category_id)
        if cat is None or cat.slug in {"all", "sale"}:
            return False
        await self._session.delete(cat)
        await self._session.flush()
        return True

    async def get_settings(self) -> StoreSetting:
        """Fetch or create singleton StoreSetting record."""
        setting = await self._session.get(StoreSetting, 1)
        if setting is None:
            setting = StoreSetting(id=1)
            self._session.add(setting)
            await self._session.flush()
        return setting

    async def update_settings(self, **fields: Any) -> StoreSetting:
        """Update global store settings."""
        setting = await self.get_settings()
        currency_symbols = {"EUR": "€", "USD": "$", "UZS": "so'm"}
        for key, value in fields.items():
            if value is not None and hasattr(setting, key):
                setattr(setting, key, value)
        if "currency" in fields and fields["currency"] in currency_symbols and "currency_symbol" not in fields:
            setting.currency_symbol = currency_symbols[fields["currency"]]
        await self._session.flush()
        return setting
