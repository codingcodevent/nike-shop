"""Admin and Moderator Telegram bot commands (/admin and browser OTP login)."""

from __future__ import annotations

import html

from aiogram import F, Router
from aiogram.filters import Command
from aiogram.types import CallbackQuery, Message
from sqlalchemy.ext.asyncio import AsyncSession

from bot.config import Settings
from bot.db.models import User
from bot.db.repositories.auth_repo import AuthAuditRepository
from bot.keyboards.inline import admin_panel_keyboard


def _get_staff_role(user: User | None, settings: Settings, telegram_id: int) -> str | None:
    if telegram_id in settings.ADMIN_IDS or (user and user.role == "admin"):
        return "admin"
    if telegram_id in settings.MODERATOR_IDS or (user and user.role == "moderator"):
        return "moderator"
    return None


def create_admin_router() -> Router:
    """Create router handling Admin & Moderator /admin entrypoints."""
    router = Router(name="admin")

    @router.message(Command("admin"))
    async def cmd_admin(
        message: Message,
        db_user: User | None,
        settings: Settings,
    ) -> None:
        """Open Admin or Moderator panel directly inside Telegram."""
        if message.from_user is None:
            return
        role = _get_staff_role(db_user, settings, message.from_user.id)
        if role is None:
            await message.answer("⛔ Sizda Admin yoki Moderator huquqi mavjud emas.")
            return

        role_badge = "👑 <b>Admin Panel</b> (To'liq huquq)" if role == "admin" else "🛡 <b>Moderator Panel</b>"
        capabilities = (
            "• Dashboard va tovarlar statistikasi\n"
            "• Buyurtmalar, foydalanuvchilar va rollar\n"
            "• Mahsulot, skidka va promo kodlar\n"
            "• Do'kon sozlamalari"
            if role == "admin"
            else "• Mahsulot qo'shish, tahrirlash va o'chirish\n"
            "• Chegirma (skidka) belgilash\n"
            "• Promo kod yaratish va mijozlarga yuborish"
        )
        await message.answer(
            f"{role_badge}\n\n{capabilities}\n\n"
            "Panelni ochish uchun pastdagi tugmani bosing:",
            reply_markup=admin_panel_keyboard(settings.admin_webapp_url),
        )

    @router.callback_query(F.data == "admin_browser_otp")
    async def cb_admin_browser_otp(
        callback: CallbackQuery,
        db_user: User | None,
        session: AsyncSession,
        settings: Settings,
    ) -> None:
        """Issue a 5-minute 6-digit OTP code for desktop browser login."""
        role = _get_staff_role(db_user, settings, callback.from_user.id)
        if role is None:
            await callback.answer("⛔ Ruxsat yo'q", show_alert=True)
            return

        code = await AuthAuditRepository(session).create_login_otp(
            telegram_id=callback.from_user.id, ttl_seconds=300
        )
        await callback.answer("✅ Bir martalik kod yaratildi!")
        if isinstance(callback.message, Message):
            await callback.message.answer(
                "🔐 <b>Brauzerdan kirish uchun bir martalik kod</b>\n\n"
                f"• Kod: <code>{html.escape(code)}</code>\n"
                f"• Manzil: {html.escape(settings.admin_webapp_url)}\n"
                "• Amal qilish muddati: <b>5 daqiqa</b> (1 marta ishlatiladi)."
            )

    return router
