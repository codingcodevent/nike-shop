"""Repository for browser OTP login tokens and staff AuditLog records."""

from __future__ import annotations

import hashlib
import secrets
from datetime import timedelta
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from bot.db.models import AdminLoginToken, AuditLog, ensure_utc, utc_now


def _hash_code(code: str) -> str:
    return hashlib.sha256(code.strip().encode("utf-8")).hexdigest()


class AuthAuditRepository:
    """Manage one-time browser login codes and audit trail entries."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def create_login_otp(
        self, *, telegram_id: int, ttl_seconds: int = 300
    ) -> str:
        """Generate a 6-digit one-time login code valid for ttl_seconds."""
        code = f"{secrets.randbelow(900000) + 100000}"
        token = AdminLoginToken(
            telegram_id=telegram_id,
            code_hash=_hash_code(code),
            expires_at=utc_now() + timedelta(seconds=ttl_seconds),
        )
        self._session.add(token)
        await self._session.flush()
        return code

    async def consume_login_otp(self, code: str) -> int | None:
        """Verify and consume a 6-digit OTP, returning telegram_id or None."""
        code_hash = _hash_code(code)
        stmt = select(AdminLoginToken).where(AdminLoginToken.code_hash == code_hash)
        token = await self._session.scalar(stmt)
        if token is None or token.used_at is not None:
            return None
        exp = ensure_utc(token.expires_at)
        if exp is None or exp < utc_now():
            return None

        token.used_at = utc_now()
        await self._session.flush()
        return token.telegram_id

    async def add_audit(
        self,
        *,
        actor_telegram_id: int,
        actor_role: str,
        action: str,
        entity_type: str,
        entity_id: str | int | None = None,
        details: dict[str, Any] | None = None,
    ) -> AuditLog:
        """Record an auditable Admin/Moderator action."""
        entry = AuditLog(
            actor_telegram_id=actor_telegram_id,
            actor_role=actor_role,
            action=action,
            entity_type=entity_type,
            entity_id=str(entity_id) if entity_id is not None else None,
            details=details,
        )
        self._session.add(entry)
        await self._session.flush()
        return entry

    async def list_audit_logs(self, *, limit: int = 100) -> list[AuditLog]:
        """Return latest audit logs."""
        stmt = select(AuditLog).order_by(AuditLog.created_at.desc(), AuditLog.id.desc()).limit(limit)
        return list((await self._session.scalars(stmt)).all())
