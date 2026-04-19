from __future__ import annotations

from typing import Any

from psycopg import Connection

from app.db import fetch_all, fetch_one, scalar
from app.services.item_service import parse_item, parse_listing


def parse_outfit(row: dict[str, Any], item_ids: list[str]) -> dict[str, Any]:
    return {
        "id": row["id"],
        "name": row["name"],
        "itemIds": item_ids,
        "createdDate": row["created_date"],
    }


def parse_chat_message(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": str(row["id"]),
        "text": row["text"],
        "sender": row["sender"],
        "createdAt": row["created_at"],
    }


def fetch_bootstrap(connection: Connection[Any], user: dict[str, Any]) -> dict[str, Any]:
    items = [
        parse_item(row)
        for row in fetch_all(
            connection,
            "SELECT * FROM closet_items WHERE user_id = %s ORDER BY created_at DESC",
            (user["id"],),
        )
    ]
    listings = [
        parse_listing(row)
        for row in fetch_all(
            connection,
            """
            SELECT l.*, (mf.user_id IS NOT NULL) AS viewer_is_favorite
            FROM marketplace_listings l
            LEFT JOIN marketplace_favorites mf
                ON mf.listing_id = l.id AND mf.user_id = %s
            ORDER BY l.created_at DESC
            """,
            (user["id"],),
        )
    ]

    outfits: list[dict[str, Any]] = []
    for outfit in fetch_all(
        connection,
        "SELECT * FROM outfits WHERE user_id = %s ORDER BY created_at DESC",
        (user["id"],),
    ):
        item_ids = [
            row["item_id"]
            for row in fetch_all(
                connection,
                "SELECT item_id FROM outfit_items WHERE outfit_id = %s ORDER BY id ASC",
                (outfit["id"],),
            )
        ]
        outfits.append(parse_outfit(outfit, item_ids))

    messages = [
        parse_chat_message(row)
        for row in fetch_all(
            connection,
            "SELECT * FROM chat_messages WHERE user_id = %s ORDER BY id ASC",
            (user["id"],),
        )
    ]

    settings = fetch_one(connection, "SELECT language FROM settings WHERE id = %s", (user["id"],))
    listing_count = scalar(connection, "SELECT COUNT(*) FROM marketplace_listings WHERE user_id = %s", (user["id"],))
    marketplace_favorite_count = scalar(
        connection,
        "SELECT COUNT(*) FROM marketplace_favorites WHERE user_id = %s",
        (user["id"],),
    )

    return {
        "items": items,
        "marketplaceItems": listings,
        "outfits": outfits,
        "messages": messages,
        "profile": {
            "id": user["id"],
            "username": user["username"],
            "email": user["email"],
            "avatarUrl": user.get("avatar_url"),
            "gender": user.get("gender"),
            "birthday": user.get("birthday"),
            "address": user.get("address"),
            "totalItems": len(items),
            "listings": listing_count or 0,
            "favorites": len([item for item in items if item["isFavorite"]]) + (marketplace_favorite_count or 0),
        },
        "settings": {
            "language": settings["language"] if settings else "en",
        },
    }
