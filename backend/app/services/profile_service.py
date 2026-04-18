from __future__ import annotations

from typing import Any

from fastapi import HTTPException
from psycopg import Connection

from app.db import execute, fetch_one


def normalize_avatar_url(avatar_url: str | None) -> str | None:
    if avatar_url is not None and not avatar_url.strip():
        return None
    return avatar_url


def update_profile_avatar(connection: Connection[Any], user_id: int, avatar_url: str | None) -> dict[str, Any]:
    execute(
        connection,
        "UPDATE users SET avatar_url = %s WHERE id = %s",
        (avatar_url, user_id),
    )
    updated = fetch_one(connection, "SELECT id, username, email, avatar_url FROM users WHERE id = %s", (user_id,))
    if not updated:
        raise HTTPException(status_code=404, detail="User not found")
    return {
        "id": updated["id"],
        "username": updated["username"],
        "email": updated["email"],
        "avatarUrl": updated.get("avatar_url"),
    }
