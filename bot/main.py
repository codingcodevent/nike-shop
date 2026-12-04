"""Bot and Dispatcher factory and polling entrypoint."""

from __future__ import annotations

import asyncio
import logging

from aiogram import Bot, Dispatcher
from aiogram.client.default import DefaultBotProperties
from aiogram.enums import ParseMode
from aiogram.exceptions import TelegramAPIError
from aiogram.fsm.storage.memory import MemoryStorage
from aiogram.types import BotCommand, BotCommandScopeChat
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from bot.config import Settings, get_settings
from bot.db.engine import create_db_engine, create_session_factory, init_db
from bot.db.seed import seed_initial_data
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


async def _set_commands(bot: Bot, settings: Settings | None = None) -> None:
    """Register bot slash commands in Telegram UI and staff-only /admin command."""
    commands = [
        BotCommand(command="start", description="Botni boshlash / Do'konni ochish"),
        BotCommand(command="shop", description="Online do'konni ochish"),
        BotCommand(command="profile", description="Shaxsiy ma'lumotlarim"),
        BotCommand(command="cancel", description="Ro'yxatdan o'tishni bekor qilish"),
    ]
    await bot.set_my_commands(commands)

    if settings is not None:
        staff_commands = [
            *commands,
            BotCommand(command="admin", description="Admin / Moderator panelini ochish"),
        ]
        for staff_id in dict.fromkeys([*settings.ADMIN_IDS, *settings.MODERATOR_IDS]):
            try:
                await bot.set_my_commands(
                    staff_commands,
                    scope=BotCommandScopeChat(chat_id=staff_id),
                )
            except TelegramAPIError as exc:
                logger.debug("Could not set /admin command scope for %s: %s", staff_id, exc)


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
    async with session_factory() as session:
        await seed_initial_data(session, settings)
        await session.commit()

    bot = create_bot(settings)
    dp = create_dispatcher(settings=settings, session_factory=session_factory)

    try:
        await _set_commands(bot, settings)
        logger.info("Bot ishga tushmoqda...")
        await dp.start_polling(bot, allowed_updates=dp.resolve_used_update_types())
    finally:
        await bot.session.close()
        await engine.dispose()


async def run_bot_and_api() -> None:
    """Run FastAPI (uvicorn) and Telegram bot long-polling in one async event loop."""
    import uvicorn

    from api.main import create_app

    settings = get_settings()
    logging.basicConfig(
        level=getattr(logging, settings.LOG_LEVEL.upper(), logging.INFO),
        format="%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
    )

    engine = create_db_engine(settings.DATABASE_URL)
    await init_db(engine)
    session_factory = create_session_factory(engine)
    async with session_factory() as session:
        await seed_initial_data(session, settings)
        await session.commit()

    bot = create_bot(settings)
    dp = create_dispatcher(settings=settings, session_factory=session_factory)
    fastapi_app = create_app(
        settings=settings,
        session_factory=session_factory,
        bot=bot,
    )

    class _ManagedUvicornServer(uvicorn.Server):
        def install_signal_handlers(self) -> None:  # pragma: no cover
            return None

    server = _ManagedUvicornServer(
        uvicorn.Config(
            fastapi_app,
            host=settings.API_HOST,
            port=settings.API_PORT,
            log_level=settings.LOG_LEVEL.lower(),
        )
    )

    await _set_commands(bot, settings)
    logger.info(
        "FastAPI http://%s:%s va Telegram bot ishga tushmoqda...",
        settings.API_HOST,
        settings.API_PORT,
    )

    api_task = asyncio.create_task(server.serve(), name="fastapi-server")
    bot_task = asyncio.create_task(
        dp.start_polling(
            bot,
            allowed_updates=dp.resolve_used_update_types(),
            handle_signals=False,
        ),
        name="telegram-bot-polling",
    )

    try:
        done, pending = await asyncio.wait(
            {api_task, bot_task},
            return_when=asyncio.FIRST_COMPLETED,
        )
        for task in pending:
            if task is api_task:
                server.should_exit = True
            else:
                task.cancel()
        await asyncio.gather(*pending, return_exceptions=True)
        for task in done:
            exc = task.exception()
            if exc is not None:
                raise exc
    finally:
        server.should_exit = True
        await bot.session.close()
        await engine.dispose()


def main() -> None:
    """Synchronous CLI entrypoint for bot-only mode."""
    asyncio.run(run_bot())


def main_with_api() -> None:
    """Synchronous CLI entrypoint for unified FastAPI + Telegram Bot mode."""
    try:
        asyncio.run(run_bot_and_api())
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
