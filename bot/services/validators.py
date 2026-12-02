"""Input validation and normalization helpers."""

from __future__ import annotations

import re

_MIN_NAME_LEN = 2
_MAX_NAME_LEN = 64
_PHONE_STRIP_RE = re.compile(r"[\s\-\(\)]")
_PHONE_DIGITS_RE = re.compile(r"^\+?\d{9,15}$")


def validate_name(raw_text: str | None) -> str | None:
    """Validate and normalize a person's first or last name."""
    if not raw_text:
        return None
    cleaned = " ".join(raw_text.split())
    if not (_MIN_NAME_LEN <= len(cleaned) <= _MAX_NAME_LEN):
        return None
    if cleaned.startswith("/"):
        return None
    if not any(ch.isalpha() for ch in cleaned):
        return None
    return cleaned


def normalize_phone(raw_phone: str | None) -> str | None:
    """Normalize phone number into E.164-like '+<digits>' format or return None."""
    if not raw_phone:
        return None
    compact = _PHONE_STRIP_RE.sub("", raw_phone.strip())
    if not _PHONE_DIGITS_RE.fullmatch(compact):
        return None

    digits = compact.lstrip("+")
    if len(digits) == 9 and not compact.startswith("+"):
        return f"+998{digits}"
    return f"+{digits}"
