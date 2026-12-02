"""Bot and Dispatcher factory and polling entrypoint."""

from __future__ import annotations

import asyncio
import logging

from aiogram import Bot, Dispatcher
from aiogram.client.default import DefaultBotProperties
from aiogram.enums import ParseMode
from aiogram.fsm.storage.memory import MemoryStorage
from aiogram.types import BotCommand
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from bot.config import Settings, get_settings
from bot.db.engine import create_db_engine, create_session_factory, init_db
from bot.handlers import build_root_router
from bot.middlewares.db import DbSessionMiddleware
from bot.middlewares.throttling import ThrottlingMiddleware
from bot.middlewares.user_context import UserContextMiddleware

logger = logging.getLogger(__name__)


def create_bot(settings: Settings) -> Bot:
    """Create configured Telegram Bot instance."""
    return Bot(
        token=settings.BOT_TOKEN.get_secret_value(),
        default=DefaultBotProperties(parse_mode=ParseMode.HTML),
    )


def create_dispatcher(
    settings: Settings,
    session_factory: async_sessionmaker[AsyncSession],
) -> Dispatcher:
    """Build Dispatcher with outer middlewares and ordered routers."""
    dp = Dispatcher(storage=MemoryStorage())
    dp["settings"] = settings

    throttling_mw = ThrottlingMiddleware(rate_limit_seconds=settings.THROTTLE_RATE_SECONDS)
    db_mw = DbSessionMiddleware(session_factory=session_factory)
    user_ctx_mw = UserContextMiddleware()

    dp.update.outer_middleware(db_mw)
    dp.message.outer_middleware(throttling_mw)
    dp.callback_query.outer_middleware(throttling_mw)
    dp.message.outer_middleware(user_ctx_mw)
    dp.callback_query.outer_middleware(user_ctx_mw)

    dp.include_router(build_root_router())
    return dp


async def _set_commands(bot: Bot) -> None:
    """Register bot slash commands in Telegram UI."""
    commands = [
        BotCommand(command="start", description="Botni boshlash / Do'konni ochish"),
        BotCommand(command="shop", description="Online do'konni ochish"),
        BotCommand(command="profile", description="Shaxsiy ma'lumotlarim"),
        BotCommand(command="cancel", description="Ro'yxatdan o'tishni bekor qilish"),
    ]
    await bot.set_my_commands(commands)


async def run_bot() -> None:
    """Initialize DB, bot, dispatcher and start long-polling."""
    settings = get_settings()
    logging.basicConfig(
        level=getattr(logging, settings.LOG_LEVEL.upper(), logging.INFO),
        format="%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
    )

    engine = create_db_engine(settings.DATABASE_URL)
    await init_db(engine)
    session_factory = create_session_factory(engine)

    bot = create_bot(settings)
    dp = create_dispatcher(settings=settings, session_factory=session_factory)

    try:
        await _set_commands(bot)
        logger.info("Bot ishga tushmoqda...")
        await dp.start_polling(bot, allowed_updates=dp.resolve_used_update_types())
    finally:
        await bot.session.close()
        await engine.dispose()


def main() -> None:
    """Synchronous CLI entrypoint."""
    asyncio.run(run_bot())


if __name__ == "__main__":
    main()
