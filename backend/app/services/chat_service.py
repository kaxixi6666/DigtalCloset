from __future__ import annotations

from datetime import datetime
from typing import Any

from psycopg import Connection

from app.db import fetch_one


def create_message(connection: Connection[Any], user_id: int, text: str, sender: str) -> dict[str, Any]:
    """Insert a chat message for a user and return the serialized row."""
    row = fetch_one(
        connection,
        """
        INSERT INTO chat_messages (user_id, text, sender, created_at)
        VALUES (%s, %s, %s, %s)
        RETURNING id, text, sender, created_at
        """,
        (user_id, text, sender, datetime.utcnow()),
    )
    return {
        "id": str(row["id"]),
        "text": row["text"],
        "sender": row["sender"],
        "createdAt": row["created_at"],
    }
