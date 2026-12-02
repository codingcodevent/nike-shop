"""Integration tests covering registration FSM, middlewares, subscription, and WebApp button."""

from __future__ import annotations

from aiogram.types import InlineKeyboardMarkup, ReplyKeyboardMarkup, ReplyKeyboardRemove

from bot.db.repositories.user_repo import UserRepository
from tests.conftest import (
    make_callback_update,
    make_contact_update,
    make_text_update,
)


def _has_webapp_button(markup: object, expected_url: str) -> bool:
    if not isinstance(markup, InlineKeyboardMarkup):
        return False
    for row in markup.inline_keyboard:
        for btn in row:
            if btn.web_app is not None and btn.web_app.url == expected_url:
                return True
    return False


def _has_check_sub_button(markup: object) -> bool:
    if not isinstance(markup, InlineKeyboardMarkup):
        return False
    for row in markup.inline_keyboard:
        for btn in row:
            if btn.callback_data == "check_subscription":
                return True
    return False


async def test_full_registration_subscription_and_webapp_flow(
    bot_and_dp,
    db_session_factory,
    test_settings,
) -> None:
    """Test complete user journey and middleware enforcement."""
    bot, dp, mock_session = bot_and_dp
    user_id = 777001

    # 1. Unregistered user trying /shop is blocked by RegistrationMiddleware
    await dp.feed_update(bot, make_text_update(update_id=1, user_id=user_id, text="/shop"))
    assert "avval ro'yxatdan o'tishingiz kerak" in mock_session.sent_messages[-1].text

    # 2. /start begins registration (step 1: first_name)
    await dp.feed_update(bot, make_text_update(update_id=2, user_id=user_id, text="/start"))
    assert "Ismingizni" in mock_session.sent_messages[-1].text

    # Invalid short name stays on step 1
    await dp.feed_update(bot, make_text_update(update_id=3, user_id=user_id, text="A"))
    assert "to'g'ri <b>ism</b>" in mock_session.sent_messages[-1].text

    # Valid first_name moves to step 2 (last_name)
    await dp.feed_update(bot, make_text_update(update_id=4, user_id=user_id, text="Azizbek"))
    assert "Familiyangizni" in mock_session.sent_messages[-1].text

    # Valid last_name moves to step 3 (phone_number with request_contact keyboard)
    await dp.feed_update(bot, make_text_update(update_id=5, user_id=user_id, text="Karimov"))
    phone_prompt = mock_session.sent_messages[-1]
    assert "Telefon raqamingizni" in phone_prompt.text
    assert isinstance(phone_prompt.reply_markup, ReplyKeyboardMarkup)
    assert phone_prompt.reply_markup.keyboard[0][0].request_contact is True

    # Foreign contact must be rejected
    await dp.feed_update(
        bot,
        make_contact_update(
            update_id=6,
            user_id=user_id,
            phone_number="+998909999999",
            contact_user_id=999999,
        ),
    )
    assert "faqat o'zingizga tegishli" in mock_session.sent_messages[-1].text

    # Own contact completes registration and checks channel subscription
    await dp.feed_update(
        bot,
        make_contact_update(update_id=7, user_id=user_id, phone_number="998901234567"),
    )
    confirm_msg, sub_msg = mock_session.sent_messages[-2], mock_session.sent_messages[-1]
    assert "muvaffaqiyatli saqlandi" in confirm_msg.text
    assert isinstance(confirm_msg.reply_markup, ReplyKeyboardRemove)
    assert _has_check_sub_button(sub_msg.reply_markup)
    assert not _has_webapp_button(sub_msg.reply_markup, test_settings.WEBAPP_URL)

    # Confirm DB persisted registration fields
    async with db_session_factory() as session:
        user = await UserRepository(session).get_by_telegram_id(user_id)
        assert user is not None
        assert user.is_registered is True
        assert user.first_name == "Azizbek"
        assert user.last_name == "Karimov"
        assert user.phone_number == "+998901234567"
        assert user.is_subscribed is False

    # 3. Clicking check_subscription while unsubscribed shows alert
    await dp.feed_update(
        bot,
        make_callback_update(update_id=8, user_id=user_id, data="check_subscription"),
    )
    assert mock_session.callback_answers[-1].show_alert is True

    # 4. User joins channel, clicks check_subscription -> receives WebAppInfo inline button
    mock_session.subscribed_users.add(("@atlete_news", user_id))
    await dp.feed_update(
        bot,
        make_callback_update(update_id=9, user_id=user_id, data="check_subscription"),
    )
    assert "tasdiqlandi" in (mock_session.callback_answers[-1].text or "")
    edited = mock_session.edited_texts[-1]
    assert _has_webapp_button(edited.reply_markup, test_settings.WEBAPP_URL)

    # 5. Registered & subscribed user can now use /shop and /profile
    await dp.feed_update(bot, make_text_update(update_id=10, user_id=user_id, text="/shop"))
    assert _has_webapp_button(
        mock_session.sent_messages[-1].reply_markup, test_settings.WEBAPP_URL
    )

    await dp.feed_update(bot, make_text_update(update_id=11, user_id=user_id, text="/profile"))
    profile_msg = mock_session.sent_messages[-1]
    assert "Azizbek" in profile_msg.text
    assert "+998901234567" in profile_msg.text

    # 6. If user later leaves the channel, SubscriptionMiddleware blocks /shop
    mock_session.subscribed_users.discard(("@atlete_news", user_id))
    await dp.feed_update(bot, make_text_update(update_id=12, user_id=user_id, text="/shop"))
    blocked_msg = mock_session.sent_messages[-1]
    assert _has_check_sub_button(blocked_msg.reply_markup)
    assert not _has_webapp_button(blocked_msg.reply_markup, test_settings.WEBAPP_URL)


async def test_manual_phone_and_immediate_webapp_when_subscribed(
    bot_and_dp,
    test_settings,
) -> None:
    """Verify manual phone entry and immediate WebApp button if already subscribed."""
    bot, dp, mock_session = bot_and_dp
    user_id = 888002
    mock_session.subscribed_users.add(("@atlete_news", user_id))

    await dp.feed_update(bot, make_text_update(update_id=20, user_id=user_id, text="/start"))
    await dp.feed_update(bot, make_text_update(update_id=21, user_id=user_id, text="Dilshod"))
    await dp.feed_update(bot, make_text_update(update_id=22, user_id=user_id, text="Toshmatov"))
    await dp.feed_update(bot, make_text_update(update_id=23, user_id=user_id, text="901112233"))

    last_msg = mock_session.sent_messages[-1]
    assert _has_webapp_button(last_msg.reply_markup, test_settings.WEBAPP_URL)


async def test_cancel_registration(bot_and_dp) -> None:
    """Verify /cancel clears FSM state mid-registration."""
    bot, dp, mock_session = bot_and_dp
    user_id = 999003

    await dp.feed_update(bot, make_text_update(update_id=30, user_id=user_id, text="/start"))
    await dp.feed_update(bot, make_text_update(update_id=31, user_id=user_id, text="/cancel"))
    cancel_msg = mock_session.sent_messages[-1]
    assert "bekor qilindi" in cancel_msg.text
    assert isinstance(cancel_msg.reply_markup, ReplyKeyboardRemove)

    # Subsequent text goes to fallback -> blocked by RegistrationMiddleware
    await dp.feed_update(bot, make_text_update(update_id=32, user_id=user_id, text="Salom"))
    assert "avval ro'yxatdan o'tishingiz kerak" in mock_session.sent_messages[-1].text


async def test_reregister_updates_existing_user(
    bot_and_dp,
    db_session_factory,
    test_settings,
) -> None:
    """Verify registered & subscribed user can update info via reregister callback."""
    bot, dp, mock_session = bot_and_dp
    user_id = 777099
    mock_session.subscribed_users.add(("@atlete_news", user_id))

    # Initial registration
    await dp.feed_update(bot, make_text_update(update_id=40, user_id=user_id, text="/start"))
    await dp.feed_update(bot, make_text_update(update_id=41, user_id=user_id, text="Old"))
    await dp.feed_update(bot, make_text_update(update_id=42, user_id=user_id, text="Name"))
    await dp.feed_update(bot, make_text_update(update_id=43, user_id=user_id, text="901112233"))

    # Trigger reregister from profile
    await dp.feed_update(
        bot,
        make_callback_update(update_id=44, user_id=user_id, data="reregister"),
    )
    assert "Yangi <b>ismingizni</b> kiriting" in mock_session.sent_messages[-1].text

    await dp.feed_update(bot, make_text_update(update_id=45, user_id=user_id, text="Jasur"))
    await dp.feed_update(bot, make_text_update(update_id=46, user_id=user_id, text="Alimov"))
    await dp.feed_update(
        bot,
        make_contact_update(update_id=47, user_id=user_id, phone_number="+998935554433"),
    )

    assert _has_webapp_button(
        mock_session.sent_messages[-1].reply_markup, test_settings.WEBAPP_URL
    )
    async with db_session_factory() as session:
        user = await UserRepository(session).get_by_telegram_id(user_id)
        assert user is not None
        assert user.first_name == "Jasur"
        assert user.last_name == "Alimov"
        assert user.phone_number == "+998935554433"

