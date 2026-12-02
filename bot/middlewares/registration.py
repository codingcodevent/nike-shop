"""Registration guard middleware."""

from __future__ import annotations

from collections.abc import Awaitable, Callable
from typing import Any

from aiogram import BaseMiddleware
from aiogram.types import CallbackQuery, Message, TelegramObject

from bot.db.models import User


class RegistrationMiddleware(BaseMiddleware):
    """Block access to protected handlers until the user completes registration."""

    async def __call__(
        self,
        handler: Callable[[TelegramObject, dict[str, Any]], Awaitable[Any]],
        event: TelegramObject,
        data: dict[str, Any],
    ) -> Any:
        db_user: User | None = data.get("db_user")
        if db_user is not None and db_user.is_registered:
            return await handler(event, data)

        if isinstance(event, Message):
            await event.answer(
                "⚠️ Botdan foydalanish uchun avval ro'yxatdan o'tishingiz kerak.\n\n"
                "Ro'yxatdan o'tishni boshlash uchun /start buyrug'ini bosing."
            )
        elif isinstance(event, CallbackQuery):
            await event.answer(
                "Avval /start buyrug'i orqali ro'yxatdan o'ting!",
                show_alert=True,
            )
        return None
