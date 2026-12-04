"""Telegram Mini App initData verification, signed session tokens, and RBAC helpers."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import time
from dataclasses import dataclass
from typing import Any
from urllib.parse import parse_qsl

from bot.config import Settings

ROLE_PERMISSIONS: dict[str, list[str]] = {
    "admin": [
        "products:read",
        "products:write",
        "products:discount",
        "products:delete",
        "promos:read",
        "promos:write",
        "promos:send",
        "analytics:read",
        "orders:read",
        "orders:write",
        "users:read",
        "users:roles",
        "settings:write",
        "audit:read",
    ],
    "moderator": [
        "products:read",
        "products:write",
        "products:discount",
        "products:delete",
        "promos:read",
        "promos:write",
        "promos:send",
    ],
    "customer": [],
}


class AuthError(ValueError):
    """Raised when Telegram initData or bearer session token validation fails."""


@dataclass(slots=True)
class TelegramInitUser:
    """Verified Telegram user extracted from WebApp initData."""

    id: int
    first_name: str
    last_name: str = ""
    username: str = ""
    language_code: str = "uz"
    photo_url: str = ""


def verify_telegram_init_data(
    init_data: str,
    *,
    bot_token: str,
    ttl_seconds: int = 86400,
) -> TelegramInitUser:
    """Validate Telegram Mini App initData HMAC-SHA256 signature and freshness."""
    if not init_data or not init_data.strip():
        raise AuthError("initData bo'sh")

    pairs = parse_qsl(init_data.strip(), keep_blank_values=True)
    data = dict(pairs)
    received_hash = data.pop("hash", None)
    if not received_hash:
        raise AuthError("initData hash topilmadi")

    auth_date_raw = data.get("auth_date")
    if not auth_date_raw or not auth_date_raw.isdigit():
        raise AuthError("initData auth_date noto'g'ri")

    now = int(time.time())
    auth_date = int(auth_date_raw)
    if auth_date > now + 300:
        raise AuthError("initData vaqti kelajakda")
    if ttl_seconds > 0 and (now - auth_date) > ttl_seconds:
        raise AuthError("Telegram sessiyasi eskirgan, qayta oching")

    check_string = "\n".join(f"{k}={v}" for k, v in sorted(data.items()))
    secret_key = hmac.new(
        b"WebAppData", bot_token.encode("utf-8"), hashlib.sha256
    ).digest()
    expected_hash = hmac.new(
        secret_key, check_string.encode("utf-8"), hashlib.sha256
    ).hexdigest()

    if not hmac.compare_digest(expected_hash, received_hash):
        raise AuthError("Telegram imzosi tasdiqlanmadi")

    raw_user = data.get("user")
    if not raw_user:
        raise AuthError("initData ichida foydalanuvchi topilmadi")
    try:
        user_dict = json.loads(raw_user)
    except json.JSONDecodeError as exc:
        raise AuthError("initData user JSON noto'g'ri") from exc

    user_id = int(user_dict.get("id") or 0)
    if user_id <= 0:
        raise AuthError("Telegram user ID noto'g'ri")

    return TelegramInitUser(
        id=user_id,
        first_name=str(user_dict.get("first_name") or ""),
        last_name=str(user_dict.get("last_name") or ""),
        username=str(user_dict.get("username") or ""),
        language_code=str(user_dict.get("language_code") or "uz"),
        photo_url=str(user_dict.get("photo_url") or ""),
    )


def _b64url_encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64url_decode(val: str) -> bytes:
    padding = "=" * (-len(val) % 4)
    return base64.urlsafe_b64decode(f"{val}{padding}".encode("ascii"))


def create_session_token(
    *,
    telegram_id: int,
    role: str,
    secret: bytes,
    ttl_seconds: int = 86400 * 7,
) -> str:
    """Create a signed HMAC bearer token for authenticated browser/Mini App calls."""
    payload = {
        "sub": telegram_id,
        "role": role,
        "exp": int(time.time()) + ttl_seconds,
    }
    encoded = _b64url_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    sig = _b64url_encode(hmac.new(secret, encoded.encode("ascii"), hashlib.sha256).digest())
    return f"{encoded}.{sig}"


def verify_session_token(token: str, *, secret: bytes) -> dict[str, Any]:
    """Validate signed bearer session token and return payload."""
    parts = token.strip().split(".")
    if len(parts) != 2:
        raise AuthError("Sessiya tokeni noto'g'ri")

    encoded, sig = parts
    expected_sig = _b64url_encode(
        hmac.new(secret, encoded.encode("ascii"), hashlib.sha256).digest()
    )
    if not hmac.compare_digest(expected_sig, sig):
        raise AuthError("Sessiya tokeni imzosi xato")

    try:
        payload = json.loads(_b64url_decode(encoded).decode("utf-8"))
    except Exception as exc:
        raise AuthError("Sessiya tokeni o'qilmadi") from exc

    if int(payload.get("exp") or 0) < int(time.time()):
        raise AuthError("Sessiya muddati tugagan")
    return payload


def resolve_effective_role(
    *,
    telegram_id: int,
    db_role: str | None,
    settings: Settings,
) -> str:
    """Resolve effective role honoring immutable ADMIN_IDS and MODERATOR_IDS."""
    if telegram_id in settings.ADMIN_IDS:
        return "admin"
    if db_role == "admin":
        return "admin"
    if telegram_id in settings.MODERATOR_IDS:
        return "moderator"
    if db_role == "moderator":
        return "moderator"
    return "customer"
