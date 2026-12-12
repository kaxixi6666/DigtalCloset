from __future__ import annotations

from datetime import datetime
from typing import Any

from fastapi import HTTPException
from psycopg import Connection

from app.db import execute, fetch_all, fetch_one
from app.services.item_service import parse_listing


def parse_marketplace_message(row: dict[str, Any]) -> dict[str, Any]:
    """Serialize a marketplace message row into the frontend message shape."""
    return {
        "id": str(row["id"]),
        "listingId": row["listing_id"],
        "authorUserId": row["user_id"],
        "authorName": row["username"],
        "text": row["text"],
        "createdAt": row["created_at"],
    }


def toggle_marketplace_favorite(connection: Connection[Any], user: dict[str, Any], listing_id: str) -> dict[str, Any]:
    """Toggle one user's favorite link for a marketplace listing."""
    listing = fetch_one(
        connection,
        "SELECT id FROM marketplace_listings WHERE id = %s AND user_id IS NOT NULL",
        (listing_id,),
    )
    if not listing:
        raise HTTPException(status_code=404, detail="Listing not found")
    favorite = fetch_one(
        connection,
        "SELECT id FROM marketplace_favorites WHERE user_id = %s AND listing_id = %s",
        (user["id"], listing_id),
    )
    if favorite:
        execute(
            connection,
            "DELETE FROM marketplace_favorites WHERE user_id = %s AND listing_id = %s",
            (user["id"], listing_id),
        )
    else:
        execute(
            connection,
            "INSERT INTO marketplace_favorites (user_id, listing_id, created_at) VALUES (%s, %s, %s)",
            (user["id"], listing_id, datetime.utcnow()),
        )
    row = fetch_one(
        connection,
        """
        SELECT l.*, (mf.user_id IS NOT NULL) AS viewer_is_favorite
        FROM marketplace_listings l
        LEFT JOIN marketplace_favorites mf
            ON mf.listing_id = l.id AND mf.user_id = %s
        WHERE l.id = %s AND l.user_id IS NOT NULL
        """,
        (user["id"], listing_id),
    )
    return parse_listing(row)


def get_marketplace_listing(connection: Connection[Any], user: dict[str, Any], listing_id: str) -> dict[str, Any]:
    """Return a listing with viewer favorite state and source item details."""
    row = fetch_one(
        connection,
        """
        SELECT
            l.*,
            (mf.user_id IS NOT NULL) AS viewer_is_favorite,
            COALESCE(i.purchase_date, '') AS purchase_date,
            COALESCE(i.wear_count, 0) AS wear_count
        FROM marketplace_listings l
        LEFT JOIN closet_items i ON i.id = l.item_id AND i.user_id = l.user_id
        LEFT JOIN marketplace_favorites mf
            ON mf.listing_id = l.id AND mf.user_id = %s
        WHERE l.id = %s AND l.user_id IS NOT NULL
        """,
        (user["id"], listing_id),
    )
    if not row:
        raise HTTPException(status_code=404, detail="Listing not found")
    listing = parse_listing(row)
    listing["purchaseDate"] = row["purchase_date"]
    listing["wearCount"] = row["wear_count"]
    return listing


def get_marketplace_messages(connection: Connection[Any], listing_id: str) -> list[dict[str, Any]]:
    """Return all messages for an existing marketplace listing."""
    listing = fetch_one(connection, "SELECT id FROM marketplace_listings WHERE id = %s AND user_id IS NOT NULL", (listing_id,))
    if not listing:
        raise HTTPException(status_code=404, detail="Listing not found")
    return [
        parse_marketplace_message(row)
        for row in fetch_all(
            connection,
            """
            SELECT m.id, m.listing_id, m.user_id, m.text, m.created_at, u.username
            FROM marketplace_messages m
            JOIN users u ON u.id = m.user_id
            WHERE m.listing_id = %s
            ORDER BY m.id ASC
            """,
            (listing_id,),
        )
    ]


def create_marketplace_message(
    connection: Connection[Any],
    user: dict[str, Any],
    listing_id: str,
    text: str,
) -> dict[str, Any]:
    """Insert a marketplace message for an existing listing."""
    listing = fetch_one(connection, "SELECT id FROM marketplace_listings WHERE id = %s AND user_id IS NOT NULL", (listing_id,))
    if not listing:
        raise HTTPException(status_code=404, detail="Listing not found")
    row = fetch_one(
        connection,
        """
        INSERT INTO marketplace_messages (listing_id, user_id, text, created_at)
        VALUES (%s, %s, %s, %s)
        RETURNING id, listing_id, user_id, text, created_at
        """,
        (listing_id, user["id"], text, datetime.utcnow()),
    )
    return {
        "id": str(row["id"]),
        "listingId": row["listing_id"],
        "authorUserId": row["user_id"],
        "authorName": user["username"],
        "text": row["text"],
        "createdAt": row["created_at"],
    }
