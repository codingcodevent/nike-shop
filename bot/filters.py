"""Custom aiogram filters."""

from __future__ import annotations

from aiogram.filters import BaseFilter
from aiogram.types import TelegramObject

from bot.db.models import User


class IsRegisteredFilter(BaseFilter):
    """Match updates based on whether db_user has completed registration."""

    def __init__(self, expected: bool = True) -> None:
        self.expected = expected

    async def __call__(
        self,
        event: TelegramObject,
        db_user: User | None = None,
    ) -> bool:
        return bool(db_user and db_user.is_registered) is self.expected
