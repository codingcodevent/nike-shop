"""Reply keyboards used during registration."""

from aiogram.types import KeyboardButton, ReplyKeyboardMarkup, ReplyKeyboardRemove


def phone_request_keyboard() -> ReplyKeyboardMarkup:
    """Build reply keyboard requesting user's Telegram contact."""
    return ReplyKeyboardMarkup(
        keyboard=[
            [
                KeyboardButton(
                    text="📱 Telefon raqamni ulashish",
                    request_contact=True,
                )
            ]
        ],
        resize_keyboard=True,
        one_time_keyboard=True,
        input_field_placeholder="+998901234567",
    )


def remove_keyboard() -> ReplyKeyboardRemove:
    """Remove any active reply keyboard."""
    return ReplyKeyboardRemove()
