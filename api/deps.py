"""FastAPI dependencies for DB sessions, Telegram auth, and RBAC guards."""

from __future__ import annotations

from collections.abc import AsyncIterator
from dataclasses import dataclass

from fastapi import Depends, Header, HTTPException, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from api.security import (
    ROLE_PERMISSIONS,
    AuthError,
    TelegramInitUser,
    resolve_effective_role,
    verify_session_token,
    verify_telegram_init_data,
)
from bot.config import Settings
from bot.db.models import User
from bot.db.repositories.user_repo import UserRepository
from bot.services.notifications import NotificationService


@dataclass(slots=True)
class StaffContext:
    """Authenticated Admin or Moderator identity attached to request."""

    telegram_id: int
    role: str
    permissions: list[str]
    user: User | None
    first_name: str
    last_name: str = ""
    username: str = ""


def get_settings_dep(request: Request) -> Settings:
    """Return Settings attached to FastAPI app state."""
    return request.app.state.settings


async def get_db(request: Request) -> AsyncIterator[AsyncSession]:
    """Yield an AsyncSession that commits on success and rolls back on error."""
    session_factory = request.app.state.session_factory
    async with session_factory() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise


def get_notification_service(request: Request) -> NotificationService:
    """Build NotificationService reusing shared Bot instance when present."""
    settings: Settings = request.app.state.settings
    bot = getattr(request.app.state, "bot", None)
    return NotificationService(settings=settings, bot=bot)


def get_optional_tg_user(
    x_telegram_init_data: str | None = Header(default=None),
    settings: Settings = Depends(get_settings_dep),
) -> TelegramInitUser | None:
    """Verify optional X-Telegram-Init-Data header when present."""
    if not x_telegram_init_data:
        return None
    try:
        return verify_telegram_init_data(
            x_telegram_init_data,
            bot_token=settings.BOT_TOKEN.get_secret_value(),
            ttl_seconds=settings.INIT_DATA_TTL_SECONDS,
        )
    except AuthError:
        return None


async def get_current_staff(
    authorization: str | None = Header(default=None),
    x_telegram_init_data: str | None = Header(default=None),
    x_dev_user_id: str | None = Header(default=None),
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings_dep),
) -> StaffContext:
    """Authenticate caller via Bearer token, Telegram initData, or optional dev header."""
    telegram_id: int | None = None
    tg_user: TelegramInitUser | None = None

    if authorization and authorization.lower().startswith("bearer "):
        token = authorization[7:].strip()
        try:
            payload = verify_session_token(token, secret=settings.session_secret_bytes)
            telegram_id = int(payload["sub"])
        except AuthError as exc:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail=str(exc),
            ) from exc
    elif x_telegram_init_data:
        try:
            tg_user = verify_telegram_init_data(
                x_telegram_init_data,
                bot_token=settings.BOT_TOKEN.get_secret_value(),
                ttl_seconds=settings.INIT_DATA_TTL_SECONDS,
            )
            telegram_id = tg_user.id
        except AuthError as exc:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail=str(exc),
            ) from exc
    elif settings.ALLOW_DEV_AUTH and x_dev_user_id and x_dev_user_id.isdigit():
        telegram_id = int(x_dev_user_id)

    if telegram_id is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Avtorizatsiya talab qilinadi",
        )

    user_repo = UserRepository(db)
    db_user = await user_repo.get_by_telegram_id(telegram_id)
    if db_user is None and tg_user is not None:
        db_user = await user_repo.get_or_create(
            telegram_id=tg_user.id,
            username=tg_user.username or None,
            tg_first_name=tg_user.first_name or None,
        )

    role = resolve_effective_role(
        telegram_id=telegram_id,
        db_role=db_user.role if db_user else None,
        settings=settings,
    )
    if role not in ("admin", "moderator"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin yoki Moderator huquqi talab qilinadi",
        )

    return StaffContext(
        telegram_id=telegram_id,
        role=role,
        permissions=ROLE_PERMISSIONS.get(role, []),
        user=db_user,
        first_name=(tg_user.first_name if tg_user else None)
        or (db_user.first_name if db_user else None)
        or (db_user.tg_first_name if db_user else None)
        or role.title(),
        last_name=(tg_user.last_name if tg_user else None)
        or (db_user.last_name if db_user else None)
        or "",
        username=(tg_user.username if tg_user else None)
        or (db_user.username if db_user else None)
        or "",
    )


async def require_admin(
    staff: StaffContext = Depends(get_current_staff),
) -> StaffContext:
    """Restrict route strictly to Admin role."""
    if staff.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Bu bo'lim faqat Admin uchun",
        )
    return staff
