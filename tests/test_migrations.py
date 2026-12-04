"""Tests verifying Alembic migration compatibility with pre-existing SQLite databases."""

from __future__ import annotations

import asyncio
import os
import sqlite3
from pathlib import Path

from alembic import command
from alembic.config import Config

from bot.config import Settings
from bot.db.engine import create_db_engine, create_session_factory
from bot.db.repositories.user_repo import UserRepository
from bot.db.seed import seed_initial_data


async def test_alembic_upgrades_legacy_users_table_and_seeds_idempotently(
    tmp_path: Path,
) -> None:
    """Create a legacy SQLite DB with old users schema, upgrade via Alembic, and verify data."""
    db_file = tmp_path / "legacy.db"
    conn = sqlite3.connect(db_file)
    conn.execute(
        """
        CREATE TABLE users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            telegram_id BIGINT NOT NULL UNIQUE,
            username VARCHAR(64),
            tg_first_name VARCHAR(128),
            first_name VARCHAR(64),
            last_name VARCHAR(64),
            phone_number VARCHAR(24),
            is_registered BOOLEAN NOT NULL DEFAULT 0,
            is_subscribed BOOLEAN NOT NULL DEFAULT 0,
            registered_at DATETIME,
            created_at DATETIME NOT NULL,
            updated_at DATETIME NOT NULL
        )
        """
    )
    conn.execute(
        """
        INSERT INTO users (telegram_id, username, first_name, last_name, phone_number, is_registered, is_subscribed, created_at, updated_at)
        VALUES (123456, 'legacy_user', 'Eski', 'Xaridor', '+998901234567', 1, 1, '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z')
        """
    )
    conn.commit()
    conn.close()

    db_url = f"sqlite+aiosqlite:///{db_file.as_posix()}"
    prev_env = os.environ.get("DATABASE_URL")
    os.environ["DATABASE_URL"] = db_url
    try:
        cfg = Config("alembic.ini")
        await asyncio.to_thread(command.upgrade, cfg, "head")
    finally:
        if prev_env is None:
            os.environ.pop("DATABASE_URL", None)
        else:
            os.environ["DATABASE_URL"] = prev_env

    # Verify legacy user row survived with default role='customer' and seed works idempotently
    settings = Settings(
        _env_file=None,
        BOT_TOKEN="123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11",
        WEBAPP_URL="https://store.example.com",
        DATABASE_URL=db_url,
    )
    engine = create_db_engine(db_url)
    factory = create_session_factory(engine)
    async with factory() as session:
        legacy = await UserRepository(session).get_by_telegram_id(123456)
        assert legacy is not None
        assert legacy.first_name == "Eski"
        assert legacy.role == "customer"

        await seed_initial_data(session, settings)
        await seed_initial_data(session, settings)  # Idempotent second call
        await session.commit()

        admin_user = await UserRepository(session).get_by_telegram_id(6146333627)
        mod_user = await UserRepository(session).get_by_telegram_id(5065091729)
        assert admin_user is not None and admin_user.role == "admin"
        assert mod_user is not None and mod_user.role == "moderator"

    await engine.dispose()
