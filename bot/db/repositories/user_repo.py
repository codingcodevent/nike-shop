"""Repository for User persistence operations."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from bot.db.models import User, utc_now


class UserRepository:
    """Data access layer for User ORM records."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def get_by_telegram_id(self, telegram_id: int) -> User | None:
        """Fetch a user by Telegram ID, or None if not found."""
        stmt = select(User).where(User.telegram_id == telegram_id)
        return await self._session.scalar(stmt)

    async def get_or_create(
        self,
        telegram_id: int,
        username: str | None = None,
        tg_first_name: str | None = None,
    ) -> User:
        """Fetch existing user or create a new stub record safely."""
        user = await self.get_by_telegram_id(telegram_id)
        if user is None:
            try:
                async with self._session.begin_nested():
                    user = User(
                        telegram_id=telegram_id,
                        username=username,
                        tg_first_name=tg_first_name,
                    )
                    self._session.add(user)
                    await self._session.flush()
                return user
            except IntegrityError:
                user = await self.get_by_telegram_id(telegram_id)
                if user is None:
                    raise

        if user.username != username or user.tg_first_name != tg_first_name:
            user.username = username
            user.tg_first_name = tg_first_name
            await self._session.flush()

        return user

    async def complete_registration(
        self,
        user: User,
        first_name: str,
        last_name: str,
        phone_number: str,
    ) -> User:
        """Save user's registration fields and mark registration complete."""
        user.first_name = first_name
        user.last_name = last_name
        user.phone_number = phone_number
        user.is_registered = True
        if user.registered_at is None:
            user.registered_at = utc_now()
        await self._session.flush()
        return user

    async def set_subscription_status(self, user: User, is_subscribed: bool) -> User:
        """Update cached channel subscription flag when changed."""
        if user.is_subscribed != is_subscribed:
            user.is_subscribed = is_subscribed
            await self._session.flush()
        return user

    async def set_role(self, user: User, role: str) -> User:
        """Update stored user role."""
        if user.role != role:
            user.role = role
            await self._session.flush()
        return user

    async def list_users(
        self,
        *,
        search: str | None = None,
        limit: int = 200,
    ) -> list[User]:
        """List users ordered by registration/creation timestamp descending."""
        stmt = select(User).order_by(User.created_at.desc()).limit(limit)
        if search:
            pattern = f"%{search.strip()}%"
            stmt = (
                select(User)
                .where(
                    User.first_name.ilike(pattern)
                    | User.last_name.ilike(pattern)
                    | User.username.ilike(pattern)
                    | User.tg_first_name.ilike(pattern)
                    | User.phone_number.ilike(pattern)
                )
                .order_by(User.created_at.desc())
                .limit(limit)
            )
        result = await self._session.scalars(stmt)
        return list(result.all())
