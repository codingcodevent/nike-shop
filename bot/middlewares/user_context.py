"""User context injection middleware."""

from __future__ import annotations

from collections.abc import Awaitable, Callable
from typing import Any

from aiogram import BaseMiddleware
from aiogram.types import TelegramObject
from sqlalchemy.ext.asyncio import AsyncSession

from bot.db.repositories.user_repo import UserRepository


class UserContextMiddleware(BaseMiddleware):
    """Load or create the SQLite User record and inject db_user & user_repo."""

    async def __call__(
        self,
        handler: Callable[[TelegramObject, dict[str, Any]], Awaitable[Any]],
        event: TelegramObject,
        data: dict[str, Any],
    ) -> Any:
        from_user = getattr(event, "from_user", None)
        if from_user is None or getattr(from_user, "is_bot", False):
            return await handler(event, data)

        session: AsyncSession = data["session"]
        user_repo = UserRepository(session)
        db_user = await user_repo.get_or_create(
            telegram_id=from_user.id,
            username=from_user.username,
            tg_first_name=from_user.first_name,
        )
        data["user_repo"] = user_repo
        data["db_user"] = db_user
        return await handler(event, data)
