"""Application configuration loaded from environment variables."""

from __future__ import annotations

import json
from functools import lru_cache

from pydantic import BaseModel, SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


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

    model_config = SettingsConfigDict(
        env_file=(".env", "bot/.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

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
