"""Mandatory channel subscription verification callback handler."""

from __future__ import annotations

from aiogram import Bot, F, Router
from aiogram.exceptions import TelegramBadRequest
from aiogram.types import CallbackQuery, Message

from bot.config import Settings
from bot.db.models import User
from bot.db.repositories.user_repo import UserRepository
from bot.keyboards.inline import subscription_keyboard
from bot.middlewares.registration import RegistrationMiddleware
from bot.services.subscription import SubscriptionService


def create_subscription_router() -> Router:
    """Create a fresh subscription verification router."""
    router = Router(name="subscription")
    router.callback_query.middleware(RegistrationMiddleware())

    @router.callback_query(F.data == "check_subscription")
    async def cb_check_subscription(
        callback: CallbackQuery,
        bot: Bot,
        db_user: User,
        user_repo: UserRepository,
        settings: Settings,
    ) -> None:
        """Verify user's membership across all required channels."""
        missing = await SubscriptionService.get_missing_channels(
            bot=bot,
            user_id=db_user.telegram_id,
            channels=settings.required_channels,
        )
        if missing:
            await user_repo.set_subscription_status(db_user, False)
            await callback.answer(
                "❌ Siz hali barcha kanallarga obuna bo'lmadingiz!",
                show_alert=True,
            )
            if isinstance(callback.message, Message):
                try:
                    await callback.message.edit_reply_markup(
                        reply_markup=subscription_keyboard(missing)
                    )
                except TelegramBadRequest:
                    pass
            return

        await user_repo.set_subscription_status(db_user, True)
        await callback.answer("✅ Obuna tasdiqlandi!")

        text, markup = SubscriptionService.build_webapp_prompt(db_user, settings)
        if isinstance(callback.message, Message):
            try:
                await callback.message.edit_text(text, reply_markup=markup)
            except TelegramBadRequest:
                await callback.message.answer(text, reply_markup=markup)

    return router
