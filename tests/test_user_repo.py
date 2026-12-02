"""Unit tests for SQLAlchemy UserRepository, config, and input validators."""

from __future__ import annotations

from pathlib import Path

import pytest
from pydantic import ValidationError

from bot.config import Settings
from bot.db.engine import create_db_engine, create_session_factory, init_db
from bot.db.repositories.user_repo import UserRepository
from bot.services.validators import normalize_phone, validate_name


async def test_user_repository_lifecycle(db_session_factory) -> None:
    """Verify get_or_create, complete_registration, and subscription flag updates."""
    async with db_session_factory() as session:
        repo = UserRepository(session)
        user = await repo.get_or_create(
            telegram_id=10001,
            username="ali_dev",
            tg_first_name="Ali",
        )
        assert user.id is not None
        assert user.is_registered is False
        assert user.is_subscribed is False

        await repo.complete_registration(
            user=user,
            first_name="Ali",
            last_name="Valiyev",
            phone_number="+998901234567",
        )
        await repo.set_subscription_status(user, True)
        await session.commit()

    async with db_session_factory() as session:
        repo = UserRepository(session)
        fetched = await repo.get_by_telegram_id(10001)
        assert fetched is not None
        assert fetched.first_name == "Ali"
        assert fetched.last_name == "Valiyev"
        assert fetched.phone_number == "+998901234567"
        assert fetched.is_registered is True
        assert fetched.is_subscribed is True
        assert fetched.registered_at is not None


async def test_file_sqlite_engine_creates_directory_and_persists(tmp_path: Path) -> None:
    """Verify file-backed SQLite engine creates parent dir and persists records."""
    db_file = tmp_path / "nested" / "bot.db"
    engine = create_db_engine(f"sqlite+aiosqlite:///{db_file.as_posix()}")
    await init_db(engine)
    factory = create_session_factory(engine)

    async with factory() as session:
        repo = UserRepository(session)
        user = await repo.get_or_create(telegram_id=55555, username="file_user")
        await repo.complete_registration(user, "Sardor", "Rahimov", "+998911234567")
        await session.commit()

    await engine.dispose()
    assert db_file.exists()


def test_settings_validation_and_multi_channels() -> None:
    """Verify HTTPS validation for WEBAPP_URL and JSON multi-channel parsing."""
    with pytest.raises(ValidationError):
        Settings(
            _env_file=None,
            BOT_TOKEN="123:ABC",
            WEBAPP_URL="http://localhost:3000",
        )

    settings = Settings(
        _env_file=None,
        BOT_TOKEN="123:ABC",
        WEBAPP_URL="https://shop.example.com",
        REQUIRED_CHANNELS_JSON=(
            '[{"chat_id": "@chan1", "title": "1-kanal", "url": "https://t.me/chan1"},'
            '{"chat_id": "-1001234567890", "title": "2-kanal", "url": "https://t.me/+abc"}]'
        ),
    )
    channels = settings.required_channels
    assert len(channels) == 2
    assert channels[0].chat_id == "@chan1"
    assert channels[1].chat_id == -1001234567890


def test_validate_name() -> None:
    """Verify valid and invalid name inputs."""
    assert validate_name("  Azizbek  ") == "Azizbek"
    assert validate_name("Muhammad Ali") == "Muhammad Ali"
    assert validate_name("A") is None
    assert validate_name("/start") is None
    assert validate_name("12345") is None
    assert validate_name("") is None


def test_normalize_phone() -> None:
    """Verify phone number normalization across supported formats."""
    assert normalize_phone("+998 90 123-45-67") == "+998901234567"
    assert normalize_phone("998901234567") == "+998901234567"
    assert normalize_phone("901234567") == "+998901234567"
    assert normalize_phone("abc123") is None
    assert normalize_phone("12345") is None
