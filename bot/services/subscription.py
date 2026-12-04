"""Mandatory channel subscription checks and shared prompt builders."""

from __future__ import annotations

import html
import logging
from collections.abc import Sequence

from aiogram import Bot
from aiogram.enums import ChatMemberStatus
from aiogram.exceptions import TelegramBadRequest, TelegramForbiddenError
from aiogram.types import ChatMember, InlineKeyboardMarkup, Message

from bot.config import ChannelConfig, Settings
from bot.db.models import User
from bot.db.repositories.user_repo import UserRepository
from bot.keyboards.inline import subscription_keyboard, webapp_keyboard

logger = logging.getLogger(__name__)

_SUBSCRIBED_STATUSES = frozenset(
    {
        ChatMemberStatus.MEMBER,
        ChatMemberStatus.ADMINISTRATOR,
        ChatMemberStatus.CREATOR,
    }
)


def _is_member(member: ChatMember) -> bool:
    """Return True when Telegram ChatMember object represents an active member."""
    if member.status in _SUBSCRIBED_STATUSES:
        return True
    if member.status == ChatMemberStatus.RESTRICTED:
        return bool(getattr(member, "is_member", False))
    return False


class SubscriptionService:
    """Checks required channel subscriptions and formats access prompts."""

    @staticmethod
    async def get_missing_channels(
        bot: Bot,
        user_id: int,
        channels: Sequence[ChannelConfig],
    ) -> list[ChannelConfig]:
        """Return channels the user is not currently subscribed to."""
        if not channels:
            return []

        missing: list[ChannelConfig] = []
        for channel in channels:
            try:
                member = await bot.get_chat_member(
                    chat_id=channel.chat_id,
                    user_id=user_id,
                )
            except (TelegramForbiddenError, TelegramBadRequest) as exc:
                logger.error(
                    "Failed to check subscription for user_id=%s in channel=%s: %s. "
                    "Ensure the bot is an administrator in the target channel.",
                    user_id,
                    channel.chat_id,
                    exc,
                )
                missing.append(channel)
                continue

            if not _is_member(member):
                missing.append(channel)

        return missing

    @staticmethod
    def build_subscription_prompt(
        channels: Sequence[ChannelConfig],
    ) -> tuple[str, InlineKeyboardMarkup]:
        """Return subscription prompt text and inline keyboard."""
        text = (
            "📢 <b>Majburiy obuna</b>\n\n"
            "Online magazinimizdan foydalanish uchun quyidagi kanal(lar)ga obuna bo'ling "
            "va <b>«✅ Obunani tekshirish»</b> tugmasini bosing:"
        )
        return text, subscription_keyboard(channels)

    @staticmethod
    def build_webapp_prompt(
        user: User,
        settings: Settings,
    ) -> tuple[str, InlineKeyboardMarkup]:
        """Return ready-to-shop message and WebAppInfo inline keyboard."""
        safe_name = html.escape(user.first_name or user.full_name)
        safe_store = html.escape(settings.STORE_NAME)
        is_staff = (
            user.telegram_id in settings.ADMIN_IDS
            or user.telegram_id in settings.MODERATOR_IDS
            or user.role in ("admin", "moderator")
        )
        admin_url = settings.admin_webapp_url if is_staff else None
        text = (
            f"🎉 Xush kelibsiz, <b>{safe_name}</b>!\n\n"
            f"Ro'yxatdan o'tish va obuna tasdiqlandi. "
            f"<b>{safe_store}</b> online do'koniga kirish uchun quyidagi tugmani bosing:"
        )
        return text, webapp_keyboard(
            settings.WEBAPP_URL,
            settings.STORE_NAME,
            admin_url=admin_url,
        )

    @classmethod
    async def deliver_post_registration_step(
        cls,
        message: Message,
        bot: Bot,
        user: User,
        user_repo: UserRepository,
        settings: Settings,
    ) -> None:
        """Check subscription right after registration and send next step."""
        missing = await cls.get_missing_channels(
            bot=bot,
            user_id=user.telegram_id,
            channels=settings.required_channels,
        )
        if missing:
            await user_repo.set_subscription_status(user, False)
            text, markup = cls.build_subscription_prompt(missing)
            await message.answer(text, reply_markup=markup)
            return

        await user_repo.set_subscription_status(user, True)
        text, markup = cls.build_webapp_prompt(user, settings)
        await message.answer(text, reply_markup=markup)
