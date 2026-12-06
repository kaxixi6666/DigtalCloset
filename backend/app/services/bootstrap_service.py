from __future__ import annotations

from datetime import datetime
from typing import Any

from psycopg import Connection

from app.db import fetch_all, fetch_one
from app.services.item_service import parse_item, parse_listing
from app.services.avatar_service import avatar_reference


def is_premium(membership_type: str, membership_expires_at: datetime | None) -> bool:
    """Return whether a paid membership type has not expired."""
    if membership_type not in ["quarterly", "yearly"]:
        return False
    if membership_expires_at is None:
        return False
    return membership_expires_at > datetime.utcnow()

def get_membership_limits(membership_type: str, is_premium: bool) -> dict[str, int]:
    """Return item and photo limits for the current premium state."""
    if is_premium:
        return {"item_limit": 300, "photo_limit_per_item": 5}
    return {"item_limit": 50, "photo_limit_per_item": 1}


def parse_outfit(row: dict[str, Any], item_ids: list[str]) -> dict[str, Any]:
    """Serialize an outfit row and its ordered item ids for the frontend."""
    return {
        "id": row["id"],
        "name": row["name"],
        "itemIds": item_ids,
        "createdDate": row["created_date"],
    }


def parse_chat_message(row: dict[str, Any]) -> dict[str, Any]:
    """Serialize a chat message row into the frontend message shape."""
    return {
        "id": str(row["id"]),
        "text": row["text"],
        "sender": row["sender"],
        "createdAt": row["created_at"],
    }


def fetch_bootstrap(connection: Connection[Any], user: dict[str, Any]) -> dict[str, Any]:
    """Fetch all initial app data needed after authentication."""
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

    outfit_rows = fetch_all(
        connection,
        "SELECT * FROM outfits WHERE user_id = %s ORDER BY created_at DESC",
        (user["id"],),
    )
    members_by_outfit: dict[str, list[str]] = {}
    if outfit_rows:
        for row in fetch_all(
            connection,
            """SELECT oi.outfit_id, oi.item_id FROM outfit_items oi
            JOIN outfits o ON o.id = oi.outfit_id
            WHERE o.user_id = %s ORDER BY oi.id ASC""",
            (user["id"],),
        ):
            members_by_outfit.setdefault(row["outfit_id"], []).append(row["item_id"])
    outfits = [parse_outfit(row, members_by_outfit.get(row["id"], [])) for row in outfit_rows]

    messages = [
        parse_chat_message(row)
        for row in fetch_all(
            connection,
            "SELECT * FROM chat_messages WHERE user_id = %s ORDER BY id ASC",
            (user["id"],),
        )
    ]

    settings = fetch_one(connection, "SELECT language FROM settings WHERE id = %s", (user["id"],))
    # These rows are already loaded; avoid two additional database round trips.
    listing_count = sum(listing["ownerUserId"] == user["id"] for listing in listings)
    marketplace_favorite_count = sum(listing["isFavorite"] for listing in listings)

    membership_type = user.get("membership_type", "free")
    membership_started_at = user.get("membership_started_at")
    membership_expires_at = user.get("membership_expires_at")
    premium_status = is_premium(membership_type, membership_expires_at)
    limits = get_membership_limits(membership_type, premium_status)
    
    return {
        "items": items,
        "marketplaceItems": listings,
        "outfits": outfits,
        "messages": messages,
        "profile": {
            "id": user["id"],
            "username": user["username"],
            "email": user["email"],
            "avatarUrl": avatar_reference(user),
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
        "membership": {
            "plan": membership_type,
            "isPremium": premium_status,
            "status": "active" if premium_status else "inactive",
            "startedAt": membership_started_at.isoformat() if membership_started_at else None,
            "expiresAt": membership_expires_at.isoformat() if membership_expires_at else None,
            "itemLimit": limits["item_limit"],
            "photoLimitPerItem": limits["photo_limit_per_item"]
        }
    }
