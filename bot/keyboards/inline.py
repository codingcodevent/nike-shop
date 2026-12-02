"""Inline keyboards for channel subscription, Web App launch, and profile."""

from __future__ import annotations

from collections.abc import Sequence

from aiogram.types import InlineKeyboardButton, InlineKeyboardMarkup, WebAppInfo

from bot.config import ChannelConfig


def subscription_keyboard(channels: Sequence[ChannelConfig]) -> InlineKeyboardMarkup:
    """Build inline keyboard with channel invite links and subscription check button."""
    rows: list[list[InlineKeyboardButton]] = [
        [InlineKeyboardButton(text=f"📢 {channel.title}", url=channel.url)]
        for channel in channels
    ]
    rows.append(
        [
            InlineKeyboardButton(
                text="✅ Obunani tekshirish",
                callback_data="check_subscription",
            )
        ]
    )
    return InlineKeyboardMarkup(inline_keyboard=rows)


def webapp_keyboard(
    webapp_url: str,
    store_name: str = "Online do'kon",
) -> InlineKeyboardMarkup:
    """Build inline keyboard with WebAppInfo button to open the online store."""
    return InlineKeyboardMarkup(
        inline_keyboard=[
            [
                InlineKeyboardButton(
                    text=f"🛍 {store_name} — Do'konni ochish",
                    web_app=WebAppInfo(url=webapp_url),
                )
            ],
            [
                InlineKeyboardButton(
                    text="👤 Profilim",
                    callback_data="open_profile",
                )
            ],
        ]
    )


def profile_keyboard(webapp_url: str) -> InlineKeyboardMarkup:
    """Build inline keyboard shown on user profile card."""
    return InlineKeyboardMarkup(
        inline_keyboard=[
            [
                InlineKeyboardButton(
                    text="🛍 Do'konni ochish",
                    web_app=WebAppInfo(url=webapp_url),
                )
            ],
            [
                InlineKeyboardButton(
                    text="🔄 Ma'lumotlarni yangilash",
                    callback_data="reregister",
                )
            ],
        ]
    )
