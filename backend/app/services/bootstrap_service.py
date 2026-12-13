from __future__ import annotations

from datetime import datetime
from typing import Any

from psycopg import Connection

from app.db import fetch_all, fetch_one
from app.services.item_service import parse_item, parse_listing
from app.services.avatar_service import avatar_reference
from app.services.settings_service import SUPPORTED_LANGUAGES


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
            WHERE l.user_id IS NOT NULL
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
            "language": settings["language"] if settings and settings["language"] in SUPPORTED_LANGUAGES else "en",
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


def fetch_profile_summary(connection: Connection[Any], user: dict[str, Any]) -> dict[str, Any]:
    """Return the account shell without fetching any list rows or image columns."""
    counts = fetch_one(
        connection,
        """SELECT
            (SELECT COUNT(*) FROM closet_items WHERE user_id = %s) AS total_items,
            (SELECT COUNT(*) FROM marketplace_listings WHERE user_id = %s) AS listings,
            (SELECT COUNT(*) FROM closet_items WHERE user_id = %s AND is_favorite) +
            (SELECT COUNT(*) FROM marketplace_favorites WHERE user_id = %s) AS favorites,
            (SELECT language FROM settings WHERE id = %s) AS language""",
        (user["id"],) * 5,
    )
    membership_type = user.get("membership_type", "free")
    started_at = user.get("membership_started_at")
    expires_at = user.get("membership_expires_at")
    premium_status = is_premium(membership_type, expires_at)
    limits = get_membership_limits(membership_type, premium_status)
    return {
        "items": [], "marketplaceItems": [], "outfits": [], "messages": [],
        "profile": {
            "id": user["id"], "username": user["username"], "email": user["email"],
            "avatarUrl": avatar_reference(user), "gender": user.get("gender"),
            "birthday": user.get("birthday"), "address": user.get("address"),
            "totalItems": counts["total_items"], "listings": counts["listings"],
            "favorites": counts["favorites"],
        },
        "settings": {"language": counts["language"] if counts["language"] in SUPPORTED_LANGUAGES else "en"},
        "membership": {
            "plan": membership_type, "isPremium": premium_status,
            "status": "active" if premium_status else "inactive",
            "startedAt": started_at.isoformat() if started_at else None,
            "expiresAt": expires_at.isoformat() if expires_at else None,
            "itemLimit": limits["item_limit"], "photoLimitPerItem": limits["photo_limit_per_item"],
        },
    }


def fetch_closet_page(connection: Connection[Any], user_id: int, limit: int, offset: int) -> dict[str, Any]:
    """Fetch a bounded, user-scoped closet page without transferring image blobs."""
    rows = fetch_all(connection, """SELECT id, name, category, color, brand,
        CASE WHEN left(image, 11) = 'data:image/' THEN '/api/items/' || id || '/image/' || md5(image)
             ELSE image END AS image,
        price, currency, is_favorite, season, purchase_date, wear_count, score
        FROM closet_items WHERE user_id = %s ORDER BY created_at DESC, id DESC
        LIMIT %s OFFSET %s""", (user_id, limit + 1, offset))
    return {"items": [parse_item(row) for row in rows[:limit]], "hasMore": len(rows) > limit}


def fetch_marketplace_page(connection: Connection[Any], user_id: int, limit: int, offset: int) -> dict[str, Any]:
    """Fetch a bounded marketplace page with viewer-specific favorite state."""
    rows = fetch_all(connection, """SELECT l.id, l.item_id, l.user_id, l.name, l.category, l.color, l.brand,
        CASE WHEN left(l.image, 11) = 'data:image/' THEN '/api/marketplace/' || l.id || '/image/' || md5(l.image)
             ELSE l.image END AS image,
        l.price, l.currency, l.seller, l.condition_label, l.distance_label, l.season,
        l.is_favorite, l.is_nearby, (mf.user_id IS NOT NULL) AS viewer_is_favorite
        FROM marketplace_listings l LEFT JOIN marketplace_favorites mf
          ON mf.listing_id = l.id AND mf.user_id = %s
        WHERE l.user_id IS NOT NULL
        ORDER BY l.created_at DESC, l.id DESC LIMIT %s OFFSET %s""", (user_id, limit + 1, offset))
    return {"items": [parse_listing(row) for row in rows[:limit]], "hasMore": len(rows) > limit}


def fetch_outfits(connection: Connection[Any], user_id: int) -> list[dict[str, Any]]:
    rows = fetch_all(connection, "SELECT id, name, created_date FROM outfits WHERE user_id = %s ORDER BY created_at DESC", (user_id,))
    if not rows:
        return []
    members = fetch_all(connection, """SELECT oi.outfit_id, oi.item_id FROM outfit_items oi
        JOIN outfits o ON o.id = oi.outfit_id WHERE o.user_id = %s ORDER BY oi.id ASC""", (user_id,))
    by_outfit: dict[str, list[str]] = {}
    for row in members:
        by_outfit.setdefault(row["outfit_id"], []).append(row["item_id"])
    return [parse_outfit(row, by_outfit.get(row["id"], [])) for row in rows]


def fetch_messages(connection: Connection[Any], user_id: int) -> list[dict[str, Any]]:
    rows = fetch_all(connection, "SELECT id, text, sender, created_at FROM chat_messages WHERE user_id = %s ORDER BY id ASC", (user_id,))
    return [parse_chat_message(row) for row in rows]
