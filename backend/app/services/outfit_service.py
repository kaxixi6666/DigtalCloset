from __future__ import annotations

from datetime import datetime
from typing import Any
from uuid import uuid4

from fastapi import HTTPException
from psycopg import Connection

from app.db import execute, fetch_one


def create_outfit(connection: Connection[Any], user_id: int, name: str, item_ids: list[str]) -> dict[str, Any]:
    """Create an outfit and attach the submitted closet item ids in order."""
    unique_item_ids = list(dict.fromkeys(item_ids))
    if unique_item_ids:
        owned = fetch_one(
            connection,
            "SELECT COUNT(*) AS owned_count FROM closet_items WHERE user_id = %s AND id = ANY(%s)",
            (user_id, unique_item_ids),
        )
        if not owned or owned["owned_count"] != len(unique_item_ids):
            raise HTTPException(status_code=404, detail="Item not found")
    outfit_id = f"o_{uuid4().hex[:8]}"
    created_date = datetime.utcnow().date().isoformat()
    execute(
        connection,
        "INSERT INTO outfits (id, user_id, name, created_date, created_at) VALUES (%s, %s, %s, %s, %s)",
        (outfit_id, user_id, name, created_date, datetime.utcnow()),
    )
    for item_id in item_ids:
        execute(
            connection,
            "INSERT INTO outfit_items (outfit_id, item_id) VALUES (%s, %s)",
            (outfit_id, item_id),
        )
    return {
        "id": outfit_id,
        "name": name,
        "itemIds": item_ids,
        "createdDate": created_date,
    }


def delete_outfit(connection: Connection[Any], user_id: int, outfit_id: str) -> dict[str, bool]:
    """Delete an owned outfit or raise a 404 when it does not exist."""
    outfit = fetch_one(connection, "SELECT id FROM outfits WHERE id = %s AND user_id = %s", (outfit_id, user_id))
    if not outfit:
        raise HTTPException(status_code=404, detail="Outfit not found")
    execute(connection, "DELETE FROM outfits WHERE id = %s AND user_id = %s", (outfit_id, user_id))
    return {"ok": True}
