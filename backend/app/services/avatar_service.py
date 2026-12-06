"""Keep persisted avatar bytes out of account and bootstrap JSON responses."""
from __future__ import annotations

from hashlib import md5
from typing import Any

# Compute the reference in PostgreSQL so normal requests never transfer the blob.
AVATAR_COLUMN = """CASE WHEN left(avatar_url, 11) = 'data:image/'
    THEN '/api/profile/' || id || '/avatar/' || md5(avatar_url)
    ELSE avatar_url END AS avatar_url"""
USER_COLUMNS = f"id, username, email, {AVATAR_COLUMN}, gender, birthday, address"


def avatar_reference(user: dict[str, Any]) -> str | None:
    """Also handle raw rows returned by INSERT or older callers."""
    avatar = user.get("avatar_url")
    if avatar and avatar.startswith("data:image/"):
        version = md5(avatar.encode()).hexdigest()
        return f'/api/profile/{user["id"]}/avatar/{version}'
    return avatar
