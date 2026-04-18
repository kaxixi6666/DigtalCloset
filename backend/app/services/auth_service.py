from __future__ import annotations

from typing import Any
from uuid import uuid4

from fastapi import HTTPException
from psycopg import Connection

from app.db import execute, fetch_one


def resolve_user(connection: Connection[Any], email: str | None) -> dict[str, Any] | None:
    if email:
        user = fetch_one(connection, "SELECT id, username, email, avatar_url FROM users WHERE email = %s", (email,))
        if user:
            return user
    return fetch_one(connection, "SELECT id, username, email, avatar_url FROM users ORDER BY id LIMIT 1")


def require_user(connection: Connection[Any], email: str | None) -> dict[str, Any]:
    user = resolve_user(connection, email)
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user


def login_user(connection: Connection[Any], email: str, password: str) -> dict[str, Any]:
    user = fetch_one(
        connection,
        "SELECT id, username, email, avatar_url FROM users WHERE email = %s AND password = %s",
        (email, password),
    )
    if not user:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    return {
        "id": user["id"],
        "username": user["username"],
        "email": user["email"],
        "avatarUrl": user.get("avatar_url"),
        "token": uuid4().hex,
    }


def register_user(
    connection: Connection[Any],
    username: str | None,
    email: str,
    password: str,
) -> dict[str, Any]:
    resolved_username = username or email.split("@")[0]
    existing = fetch_one(connection, "SELECT id FROM users WHERE email = %s", (email,))
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    user = fetch_one(
        connection,
        """
        INSERT INTO users (username, email, password)
        VALUES (%s, %s, %s)
        RETURNING id, username, email, avatar_url
        """,
        (resolved_username, email, password),
    )
    execute(connection, "INSERT INTO settings (id, language) VALUES (%s, %s)", (user["id"], "en"))
    return {
        "id": user["id"],
        "username": user["username"],
        "email": user["email"],
        "avatarUrl": user.get("avatar_url"),
    }
