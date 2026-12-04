"""Telegram Bot API notifications for new orders, status updates, and promo gifts."""

from __future__ import annotations

import html
import logging
from collections.abc import Sequence

from aiogram import Bot
from aiogram.client.default import DefaultBotProperties
from aiogram.enums import ParseMode
from aiogram.exceptions import TelegramAPIError
from aiogram.types import InlineKeyboardButton, InlineKeyboardMarkup, WebAppInfo

from bot.config import Settings
from bot.db.models import Order, PromoCode

logger = logging.getLogger(__name__)

STATUS_LABELS_UZ = {
    "new": "🆕 Yangi qabul qilindi",
    "confirmed": "✅ Tasdiqlandi",
    "delivering": "🚚 Yetkazib berilmoqda",
    "completed": "🎉 Yakunlandi",
    "cancelled": "❌ Bekor qilindi",
}


class NotificationService:
    """Delivers Telegram messages via shared or ephemeral Bot instance."""

    def __init__(self, settings: Settings, bot: Bot | None = None) -> None:
        self._settings = settings
        self._bot = bot

    async def _with_bot(self, fn) -> None:
        if self._bot is not None:
            await fn(self._bot)
            return
        ephemeral = Bot(
            token=self._settings.BOT_TOKEN.get_secret_value(),
            default=DefaultBotProperties(parse_mode=ParseMode.HTML),
        )
        try:
            await fn(ephemeral)
        finally:
            await ephemeral.session.close()

    async def notify_new_order(self, order: Order, admin_ids: Sequence[int]) -> None:
        """Notify all configured admins about a newly submitted WebApp order."""
        if not admin_ids:
            return

        item_lines = "\n".join(
            f"  • {html.escape(item.product_name)} ({html.escape(item.color_name)}, "
            f"o'lcham {item.size}) × {item.qty} = {item.line_total} {html.escape(order.currency)}"
            for item in order.items
        )
        promo_line = (
            f"\n🎟 <b>Promo kod:</b> {html.escape(order.promo_code_text)} (-{order.discount_amount})"
            if order.promo_code_text
            else ""
        )
        delivery_label = (
            "Kuryer orqali" if order.delivery_method == "courier" else "Do'kondan olib ketish"
        )
        note_line = f"\n📝 <b>Izoh:</b> {html.escape(order.note)}" if order.note else ""

        text = (
            f"🛒 <b>Yangi buyurtma: {html.escape(order.order_number)}</b>\n\n"
            f"👤 <b>Mijoz:</b> {html.escape(order.customer_name)}\n"
            f"📞 <b>Telefon:</b> {html.escape(order.customer_phone)}\n"
            f"📍 <b>Manzil:</b> {html.escape(order.customer_address)}\n"
            f"🚚 <b>Yetkazish:</b> {delivery_label}"
            f"{promo_line}{note_line}\n\n"
            f"<b>Mahsulotlar:</b>\n{item_lines}\n\n"
            f"💰 <b>Jami to'lov:</b> {order.total_amount} {html.escape(order.currency)}"
        )
        markup = InlineKeyboardMarkup(
            inline_keyboard=[
                [
                    InlineKeyboardButton(
                        text="📊 Admin Panelda ochish",
                        web_app=WebAppInfo(url=self._settings.admin_webapp_url),
                    )
                ]
            ]
        )

        async def _send(bot: Bot) -> None:
            for admin_id in dict.fromkeys(admin_ids):
                try:
                    await bot.send_message(chat_id=admin_id, text=text, reply_markup=markup)
                except TelegramAPIError as exc:
                    logger.warning("Failed to notify admin %s about order %s: %s", admin_id, order.order_number, exc)

            if order.user_telegram_id > 0:
                customer_text = (
                    f"✅ <b>Buyurtmangiz qabul qilindi!</b>\n"
                    f"📦 Raqam: <code>{html.escape(order.order_number)}</code>\n"
                    f"💰 Summa: <b>{order.total_amount} {html.escape(order.currency)}</b>\n\n"
                    "Operatorimiz tez orada siz bilan bog'lanadi."
                )
                try:
                    await bot.send_message(chat_id=order.user_telegram_id, text=customer_text)
                except TelegramAPIError as exc:
                    logger.debug("Could not send confirmation to user %s: %s", order.user_telegram_id, exc)

        await self._with_bot(_send)

    async def notify_order_status(self, order: Order) -> None:
        """Notify customer when Admin changes their order status."""
        if order.user_telegram_id <= 0:
            return
        status_label = STATUS_LABELS_UZ.get(order.status, order.status)
        text = (
            f"📦 <b>Buyurtma holati yangilandi</b>\n\n"
            f"• Buyurtma: <code>{html.escape(order.order_number)}</code>\n"
            f"• Holat: <b>{status_label}</b>\n"
            f"• Summa: {order.total_amount} {html.escape(order.currency)}"
        )

        async def _send(bot: Bot) -> None:
            try:
                await bot.send_message(chat_id=order.user_telegram_id, text=text)
            except TelegramAPIError as exc:
                logger.warning("Failed to notify user %s about status: %s", order.user_telegram_id, exc)

        await self._with_bot(_send)

    async def send_promo_to_user(
        self,
        *,
        telegram_id: int,
        promo: PromoCode,
        currency_symbol: str = "€",
        custom_message: str | None = None,
    ) -> tuple[bool, str | None]:
        """Deliver a promotional code directly to a Telegram user with a shop WebApp button."""
        discount_text = (
            f"{promo.discount_value:g}%"
            if promo.discount_type == "percent"
            else f"{promo.discount_value} {currency_symbol}"
        )
        extra = f"\n\n💬 {html.escape(custom_message.strip())}" if custom_message else ""
        min_line = (
            f"\n• Minimal buyurtma: {promo.min_order_amount} {html.escape(currency_symbol)}"
            if promo.min_order_amount > 0
            else ""
        )
        text = (
            f"🎁 <b>{html.escape(self._settings.STORE_NAME)} dan siz uchun maxsus promo kod!</b>\n\n"
            f"🎟 Kod: <code>{html.escape(promo.code)}</code>\n"
            f"🔥 Chegirma: <b>{discount_text}</b>"
            f"{min_line}{extra}\n\n"
            "Savatda ushbu kodni kiriting va chegirma oling!"
        )
        markup = InlineKeyboardMarkup(
            inline_keyboard=[
                [
                    InlineKeyboardButton(
                        text="🛍 Do'kondan foydalanish",
                        web_app=WebAppInfo(url=self._settings.WEBAPP_URL),
                    )
                ]
            ]
        )

        error_msg: str | None = None
        ok = False

        async def _send(bot: Bot) -> None:
            nonlocal ok, error_msg
            try:
                await bot.send_message(chat_id=telegram_id, text=text, reply_markup=markup)
                ok = True
            except TelegramAPIError as exc:
                error_msg = str(exc)
                logger.warning("Failed to deliver promo %s to user %s: %s", promo.code, telegram_id, exc)

        await self._with_bot(_send)
        return ok, error_msg
