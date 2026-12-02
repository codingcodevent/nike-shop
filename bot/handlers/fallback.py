"""Fallback handler for unrecognized messages inside protected router."""

from __future__ import annotations

from aiogram import Router
from aiogram.types import Message

from bot.config import Settings
from bot.keyboards.inline import webapp_keyboard


def create_fallback_router() -> Router:
    """Create a fresh fallback router."""
    router = Router(name="fallback")

    @router.message()
    async def handle_unknown_message(message: Message, settings: Settings) -> None:
        """Prompt registered and subscribed users with the store Web App button."""
        await message.answer(
            "🛍 Online do'konimizni ochish uchun quyidagi tugmadan foydalaning "
            "yoki /shop, /profile buyruqlarini yuboring:",
            reply_markup=webapp_keyboard(settings.WEBAPP_URL, settings.STORE_NAME),
        )

    return router
