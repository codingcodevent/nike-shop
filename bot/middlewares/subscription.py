"""Mandatory channel subscription guard middleware."""

from __future__ import annotations

from collections.abc import Awaitable, Callable
from typing import Any

from aiogram import BaseMiddleware, Bot
from aiogram.types import CallbackQuery, Message, TelegramObject

from bot.config import Settings
from bot.db.models import User
from bot.db.repositories.user_repo import UserRepository
from bot.services.subscription import SubscriptionService


class SubscriptionMiddleware(BaseMiddleware):
    """Ensure registered users remain subscribed to all required channels."""

    async def __call__(
        self,
        handler: Callable[[TelegramObject, dict[str, Any]], Awaitable[Any]],
        event: TelegramObject,
        data: dict[str, Any],
    ) -> Any:
        settings: Settings = data["settings"]
        channels = settings.required_channels
        if not channels:
            return await handler(event, data)

        db_user: User = data["db_user"]
        user_repo: UserRepository = data["user_repo"]
        bot: Bot = data["bot"]

        missing = await SubscriptionService.get_missing_channels(
            bot=bot,
            user_id=db_user.telegram_id,
            channels=channels,
        )
        if not missing:
            await user_repo.set_subscription_status(db_user, True)
            return await handler(event, data)

        await user_repo.set_subscription_status(db_user, False)
        text, markup = SubscriptionService.build_subscription_prompt(missing)

        if isinstance(event, Message):
            await event.answer(text, reply_markup=markup)
        elif isinstance(event, CallbackQuery):
            await event.answer(
                "Avval majburiy kanallarga obuna bo'ling!",
                show_alert=True,
            )
            if isinstance(event.message, Message):
                await event.message.answer(text, reply_markup=markup)
        return None
