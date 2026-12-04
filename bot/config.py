"""Application configuration loaded from environment variables."""

from __future__ import annotations

import hashlib
import json
from functools import lru_cache
from typing import Annotated, Any

from pydantic import BaseModel, Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


class ChannelConfig(BaseModel):
    """Configuration for a single mandatory subscription channel."""

    chat_id: int | str
    title: str = "Rasmiy kanal"
    url: str

    @field_validator("chat_id", mode="before")
    @classmethod
    def _parse_chat_id(cls, value: int | str) -> int | str:
        if isinstance(value, int):
            return value
        cleaned = str(value).strip()
        if cleaned.lstrip("-").isdigit():
            return int(cleaned)
        if not cleaned.startswith("@"):
            return f"@{cleaned}"
        return cleaned

    @field_validator("url")
    @classmethod
    def _validate_url(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned.startswith(("https://", "http://")):
            raise ValueError("Channel URL must start with https:// or http://")
        return cleaned


class Settings(BaseSettings):
    """Bot settings validated via Pydantic."""

    BOT_TOKEN: SecretStr
    WEBAPP_URL: str
    STORE_NAME: str = "ATLETE TREND"
    DATABASE_URL: str = "sqlite+aiosqlite:///./data/bot.db"

    CHANNEL_ID: str | None = None
    CHANNEL_TITLE: str = "Rasmiy kanal"
    CHANNEL_URL: str | None = None
    REQUIRED_CHANNELS_JSON: str | None = None

    ALLOW_MANUAL_PHONE: bool = True
    THROTTLE_RATE_SECONDS: float = 0.5
    LOG_LEVEL: str = "INFO"

    API_HOST: str = "0.0.0.0"
    API_PORT: int = 8000
    ADMIN_IDS: Annotated[list[int], NoDecode] = Field(default_factory=lambda: [6146333627])
    MODERATOR_IDS: Annotated[list[int], NoDecode] = Field(default_factory=lambda: [5065091729])
    ADMIN_SESSION_SECRET: SecretStr | None = None
    INIT_DATA_TTL_SECONDS: int = 86400
    UPLOAD_DIR: str = "data/uploads"
    MAX_UPLOAD_SIZE_MB: int = 5
    ALLOW_DEV_AUTH: bool = False

    model_config = SettingsConfigDict(
        env_file=(".env", "bot/.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @field_validator("ADMIN_IDS", "MODERATOR_IDS", mode="before")
    @classmethod
    def _parse_id_list(cls, value: Any) -> list[int]:
        if value is None or value == "":
            return []
        if isinstance(value, int):
            return [value]
        if isinstance(value, (list, tuple, set)):
            return [int(item) for item in value]
        raw = str(value).strip()
        if not raw:
            return []
        if raw.startswith("["):
            parsed = json.loads(raw)
            if not isinstance(parsed, list):
                raise ValueError("Expected JSON array of Telegram user IDs")
            return [int(item) for item in parsed]
        return [int(part.strip()) for part in raw.split(",") if part.strip()]

    @field_validator("WEBAPP_URL")
    @classmethod
    def _validate_webapp_url(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned.startswith("https://"):
            raise ValueError(
                "WEBAPP_URL must start with 'https://'. Telegram requires HTTPS for Web Apps."
            )
        return cleaned

    @property
    def admin_webapp_url(self) -> str:
        """Return Admin Panel Mini App URL derived from WEBAPP_URL."""
        return f"{self.WEBAPP_URL.rstrip('/')}/admin"

    @property
    def session_secret_bytes(self) -> bytes:
        """Return signing secret bytes for admin bearer session tokens."""
        if self.ADMIN_SESSION_SECRET is not None:
            raw = self.ADMIN_SESSION_SECRET.get_secret_value().strip()
            if raw:
                return raw.encode("utf-8")
        return hashlib.sha256(
            f"atlete-session:{self.BOT_TOKEN.get_secret_value()}".encode("utf-8")
        ).digest()

    def resolve_configured_role(self, telegram_id: int) -> str | None:
        """Return configured staff role ('admin' or 'moderator') for a Telegram ID."""
        if telegram_id in self.ADMIN_IDS:
            return "admin"
        if telegram_id in self.MODERATOR_IDS:
            return "moderator"
        return None

    @property
    def required_channels(self) -> list[ChannelConfig]:
        """Return parsed mandatory subscription channels."""
        if self.REQUIRED_CHANNELS_JSON and self.REQUIRED_CHANNELS_JSON.strip():
            raw_items = json.loads(self.REQUIRED_CHANNELS_JSON)
            if not isinstance(raw_items, list):
                raise ValueError("REQUIRED_CHANNELS_JSON must be a JSON list")
            return [ChannelConfig.model_validate(item) for item in raw_items]

        if self.CHANNEL_ID and self.CHANNEL_ID.strip():
            raw_id = self.CHANNEL_ID.strip()
            url = (self.CHANNEL_URL or "").strip()
            if not url:
                if raw_id.startswith("@"):
                    url = f"https://t.me/{raw_id.lstrip('@')}"
                else:
                    raise ValueError(
                        "CHANNEL_URL is required when CHANNEL_ID is a numeric chat ID."
                    )
            return [
                ChannelConfig(
                    chat_id=raw_id,
                    title=self.CHANNEL_TITLE.strip() or "Rasmiy kanal",
                    url=url,
                )
            ]

        return []


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached Settings instance."""
    return Settings()
