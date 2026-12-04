"""Initial portable schema for storefront, admin panel, promos, orders, and stats.

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-12-04 09:50:00
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0001_initial_schema"
down_revision: Union[str, Sequence[str], None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing_tables = set(inspector.get_table_names())

    if "users" not in existing_tables:
        op.create_table(
            "users",
            sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
            sa.Column("telegram_id", sa.BigInteger(), nullable=False),
            sa.Column("username", sa.String(length=64), nullable=True),
            sa.Column("tg_first_name", sa.String(length=128), nullable=True),
            sa.Column("first_name", sa.String(length=64), nullable=True),
            sa.Column("last_name", sa.String(length=64), nullable=True),
            sa.Column("phone_number", sa.String(length=24), nullable=True),
            sa.Column("role", sa.String(length=24), server_default="customer", nullable=False),
            sa.Column("is_registered", sa.Boolean(), nullable=False, server_default=sa.false()),
            sa.Column("is_subscribed", sa.Boolean(), nullable=False, server_default=sa.false()),
            sa.Column("registered_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_users_telegram_id", "users", ["telegram_id"], unique=True)
    else:
        user_cols = {col["name"] for col in inspector.get_columns("users")}
        if "role" not in user_cols:
            with op.batch_alter_table("users") as batch_op:
                batch_op.add_column(
                    sa.Column("role", sa.String(length=24), server_default="customer", nullable=False)
                )

    if "brands" not in existing_tables:
        op.create_table(
            "brands",
            sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
            sa.Column("slug", sa.String(length=64), nullable=False),
            sa.Column("name", sa.String(length=80), nullable=False),
            sa.Column("icon_svg", sa.Text(), nullable=True),
            sa.Column("sort_order", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_brands_slug", "brands", ["slug"], unique=True)

    if "categories" not in existing_tables:
        op.create_table(
            "categories",
            sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
            sa.Column("slug", sa.String(length=64), nullable=False),
            sa.Column("title_en", sa.String(length=120), nullable=False),
            sa.Column("title_uz", sa.String(length=120), nullable=False),
            sa.Column("subtitle_en", sa.String(length=160), nullable=False, server_default=""),
            sa.Column("subtitle_uz", sa.String(length=160), nullable=False, server_default=""),
            sa.Column("image_url", sa.String(length=512), nullable=False, server_default=""),
            sa.Column("sort_order", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_categories_slug", "categories", ["slug"], unique=True)

    if "products" not in existing_tables:
        op.create_table(
            "products",
            sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
            sa.Column("slug", sa.String(length=80), nullable=False),
            sa.Column("name", sa.String(length=160), nullable=False),
            sa.Column("short_name", sa.String(length=120), nullable=False),
            sa.Column("brand_slug", sa.String(length=64), nullable=False),
            sa.Column("price", sa.Numeric(12, 2), nullable=False),
            sa.Column("original_price", sa.Numeric(12, 2), nullable=True),
            sa.Column("discount_percent", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("description_uz", sa.Text(), nullable=False, server_default=""),
            sa.Column("description_en", sa.Text(), nullable=False, server_default=""),
            sa.Column("sizes", sa.JSON(), nullable=False),
            sa.Column("colors", sa.JSON(), nullable=False),
            sa.Column("category_slugs", sa.JSON(), nullable=False),
            sa.Column("primary_image", sa.String(length=512), nullable=False),
            sa.Column("stock_qty", sa.Integer(), nullable=False, server_default="20"),
            sa.Column("rating", sa.Numeric(3, 2), nullable=False, server_default="4.80"),
            sa.Column("reviews_count", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("is_trending", sa.Boolean(), nullable=False, server_default=sa.false()),
            sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
            sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("views_count", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("cart_adds_count", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("orders_count", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("units_sold", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("revenue_total", sa.Numeric(14, 2), nullable=False, server_default="0.00"),
            sa.Column("created_by_id", sa.BigInteger(), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_products_slug", "products", ["slug"], unique=True)
        op.create_index("ix_products_brand_slug", "products", ["brand_slug"], unique=False)
        op.create_index("ix_products_is_active", "products", ["is_active"], unique=False)

    if "product_events" not in existing_tables:
        op.create_table(
            "product_events",
            sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
            sa.Column("product_id", sa.Integer(), nullable=False),
            sa.Column("user_telegram_id", sa.BigInteger(), nullable=True),
            sa.Column("event_type", sa.String(length=24), nullable=False),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
            sa.ForeignKeyConstraint(["product_id"], ["products.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_product_events_product_id", "product_events", ["product_id"], unique=False)
        op.create_index("ix_product_events_event_type", "product_events", ["event_type"], unique=False)
        op.create_index("ix_product_events_created_at", "product_events", ["created_at"], unique=False)

    if "promo_codes" not in existing_tables:
        op.create_table(
            "promo_codes",
            sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
            sa.Column("code", sa.String(length=40), nullable=False),
            sa.Column("discount_type", sa.String(length=16), nullable=False, server_default="percent"),
            sa.Column("discount_value", sa.Numeric(12, 2), nullable=False),
            sa.Column("min_order_amount", sa.Numeric(12, 2), nullable=False, server_default="0.00"),
            sa.Column("max_uses", sa.Integer(), nullable=True),
            sa.Column("used_count", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("per_user_limit", sa.Integer(), nullable=False, server_default="1"),
            sa.Column("expires_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
            sa.Column("note", sa.String(length=255), nullable=True),
            sa.Column("created_by_id", sa.BigInteger(), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_promo_codes_code", "promo_codes", ["code"], unique=True)

    if "orders" not in existing_tables:
        op.create_table(
            "orders",
            sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
            sa.Column("order_number", sa.String(length=32), nullable=False),
            sa.Column("user_telegram_id", sa.BigInteger(), nullable=False),
            sa.Column("customer_name", sa.String(length=128), nullable=False),
            sa.Column("customer_phone", sa.String(length=32), nullable=False),
            sa.Column("customer_address", sa.String(length=300), nullable=False),
            sa.Column("delivery_method", sa.String(length=24), nullable=False, server_default="courier"),
            sa.Column("note", sa.Text(), nullable=True),
            sa.Column("subtotal_amount", sa.Numeric(12, 2), nullable=False),
            sa.Column("discount_amount", sa.Numeric(12, 2), nullable=False, server_default="0.00"),
            sa.Column("delivery_fee", sa.Numeric(12, 2), nullable=False, server_default="0.00"),
            sa.Column("total_amount", sa.Numeric(12, 2), nullable=False),
            sa.Column("currency", sa.String(length=12), nullable=False, server_default="EUR"),
            sa.Column("promo_code_id", sa.Integer(), nullable=True),
            sa.Column("promo_code_text", sa.String(length=40), nullable=True),
            sa.Column("status", sa.String(length=24), nullable=False, server_default="new"),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
            sa.ForeignKeyConstraint(["promo_code_id"], ["promo_codes.id"], ondelete="SET NULL"),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_orders_order_number", "orders", ["order_number"], unique=True)
        op.create_index("ix_orders_user_telegram_id", "orders", ["user_telegram_id"], unique=False)
        op.create_index("ix_orders_status", "orders", ["status"], unique=False)
        op.create_index("ix_orders_created_at", "orders", ["created_at"], unique=False)

    if "order_items" not in existing_tables:
        op.create_table(
            "order_items",
            sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
            sa.Column("order_id", sa.Integer(), nullable=False),
            sa.Column("product_id", sa.Integer(), nullable=True),
            sa.Column("product_slug", sa.String(length=80), nullable=False),
            sa.Column("product_name", sa.String(length=160), nullable=False),
            sa.Column("color_name", sa.String(length=80), nullable=False, server_default="Default"),
            sa.Column("size", sa.Integer(), nullable=False),
            sa.Column("qty", sa.Integer(), nullable=False),
            sa.Column("unit_price", sa.Numeric(12, 2), nullable=False),
            sa.Column("line_total", sa.Numeric(12, 2), nullable=False),
            sa.ForeignKeyConstraint(["order_id"], ["orders.id"], ondelete="CASCADE"),
            sa.ForeignKeyConstraint(["product_id"], ["products.id"], ondelete="SET NULL"),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_order_items_order_id", "order_items", ["order_id"], unique=False)

    if "promo_usages" not in existing_tables:
        op.create_table(
            "promo_usages",
            sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
            sa.Column("promo_code_id", sa.Integer(), nullable=False),
            sa.Column("user_telegram_id", sa.BigInteger(), nullable=False),
            sa.Column("order_id", sa.Integer(), nullable=False),
            sa.Column("discount_applied", sa.Numeric(12, 2), nullable=False),
            sa.Column("used_at", sa.DateTime(timezone=True), nullable=False),
            sa.ForeignKeyConstraint(["order_id"], ["orders.id"], ondelete="CASCADE"),
            sa.ForeignKeyConstraint(["promo_code_id"], ["promo_codes.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_promo_usages_promo_code_id", "promo_usages", ["promo_code_id"], unique=False)
        op.create_index("ix_promo_usages_user_telegram_id", "promo_usages", ["user_telegram_id"], unique=False)
        op.create_index("ix_promo_usages_order_id", "promo_usages", ["order_id"], unique=False)

    if "store_settings" not in existing_tables:
        op.create_table(
            "store_settings",
            sa.Column("id", sa.Integer(), nullable=False),
            sa.Column("store_name", sa.String(length=120), nullable=False, server_default="ATLETE TREND"),
            sa.Column("currency", sa.String(length=12), nullable=False, server_default="EUR"),
            sa.Column("currency_symbol", sa.String(length=12), nullable=False, server_default="€"),
            sa.Column("delivery_fee", sa.Numeric(12, 2), nullable=False, server_default="0.00"),
            sa.Column("free_delivery_threshold", sa.Numeric(12, 2), nullable=False, server_default="0.00"),
            sa.Column("contact_phone", sa.String(length=32), nullable=False, server_default="+998 90 123 45 67"),
            sa.Column("instagram_handle", sa.String(length=64), nullable=False, server_default="@atlete_trend"),
            sa.Column("store_address", sa.String(length=255), nullable=False, server_default="Toshkent, Amir Temur shoh ko'chasi 45"),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
            sa.PrimaryKeyConstraint("id"),
        )

    if "admin_login_tokens" not in existing_tables:
        op.create_table(
            "admin_login_tokens",
            sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
            sa.Column("telegram_id", sa.BigInteger(), nullable=False),
            sa.Column("code_hash", sa.String(length=64), nullable=False),
            sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("used_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_admin_login_tokens_telegram_id", "admin_login_tokens", ["telegram_id"], unique=False)
        op.create_index("ix_admin_login_tokens_code_hash", "admin_login_tokens", ["code_hash"], unique=True)

    if "audit_logs" not in existing_tables:
        op.create_table(
            "audit_logs",
            sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
            sa.Column("actor_telegram_id", sa.BigInteger(), nullable=False),
            sa.Column("actor_role", sa.String(length=24), nullable=False),
            sa.Column("action", sa.String(length=64), nullable=False),
            sa.Column("entity_type", sa.String(length=32), nullable=False),
            sa.Column("entity_id", sa.String(length=64), nullable=True),
            sa.Column("details", sa.JSON(), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_audit_logs_actor_telegram_id", "audit_logs", ["actor_telegram_id"], unique=False)
        op.create_index("ix_audit_logs_action", "audit_logs", ["action"], unique=False)
        op.create_index("ix_audit_logs_created_at", "audit_logs", ["created_at"], unique=False)


def downgrade() -> None:
    op.drop_table("audit_logs")
    op.drop_table("admin_login_tokens")
    op.drop_table("store_settings")
    op.drop_table("promo_usages")
    op.drop_table("order_items")
    op.drop_table("orders")
    op.drop_table("promo_codes")
    op.drop_table("product_events")
    op.drop_table("products")
    op.drop_table("categories")
    op.drop_table("brands")
