from __future__ import annotations

from typing import Any

from fastapi import HTTPException
from psycopg import Connection

from app.db import execute, fetch_one


def normalize_avatar_url(avatar_url: str | None) -> str | None:
    """Normalize blank avatar URLs to null while preserving non-empty URLs."""
    if avatar_url is not None and not avatar_url.strip():
        return None
    return avatar_url


def normalize_optional_text(value: str | None) -> str | None:
    """Trim optional profile text and store blank values as null."""
    if value is None:
        return None
    trimmed = value.strip()
    return trimmed or None


def serialize_profile_user(user: dict[str, Any]) -> dict[str, Any]:
    """Serialize a user row into the profile response shape."""
    return {
        "id": user["id"],
        "username": user["username"],
        "email": user["email"],
        "avatarUrl": user.get("avatar_url"),
        "gender": user.get("gender"),
        "birthday": user.get("birthday"),
        "address": user.get("address"),
    }


def update_profile_avatar(connection: Connection[Any], user_id: int, avatar_url: str | None) -> dict[str, Any]:
    """Update a user's avatar URL and return the serialized profile."""
    execute(
        connection,
        "UPDATE users SET avatar_url = %s WHERE id = %s",
        (avatar_url, user_id),
    )
    updated = fetch_one(connection, "SELECT id, username, email, avatar_url, gender, birthday, address FROM users WHERE id = %s", (user_id,))
    if not updated:
        raise HTTPException(status_code=404, detail="User not found")
    return serialize_profile_user(updated)


def update_profile_details(
    connection: Connection[Any],
    user_id: int,
    username: str | None,
    gender: str | None,
    birthday: str | None,
    address: str | None,
) -> dict[str, Any]:
    """Update editable profile fields and keep the current username when blank."""
    current = fetch_one(connection, "SELECT id, username, email, avatar_url, gender, birthday, address FROM users WHERE id = %s", (user_id,))
    if not current:
        raise HTTPException(status_code=404, detail="User not found")

    normalized_username = normalize_optional_text(username)
    execute(
        connection,
        """
        UPDATE users
        SET username = %s, gender = %s, birthday = %s, address = %s
        WHERE id = %s
        """,
        (
            normalized_username if normalized_username is not None else current["username"],
            normalize_optional_text(gender),
            normalize_optional_text(birthday),
            normalize_optional_text(address),
            user_id,
        ),
    )
    updated = fetch_one(connection, "SELECT id, username, email, avatar_url, gender, birthday, address FROM users WHERE id = %s", (user_id,))
    if not updated:
        raise HTTPException(status_code=404, detail="User not found")
    return serialize_profile_user(updated)
