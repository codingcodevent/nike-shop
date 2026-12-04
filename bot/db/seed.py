"""Idempotent initial database seed matching the ATLETE TREND storefront catalog."""

from __future__ import annotations

from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from bot.config import Settings
from bot.db.models import Brand, Category, Product, StoreSetting
from bot.db.repositories.product_repo import ProductRepository
from bot.db.repositories.user_repo import UserRepository

INITIAL_BRANDS = [
    {
        "slug": "all",
        "name": "Barchasi / All",
        "sort_order": 0,
        "icon_svg": '<svg class="icon-md" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/></svg>',
    },
    {
        "slug": "nike",
        "name": "Nike",
        "sort_order": 1,
        "icon_svg": '<svg width="28" height="20" viewBox="0 0 48 24" fill="currentColor"><path d="M46.5 4.2C36.8 11.4 20.8 18.9 12.1 18.9c-4.2 0-6.8-2.1-6.8-5.6 0-2.5 1.3-5.3 3.4-7.8C4.4 9.2 1.2 13.7 1.2 17.5c0 4 3.1 6.3 7.9 6.3 5.5 0 13.2-2.7 37.4-19.6Z"/></svg>',
    },
    {
        "slug": "adidas",
        "name": "Adidas",
        "sort_order": 2,
        "icon_svg": '<svg width="26" height="20" viewBox="0 0 36 24" fill="currentColor"><path d="M4.5 22h5.2l-3.2-5.4-4.5 2.6L4.5 22Zm8.8 0h5.2L12.7 12l-4.5 2.6L13.3 22Zm8.9 0h5.3L18.9 7.2l-4.5 2.6L22.2 22Z"/></svg>',
    },
    {
        "slug": "newbalance",
        "name": "New Balance",
        "sort_order": 3,
        "icon_svg": '<svg width="28" height="20" viewBox="0 0 40 24" fill="currentColor"><path d="M2 19h5.6l3-9.2L14 19h5.2l4.4-14h-5.3l-2.7 8.8L12.4 5H6.5L2 19Zm21.2 0h9.4c3.3 0 5.4-1.7 6.1-4.2.5-1.8-.3-3.2-1.8-3.8 1.5-.6 2.7-1.9 3.1-3.4.6-2.3-1-3.9-4.1-3.9h-8.3L23.2 19Zm5.5-8.6.9-3h3.2c1.1 0 1.6.5 1.4 1.4-.2 1-.9 1.6-2.1 1.6h-3.4Zm-1.4 4.9 1-3.2h3.7c1.2 0 1.8.6 1.5 1.6-.3 1-1.1 1.6-2.4 1.6h-3.8Z"/></svg>',
    },
]

INITIAL_CATEGORIES = [
    ("all", "All Sneakers", "Barcha krossovkalar", "120+ Models", "120+ model", "./assets/images/sneaker-af1-bone.jpg", 0),
    ("lifestyle", "Lifestyle", "Kundalik uslub", "Everyday Style", "Har kunlik kiyim", "./assets/images/sneaker-nb2002r.jpg", 1),
    ("running", "Running", "Yugurish uchun", "Performance", "Yuqori qulaylik", "./assets/images/sneaker-nb530.jpg", 2),
    ("classic", "Classic", "Klassika", "Timeless Models", "Doimiy trend", "./assets/images/sneaker-samba.jpg", 3),
    ("chunky", "Chunky", "Massiv modellar", "Bold Looks", "Yorqin ko'rinish", "./assets/images/sneaker-campus-black.jpg", 4),
    ("slides", "Slides & Sandals", "Shippaklar", "Comfort First", "Yengil va qulay", "./assets/images/sneaker-slides.jpg", 5),
    ("kids", "Kids", "Bolalar uchun", "Little Trends", "Kichik o'lchamlar", "./assets/images/sneaker-af1-white.jpg", 6),
    ("sale", "Sale", "Chegirmalar", "Best Deals", "Eng zo'r narxlar", "./assets/images/sneaker-dunk-pink.jpg", 7),
]

INITIAL_PRODUCTS = [
    {
        "slug": "af1-07",
        "name": "Nike Air Force 1 '07",
        "short_name": "Nike Air Force 1",
        "brand_slug": "nike",
        "price": Decimal("129.00"),
        "original_price": None,
        "rating": Decimal("4.80"),
        "reviews_count": 124,
        "is_trending": True,
        "category_slugs": ["all", "lifestyle", "classic", "kids"],
        "sizes": [36, 37, 38, 39, 40, 41, 42, 43],
        "description_en": "A timeless classic, the Nike Air Force 1 '07 combines iconic style with everyday comfort. Perfect for any occasion.",
        "description_uz": "Klassik dizayn va kundalik qulaylik uyg'unligi. Nike Air Force 1 '07 har qanday obrazga mos tushadi.",
        "colors": [
            {"name": "Light Bone", "hex": "#d6d1c4", "image": "./assets/images/sneaker-af1-bone.jpg"},
            {"name": "Pure White", "hex": "#f5f5f5", "image": "./assets/images/sneaker-af1-white.jpg"},
            {"name": "Triple Black", "hex": "#1c1c1e", "image": "./assets/images/sneaker-airmax-black.jpg"},
            {"name": "Slate Grey", "hex": "#8e9299", "image": "./assets/images/sneaker-nb2002r.jpg"},
        ],
    },
    {
        "slug": "nb-530",
        "name": "New Balance 530",
        "short_name": "New Balance 530",
        "brand_slug": "newbalance",
        "price": Decimal("139.00"),
        "original_price": None,
        "rating": Decimal("4.90"),
        "reviews_count": 98,
        "is_trending": True,
        "category_slugs": ["all", "running", "lifestyle", "chunky"],
        "sizes": [36, 37, 38, 39, 40, 41, 42, 43],
        "description_en": "Retro 2000s running heritage meets breathable mesh and ABZORB cushioning for effortless all-day wear.",
        "description_uz": "2000-yillar retro yugurish uslubi, havo o'tkazuvchi to'rli material va yumshoq ABZORB amortizatsiyasi.",
        "colors": [
            {"name": "White Silver", "hex": "#d8dce3", "image": "./assets/images/sneaker-nb530.jpg"},
            {"name": "Steel Grey", "hex": "#767b84", "image": "./assets/images/sneaker-nb2002r.jpg"},
        ],
    },
    {
        "slug": "dunk-low",
        "name": "Nike Dunk Low",
        "short_name": "Nike Dunk Low",
        "brand_slug": "nike",
        "price": Decimal("129.00"),
        "original_price": Decimal("145.00"),
        "rating": Decimal("4.70"),
        "reviews_count": 86,
        "is_trending": True,
        "category_slugs": ["all", "lifestyle", "sale", "kids"],
        "sizes": [36, 37, 38, 39, 40, 41, 42, 43],
        "description_en": "Created for the hardwood and taken to the streets, featuring crisp leather overlays and soft foam cushioning.",
        "description_uz": "Basketbol maydonidan ko'cha uslubiga kirib kelgan afsonaviy model. Tabiiy charm va yengil taglik.",
        "colors": [
            {"name": "Rose Whisper", "hex": "#d89aa8", "image": "./assets/images/sneaker-dunk-pink.jpg"},
            {"name": "Light Bone", "hex": "#d6d1c4", "image": "./assets/images/sneaker-af1-bone.jpg"},
            {"name": "Pure White", "hex": "#f5f5f5", "image": "./assets/images/sneaker-af1-white.jpg"},
        ],
    },
    {
        "slug": "nb-2002r",
        "name": "New Balance 2002R",
        "short_name": "New Balance 2002R",
        "brand_slug": "newbalance",
        "price": Decimal("149.00"),
        "original_price": None,
        "rating": Decimal("4.80"),
        "reviews_count": 74,
        "is_trending": True,
        "category_slugs": ["all", "running", "lifestyle", "chunky"],
        "sizes": [37, 38, 39, 40, 41, 42, 43, 44],
        "description_en": "Premium suede panels paired with technical mesh and N-ergy shock absorption for superior street comfort.",
        "description_uz": "Yuqori sifatli zamsh va N-ergy texnologiyasi bilan jihozlangan zamonaviy shahar krossovkasi.",
        "colors": [
            {"name": "Rain Cloud", "hex": "#828791", "image": "./assets/images/sneaker-nb2002r.jpg"},
            {"name": "Silver Navy", "hex": "#cbd2dc", "image": "./assets/images/sneaker-nb530.jpg"},
        ],
    },
    {
        "slug": "samba-og",
        "name": "Adidas Samba OG",
        "short_name": "Adidas Samba",
        "brand_slug": "adidas",
        "price": Decimal("119.00"),
        "original_price": None,
        "rating": Decimal("4.90"),
        "reviews_count": 142,
        "is_trending": True,
        "category_slugs": ["all", "classic", "lifestyle"],
        "sizes": [36, 37, 38, 39, 40, 41, 42, 43],
        "description_en": "Born on the pitch, the Samba OG stays an icon with smooth full-grain leather, suede T-toe, and gum outsole.",
        "description_uz": "Haqiqiy klassika: silliq charm, zamsh tumshuq qismi va mustahkam kauchuk taglik.",
        "colors": [
            {"name": "Cloud White", "hex": "#f1f1ef", "image": "./assets/images/sneaker-samba.jpg"},
            {"name": "Core Black", "hex": "#1b1c20", "image": "./assets/images/sneaker-campus-black.jpg"},
        ],
    },
    {
        "slug": "airmax-270",
        "name": "Nike Air Max 270",
        "short_name": "Nike Air Max 270",
        "brand_slug": "nike",
        "price": Decimal("159.00"),
        "original_price": Decimal("179.00"),
        "rating": Decimal("4.70"),
        "reviews_count": 65,
        "is_trending": False,
        "category_slugs": ["all", "running", "sale"],
        "sizes": [38, 39, 40, 41, 42, 43, 44],
        "description_en": "Engineered with Nike's largest lifestyle heel Air unit for ultra-soft strides and sleek breathable knit upper.",
        "description_uz": "Katta Air havo yostiqchasi va nafas oluvchi yengil mato bilan kun bo'yi yumshoq qadamlar.",
        "colors": [
            {"name": "Triple Black", "hex": "#161618", "image": "./assets/images/sneaker-airmax-black.jpg"},
            {"name": "Pure White", "hex": "#f3f3f3", "image": "./assets/images/sneaker-af1-white.jpg"},
        ],
    },
    {
        "slug": "campus-00s",
        "name": "Adidas Campus 00s",
        "short_name": "Adidas Campus 00s",
        "brand_slug": "adidas",
        "price": Decimal("119.00"),
        "original_price": None,
        "rating": Decimal("4.80"),
        "reviews_count": 91,
        "is_trending": False,
        "category_slugs": ["all", "chunky", "lifestyle"],
        "sizes": [36, 37, 38, 39, 40, 41, 42, 43],
        "description_en": "Inspired by 2000s skate culture with plush suede upper, wide laces, and bold oversized three-stripes.",
        "description_uz": "2000-yillar skeyt uslubidagi yumshoq zamsh, keng bog'ichlar va qalin taglikli mashhur model.",
        "colors": [
            {"name": "Black", "hex": "#18181b", "image": "./assets/images/sneaker-campus-black.jpg"},
            {"name": "White Gum", "hex": "#ebe9e4", "image": "./assets/images/sneaker-samba.jpg"},
        ],
    },
    {
        "slug": "adilette-slide",
        "name": "Adidas Adilette Slide",
        "short_name": "Adilette Slide",
        "brand_slug": "adidas",
        "price": Decimal("49.00"),
        "original_price": Decimal("59.00"),
        "rating": Decimal("4.60"),
        "reviews_count": 53,
        "is_trending": False,
        "category_slugs": ["all", "slides", "sale"],
        "sizes": [37, 38, 39, 40, 41, 42, 43, 44],
        "description_en": "Lightweight contoured footbed built for quick recovery, poolside days, and relaxed indoor comfort.",
        "description_uz": "Yengil va suvga chidamli anatomik taglik. Dam olish va kundalik kiyish uchun juda qulay.",
        "colors": [
            {"name": "Matte Black", "hex": "#141416", "image": "./assets/images/sneaker-slides.jpg"},
        ],
    },
]


async def seed_initial_data(session: AsyncSession, settings: Settings) -> None:
    """Seed brands, categories, products, store settings, and configured staff accounts."""
    brand_count = int((await session.scalar(select(func.count(Brand.id)))) or 0)
    if brand_count == 0:
        for b in INITIAL_BRANDS:
            session.add(Brand(**b))

    cat_count = int((await session.scalar(select(func.count(Category.id)))) or 0)
    if cat_count == 0:
        for slug, title_en, title_uz, sub_en, sub_uz, img, sort_order in INITIAL_CATEGORIES:
            session.add(
                Category(
                    slug=slug,
                    title_en=title_en,
                    title_uz=title_uz,
                    subtitle_en=sub_en,
                    subtitle_uz=sub_uz,
                    image_url=img,
                    sort_order=sort_order,
                )
            )

    setting = await session.get(StoreSetting, 1)
    if setting is None:
        session.add(StoreSetting(id=1, store_name=settings.STORE_NAME))

    product_count = int((await session.scalar(select(func.count(Product.id)))) or 0)
    if product_count == 0:
        prod_repo = ProductRepository(session)
        for item in INITIAL_PRODUCTS:
            await prod_repo.create_product(
                slug=item["slug"],
                name=item["name"],
                short_name=item["short_name"],
                brand_slug=item["brand_slug"],
                price=item["price"],
                original_price=item["original_price"],
                description_uz=item["description_uz"],
                description_en=item["description_en"],
                sizes=item["sizes"],
                colors=item["colors"],
                category_slugs=item["category_slugs"],
                primary_image=item["colors"][0]["image"],
                stock_qty=25,
                is_trending=item["is_trending"],
                rating=item["rating"],
                reviews_count=item["reviews_count"],
            )

    # Ensure configured Admin and Moderator records exist with accurate roles
    user_repo = UserRepository(session)
    for admin_id in settings.ADMIN_IDS:
        user = await user_repo.get_or_create(telegram_id=admin_id)
        await user_repo.set_role(user, "admin")
    for mod_id in settings.MODERATOR_IDS:
        user = await user_repo.get_or_create(telegram_id=mod_id)
        if user.role != "admin":
            await user_repo.set_role(user, "moderator")

    await session.flush()
