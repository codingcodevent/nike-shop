"""Simple in-memory anti-spam throttling middleware."""

from __future__ import annotations

import time
from collections.abc import Awaitable, Callable
from typing import Any

from aiogram import BaseMiddleware
from aiogram.types import CallbackQuery, TelegramObject


class ThrottlingMiddleware(BaseMiddleware):
    """Limit rapid consecutive updates from the same Telegram user."""

    def __init__(self, rate_limit_seconds: float = 0.5) -> None:
        self._rate_limit = rate_limit_seconds
        self._last_seen: dict[int, float] = {}

    async def __call__(
        self,
        handler: Callable[[TelegramObject, dict[str, Any]], Awaitable[Any]],
        event: TelegramObject,
        data: dict[str, Any],
    ) -> Any:
        if self._rate_limit <= 0:
            return await handler(event, data)

        from_user = getattr(event, "from_user", None)
        if from_user is None or getattr(from_user, "is_bot", False):
            return await handler(event, data)

        now = time.monotonic()
        last = self._last_seen.get(from_user.id)
        if last is not None and (now - last) < self._rate_limit:
            if isinstance(event, CallbackQuery):
                await event.answer("⏳ Biroz kuting...", show_alert=False)
            return None

        if len(self._last_seen) > 10_000:
            cutoff = now - self._rate_limit * 2
            self._last_seen = {
                uid: ts for uid, ts in self._last_seen.items() if ts >= cutoff
            }

        self._last_seen[from_user.id] = now
        return await handler(event, data)
