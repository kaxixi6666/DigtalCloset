from __future__ import annotations

from typing import Any

from fastapi import HTTPException
from psycopg import Connection

from app.db import execute


SUPPORTED_LANGUAGES = {"en", "zh", "ja"}  # "th" disabled


def update_language(connection: Connection[Any], user_id: int, language: str) -> dict[str, str]:
    """Persist a supported language code for a user."""
    if language not in SUPPORTED_LANGUAGES:
        raise HTTPException(status_code=400, detail="Unsupported language")
    execute(
        connection,
        """
        INSERT INTO settings (id, language)
        VALUES (%s, %s)
        ON CONFLICT (id) DO UPDATE SET language = EXCLUDED.language
        """,
        (user_id, language),
    )
    return {"language": language}
