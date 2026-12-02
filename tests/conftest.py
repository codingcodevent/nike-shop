"""Shared pytest fixtures for database and aiogram Dispatcher testing."""

from __future__ import annotations

from collections.abc import AsyncIterator
from datetime import datetime, timezone
from typing import Any

import pytest
from aiogram import Bot, Dispatcher
from aiogram.client.default import DefaultBotProperties
from aiogram.client.session.base import BaseSession
from aiogram.enums import ChatMemberStatus, ParseMode
from aiogram.methods import (
    AnswerCallbackQuery,
    EditMessageReplyMarkup,
    EditMessageText,
    GetChatMember,
    SendMessage,
    TelegramMethod,
)
from aiogram.types import (
    CallbackQuery,
    Chat,
    ChatMemberLeft,
    ChatMemberMember,
    Contact,
    Message,
    Update,
    User as TgUser,
)

from bot.config import Settings
from bot.db.engine import create_db_engine, create_session_factory, init_db
from bot.main import create_dispatcher


class MockTelegramSession(BaseSession):
    """In-memory Telegram Bot API session recording outgoing requests."""

    def __init__(self) -> None:
        super().__init__()
        self.requests: list[TelegramMethod[Any]] = []
        self.subscribed_users: set[tuple[int | str, int]] = set()
        self._msg_seq = 100

    async def close(self) -> None:
        return None

    async def stream_content(self, url: str, headers: dict[str, Any] | None = None, timeout: int = 30, chunk_size: int = 65536, raise_for_status: bool = True) -> AsyncIterator[bytes]:
        if False:
            yield b""

    async def make_request(
        self,
        bot: Bot,
        method: TelegramMethod[Any],
        timeout: int | None = None,
    ) -> Any:
        self.requests.append(method)

        if isinstance(method, GetChatMember):
            user_obj = TgUser(id=method.user_id, is_bot=False, first_name="Test")
            if (method.chat_id, method.user_id) in self.subscribed_users:
                return ChatMemberMember(user=user_obj, status=ChatMemberStatus.MEMBER)
            return ChatMemberLeft(user=user_obj, status=ChatMemberStatus.LEFT)

        if isinstance(method, SendMessage):
            self._msg_seq += 1
            return Message(
                message_id=self._msg_seq,
                date=datetime.now(timezone.utc),
                chat=Chat(id=int(method.chat_id), type="private"),
                text=method.text,
                reply_markup=method.reply_markup
                if isinstance(method.reply_markup, type(None))
                else None,
            )

        if isinstance(method, (EditMessageText, EditMessageReplyMarkup, AnswerCallbackQuery)):
            return True

        return True

    @property
    def sent_messages(self) -> list[SendMessage]:
        return [m for m in self.requests if isinstance(m, SendMessage)]

    @property
    def edited_texts(self) -> list[EditMessageText]:
        return [m for m in self.requests if isinstance(m, EditMessageText)]

    @property
    def callback_answers(self) -> list[AnswerCallbackQuery]:
        return [m for m in self.requests if isinstance(m, AnswerCallbackQuery)]


@pytest.fixture
def test_settings() -> Settings:
    """Return isolated Settings using in-memory SQLite and test channel."""
    return Settings(
        _env_file=None,
        BOT_TOKEN="123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11",
        WEBAPP_URL="https://store.example.com",
        STORE_NAME="ATLETE TREND",
        DATABASE_URL="sqlite+aiosqlite:///:memory:",
        CHANNEL_ID="@atlete_news",
        CHANNEL_TITLE="Atlete Trend Kanal",
        CHANNEL_URL="https://t.me/atlete_news",
        ALLOW_MANUAL_PHONE=True,
        THROTTLE_RATE_SECONDS=0.0,
    )


@pytest.fixture
async def db_session_factory():
    """Provide initialized in-memory SQLite async_sessionmaker."""
    engine = create_db_engine("sqlite+aiosqlite:///:memory:")
    await init_db(engine)
    factory = create_session_factory(engine)
    yield factory
    await engine.dispose()


@pytest.fixture
async def bot_and_dp(
    test_settings: Settings,
    db_session_factory,
) -> AsyncIterator[tuple[Bot, Dispatcher, MockTelegramSession]]:
    """Build real Bot + Dispatcher backed by MockTelegramSession and in-memory SQLite."""
    mock_session = MockTelegramSession()
    bot = Bot(
        token=test_settings.BOT_TOKEN.get_secret_value(),
        session=mock_session,
        default=DefaultBotProperties(parse_mode=ParseMode.HTML),
    )
    dp = create_dispatcher(settings=test_settings, session_factory=db_session_factory)
    yield bot, dp, mock_session
    await bot.session.close()


def make_text_update(
    *,
    update_id: int,
    user_id: int,
    text: str,
    username: str = "tester",
    first_name: str = "Tester",
) -> Update:
    """Create a private text Message Update."""
    return Update(
        update_id=update_id,
        message=Message(
            message_id=update_id,
            date=datetime.now(timezone.utc),
            chat=Chat(id=user_id, type="private"),
            from_user=TgUser(
                id=user_id,
                is_bot=False,
                first_name=first_name,
                username=username,
            ),
            text=text,
        ),
    )


def make_contact_update(
    *,
    update_id: int,
    user_id: int,
    phone_number: str,
    contact_user_id: int | None = None,
) -> Update:
    """Create a private Contact Message Update."""
    return Update(
        update_id=update_id,
        message=Message(
            message_id=update_id,
            date=datetime.now(timezone.utc),
            chat=Chat(id=user_id, type="private"),
            from_user=TgUser(
                id=user_id,
                is_bot=False,
                first_name="Tester",
                username="tester",
            ),
            contact=Contact(
                phone_number=phone_number,
                first_name="Tester",
                user_id=user_id if contact_user_id is None else contact_user_id,
            ),
        ),
    )


def make_callback_update(
    *,
    update_id: int,
    user_id: int,
    data: str,
    message_id: int = 500,
) -> Update:
    """Create a CallbackQuery Update."""
    return Update(
        update_id=update_id,
        callback_query=CallbackQuery(
            id=f"cb_{update_id}",
            from_user=TgUser(
                id=user_id,
                is_bot=False,
                first_name="Tester",
                username="tester",
            ),
            chat_instance="ci_1",
            data=data,
            message=Message(
                message_id=message_id,
                date=datetime.now(timezone.utc),
                chat=Chat(id=user_id, type="private"),
                text="Old prompt",
            ),
        ),
    )
