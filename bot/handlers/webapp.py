"""Protected Web App store and profile handlers."""

from __future__ import annotations

import html

from aiogram import F, Router
from aiogram.filters import Command, CommandStart
from aiogram.fsm.context import FSMContext
from aiogram.types import CallbackQuery, Message

from bot.config import Settings
from bot.db.models import User
from bot.keyboards.inline import profile_keyboard
from bot.keyboards.reply import remove_keyboard
from bot.services.subscription import SubscriptionService
from bot.states.registration import RegistrationStates


def _format_profile_text(user: User) -> str:
    """Format user profile details with HTML escaping."""
    sub_label = "✅ Tasdiqlangan" if user.is_subscribed else "❌ Tasdiqlanmagan"
    return (
        "👤 <b>Sizning profilingiz</b>\n\n"
        f"• <b>Ism:</b> {html.escape(user.first_name or '-')}\n"
        f"• <b>Familiya:</b> {html.escape(user.last_name or '-')}\n"
        f"• <b>Telefon:</b> {html.escape(user.phone_number or '-')}\n"
        f"• <b>Kanal obunasi:</b> {sub_label}"
    )


def create_webapp_router() -> Router:
    """Create a fresh Web App and profile router."""
    router = Router(name="webapp")

    @router.message(CommandStart())
    @router.message(Command("shop", "menu"))
    async def cmd_open_webapp(
        message: Message,
        db_user: User,
        settings: Settings,
    ) -> None:
        """Send inline WebAppInfo button to registered & subscribed users."""
        text, markup = SubscriptionService.build_webapp_prompt(db_user, settings)
        await message.answer(text, reply_markup=markup)

    @router.message(Command("profile"))
    async def cmd_profile(
        message: Message,
        db_user: User,
        settings: Settings,
    ) -> None:
        """Show registered user's profile information."""
        await message.answer(
            _format_profile_text(db_user),
            reply_markup=profile_keyboard(settings.WEBAPP_URL),
        )

    @router.callback_query(F.data == "open_profile")
    async def cb_open_profile(
        callback: CallbackQuery,
        db_user: User,
        settings: Settings,
    ) -> None:
        """Show user profile from inline button."""
        await callback.answer()
        if isinstance(callback.message, Message):
            await callback.message.answer(
                _format_profile_text(db_user),
                reply_markup=profile_keyboard(settings.WEBAPP_URL),
            )

    @router.callback_query(F.data == "reregister")
    async def cb_reregister(callback: CallbackQuery, state: FSMContext) -> None:
        """Allow an existing user to update their registration information."""
        await state.clear()
        await state.set_state(RegistrationStates.first_name)
        await callback.answer()
        if isinstance(callback.message, Message):
            await callback.message.answer(
                "🔄 <b>Ma'lumotlarni yangilash</b>\n\n"
                "1️⃣ Yangi <b>ismingizni</b> kiriting (bekor qilish uchun /cancel):",
                reply_markup=remove_keyboard(),
            )

    return router
