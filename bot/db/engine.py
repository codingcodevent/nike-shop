"""Async SQLAlchemy engine and session factory for SQLite."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from sqlalchemy import event, inspect, text
from sqlalchemy.engine import make_url
from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)

from bot.db.base import Base


def _ensure_sqlite_directory(database_url: str) -> bool:
    """Create parent directory for file-backed SQLite and report if file-backed."""
    url = make_url(database_url)
    if not url.drivername.startswith("sqlite"):
        return False

    db_path = url.database
    if not db_path or db_path == ":memory:" or db_path.startswith("file::memory:"):
        return False

    Path(db_path).parent.mkdir(parents=True, exist_ok=True)
    return True


def create_db_engine(database_url: str, *, echo: bool = False) -> AsyncEngine:
    """Create an async SQLAlchemy engine configured for SQLite."""
    is_file_sqlite = _ensure_sqlite_directory(database_url)
    engine = create_async_engine(database_url, echo=echo)

    if make_url(database_url).drivername.startswith("sqlite"):

        @event.listens_for(engine.sync_engine, "connect")
        def _set_sqlite_pragmas(dbapi_conn: Any, _connection_record: Any) -> None:
            cursor = dbapi_conn.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.execute("PRAGMA busy_timeout=5000")
            if is_file_sqlite:
                cursor.execute("PRAGMA journal_mode=WAL")
                cursor.execute("PRAGMA synchronous=NORMAL")
            cursor.close()

    return engine


def create_session_factory(engine: AsyncEngine) -> async_sessionmaker[AsyncSession]:
    """Create an async session maker bound to the given engine."""
    return async_sessionmaker(
        bind=engine,
        class_=AsyncSession,
        expire_on_commit=False,
        autoflush=False,
    )


def _ensure_legacy_columns(sync_conn: Any) -> None:
    """Add backward-compatible columns to pre-existing databases."""
    inspector = inspect(sync_conn)
    if "users" in inspector.get_table_names():
        columns = {col["name"] for col in inspector.get_columns("users")}
        if "role" not in columns:
            sync_conn.execute(
                text(
                    "ALTER TABLE users ADD COLUMN role VARCHAR(24) NOT NULL DEFAULT 'customer'"
                )
            )


async def init_db(engine: AsyncEngine) -> None:
    """Create all database tables if they do not exist and ensure new columns."""
    import bot.db.models  # noqa: F401  Ensure all ORM models are registered on Base.metadata

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        await conn.run_sync(_ensure_legacy_columns)
