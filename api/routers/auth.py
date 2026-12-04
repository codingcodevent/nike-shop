"""Authentication routes for Telegram Mini App initData and browser OTP login."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from api.deps import StaffContext, get_current_staff, get_db, get_settings_dep
from api.schemas import AuthUserOut, OtpLoginRequest, TelegramAuthRequest
from api.security import (
    ROLE_PERMISSIONS,
    AuthError,
    create_session_token,
    resolve_effective_role,
    verify_telegram_init_data,
)
from bot.config import Settings
from bot.db.repositories.auth_repo import AuthAuditRepository
from bot.db.repositories.user_repo import UserRepository

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/telegram", response_model=AuthUserOut)
async def auth_via_telegram(
    body: TelegramAuthRequest,
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings_dep),
) -> AuthUserOut:
    """Authenticate a Telegram WebApp user via initData HMAC-SHA256 verification."""
    try:
        tg_user = verify_telegram_init_data(
            body.init_data,
            bot_token=settings.BOT_TOKEN.get_secret_value(),
            ttl_seconds=settings.INIT_DATA_TTL_SECONDS,
        )
    except AuthError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail=str(exc)
        ) from exc

    user_repo = UserRepository(db)
    db_user = await user_repo.get_or_create(
        telegram_id=tg_user.id,
        username=tg_user.username or None,
        tg_first_name=tg_user.first_name or None,
    )
    role = resolve_effective_role(
        telegram_id=tg_user.id,
        db_role=db_user.role,
        settings=settings,
    )
    token = create_session_token(
        telegram_id=tg_user.id,
        role=role,
        secret=settings.session_secret_bytes,
    )
    return AuthUserOut(
        telegram_id=tg_user.id,
        first_name=tg_user.first_name or db_user.first_name or "Foydalanuvchi",
        last_name=tg_user.last_name or db_user.last_name or "",
        username=tg_user.username or db_user.username or "",
        role=role,
        permissions=ROLE_PERMISSIONS.get(role, []),
        token=token,
    )


@router.post("/otp-login", response_model=AuthUserOut)
async def auth_via_otp(
    body: OtpLoginRequest,
    db: AsyncSession = Depends(get_db),
    settings: Settings = Depends(get_settings_dep),
) -> AuthUserOut:
    """Authenticate Admin or Moderator in desktop browser using one-time Telegram bot code."""
    auth_repo = AuthAuditRepository(db)
    telegram_id = await auth_repo.consume_login_otp(body.code)
    if telegram_id is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Kod noto'g'ri yoki muddati tugagan",
        )

    user_repo = UserRepository(db)
    db_user = await user_repo.get_by_telegram_id(telegram_id)
    role = resolve_effective_role(
        telegram_id=telegram_id,
        db_role=db_user.role if db_user else None,
        settings=settings,
    )
    if role not in ("admin", "moderator"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin yoki Moderator huquqi mavjud emas",
        )

    token = create_session_token(
        telegram_id=telegram_id,
        role=role,
        secret=settings.session_secret_bytes,
    )
    return AuthUserOut(
        telegram_id=telegram_id,
        first_name=(db_user.first_name or db_user.tg_first_name or role.title())
        if db_user
        else role.title(),
        last_name=(db_user.last_name or "") if db_user else "",
        username=(db_user.username or "") if db_user else "",
        role=role,
        permissions=ROLE_PERMISSIONS.get(role, []),
        token=token,
    )


@router.get("/me", response_model=AuthUserOut)
async def get_me(staff: StaffContext = Depends(get_current_staff)) -> AuthUserOut:
    """Return currently authenticated staff user profile and permissions."""
    return AuthUserOut(
        telegram_id=staff.telegram_id,
        first_name=staff.first_name,
        last_name=staff.last_name,
        username=staff.username,
        role=staff.role,
        permissions=staff.permissions,
    )
