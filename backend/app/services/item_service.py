from __future__ import annotations

from datetime import datetime
from hashlib import md5
from typing import Any
from uuid import uuid4

from fastapi import HTTPException
from psycopg import Connection

from app.db import execute, fetch_one


DEFAULT_ITEM_IMAGE = (
    "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080"
)
SUPPORTED_ITEM_SCORES = {100, 80, 60, 30, 0}


def to_bool(value: Any) -> bool:
    """Convert database truthy values to a response boolean."""
    return bool(value)


def parse_item(row: dict[str, Any]) -> dict[str, Any]:
    """Serialize a closet item row into the frontend item shape."""
    return {
        "id": row["id"],
        "name": row["name"],
        "category": row["category"],
        "color": row["color"],
        "brand": row["brand"],
        "image": row["image"],
        "price": row["price"],
        "currency": row["currency"],
        "isFavorite": to_bool(row["is_favorite"]),
        "season": row["season"],
        "purchaseDate": row["purchase_date"],
        "wearCount": row["wear_count"],
        "score": row.get("score"),
    }


def parse_listing(row: dict[str, Any]) -> dict[str, Any]:
    """Serialize a marketplace listing row into the frontend listing shape."""
    return {
        "id": row["id"],
        "itemId": row["item_id"],
        "ownerUserId": row.get("user_id"),
        "name": row["name"],
        "category": row["category"],
        "color": row["color"],
        "brand": row["brand"],
        "image": row["image"],
        "price": row["price"],
        "currency": row["currency"],
        "seller": row["seller"],
        "condition": row["condition_label"],
        "distance": row["distance_label"],
        "season": row["season"],
        "isFavorite": to_bool(row.get("viewer_is_favorite", row["is_favorite"])),
        "isNearby": to_bool(row["is_nearby"]),
    }


def get_item_by_id(connection: Connection[Any], user_id: int, item_id: str) -> dict[str, Any]:
    """Return one closet item or raise a 404 when it does not exist."""
    row = fetch_one(connection, "SELECT * FROM closet_items WHERE id = %s AND user_id = %s", (item_id, user_id))
    if not row:
        raise HTTPException(status_code=404, detail="Item not found")
    return parse_item(row)


def is_premium(membership_type: str, membership_expires_at: datetime | None) -> bool:
    """Return whether a paid membership type has not expired."""
    if membership_type not in ["quarterly", "yearly"]:
        return False
    if membership_expires_at is None:
        return False
    return membership_expires_at > datetime.utcnow()

def get_item_limit(membership_type: str, is_premium: bool) -> int:
    """Return the closet item limit for the current premium state."""
    if is_premium:
        return 300
    return 50

def create_item(connection: Connection[Any], user_id: int, payload: Any) -> dict[str, Any]:
    """Create a closet item after enforcing the user's membership item limit."""
    user = fetch_one(connection, "SELECT membership_type, membership_expires_at FROM users WHERE id = %s", (user_id,))
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    membership_type = user.get("membership_type", "free")
    membership_expires_at = user.get("membership_expires_at")
    premium_status = is_premium(membership_type, membership_expires_at)
    item_limit = get_item_limit(membership_type, premium_status)
    
    current_count = fetch_one(connection, "SELECT COUNT(*) AS item_count FROM closet_items WHERE user_id = %s", (user_id,))
    current_item_count = current_count["item_count"] if current_count else 0
    
    if current_item_count >= item_limit:
        raise HTTPException(
            status_code=429,
            detail=f"Item limit reached. You can have up to {item_limit} items."
        )
    
    item_id = uuid4().hex[:8]
    image = payload.image or DEFAULT_ITEM_IMAGE
    execute(
        connection,
        """
        INSERT INTO closet_items (
            id, user_id, name, category, color, brand, image, price, currency, is_favorite, season, purchase_date, wear_count, score, created_at
        ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, FALSE, %s, %s, 0, NULL, %s)
        """,
        (
            item_id,
            user_id,
            payload.name,
            payload.category,
            payload.color,
            None,
            image,
            payload.price,
            payload.currency,
            payload.season,
            payload.purchase_date,
            datetime.utcnow(),
        ),
    )
    row = fetch_one(connection, "SELECT * FROM closet_items WHERE id = %s", (item_id,))
    return parse_item(row)


def update_item(connection: Connection[Any], user_id: int, item_id: str, payload: Any) -> dict[str, Any]:
    """Update a closet item and keep its marketplace listing fields in sync."""
    current = fetch_one(connection, "SELECT * FROM closet_items WHERE id = %s AND user_id = %s", (item_id, user_id))
    if not current:
        raise HTTPException(status_code=404, detail="Item not found")
    if payload.wear_count is not None and payload.wear_count < 0:
        raise HTTPException(status_code=400, detail="Wear count must be zero or greater")

    image_reference = f"/api/items/{item_id}/image/{md5(current['image'].encode()).hexdigest()}"
    if payload.image and payload.image.startswith("/api/items/") and payload.image != image_reference:
        raise HTTPException(status_code=400, detail="Invalid item image reference")
    next_image = current["image"] if payload.image == image_reference else (payload.image or current["image"])
    next_wear_count = payload.wear_count if payload.wear_count is not None else current["wear_count"]
    execute(
        connection,
        """
        UPDATE closet_items
        SET name = %s,
            category = %s,
            color = %s,
            image = %s,
            price = %s,
            currency = %s,
            season = %s,
            purchase_date = %s,
            wear_count = %s
        WHERE id = %s AND user_id = %s
        """,
        (
            payload.name,
            payload.category,
            payload.color,
            next_image,
            payload.price,
            payload.currency,
            payload.season,
            payload.purchase_date,
            next_wear_count,
            item_id,
            user_id,
        ),
    )
    execute(
        connection,
        """
        UPDATE marketplace_listings
        SET name = %s,
            category = %s,
            color = %s,
            image = %s,
            season = %s
        WHERE item_id = %s AND user_id = %s
        """,
        (
            payload.name,
            payload.category,
            payload.color,
            next_image,
            payload.season,
            item_id,
            user_id,
        ),
    )
    row = fetch_one(connection, "SELECT * FROM closet_items WHERE id = %s AND user_id = %s", (item_id, user_id))
    return parse_item(row)


def delete_item(connection: Connection[Any], user_id: int, item_id: str) -> dict[str, bool]:
    """Delete a closet item and remove related listing and outfit links."""
    execute(connection, "DELETE FROM closet_items WHERE id = %s AND user_id = %s", (item_id, user_id))
    execute(connection, "DELETE FROM marketplace_listings WHERE item_id = %s", (item_id,))
    execute(connection, "DELETE FROM outfit_items WHERE item_id = %s", (item_id,))
    return {"ok": True}


def mark_item_worn(connection: Connection[Any], user_id: int, item_id: str) -> dict[str, Any]:
    """Increment an owned closet item's wear count and return the updated item."""
    execute(
        connection,
        "UPDATE closet_items SET wear_count = wear_count + 1 WHERE id = %s AND user_id = %s",
        (item_id, user_id),
    )
    row = fetch_one(connection, "SELECT * FROM closet_items WHERE id = %s AND user_id = %s", (item_id, user_id))
    if not row:
        raise HTTPException(status_code=404, detail="Item not found")
    return parse_item(row)


def score_item(connection: Connection[Any], user_id: int, item_id: str, score: int) -> dict[str, Any]:
    """Persist one supported score value on an owned closet item."""
    if score not in SUPPORTED_ITEM_SCORES:
        raise HTTPException(status_code=400, detail="Unsupported score")
    execute(
        connection,
        "UPDATE closet_items SET score = %s WHERE id = %s AND user_id = %s",
        (score, item_id, user_id),
    )
    row = fetch_one(connection, "SELECT * FROM closet_items WHERE id = %s AND user_id = %s", (item_id, user_id))
    if not row:
        raise HTTPException(status_code=404, detail="Item not found")
    return parse_item(row)


def sell_item(connection: Connection[Any], user: dict[str, Any], item_id: str, payload: Any) -> dict[str, Any]:
    """Create a marketplace listing for an item or update its existing listing price."""
    item = fetch_one(connection, "SELECT * FROM closet_items WHERE id = %s AND user_id = %s", (item_id, user["id"]))
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")

    existing = fetch_one(
        connection,
        "SELECT * FROM marketplace_listings WHERE item_id = %s",
        (item_id,),
    )
    if existing:
        execute(
            connection,
            """
            UPDATE marketplace_listings
            SET price = %s, currency = %s, seller = %s
            WHERE id = %s
            """,
            (payload.price, payload.currency, user["username"], existing["id"]),
        )
        updated = fetch_one(connection, "SELECT * FROM marketplace_listings WHERE id = %s", (existing["id"],))
        return parse_listing(updated)

    listing_id = f"m_{uuid4().hex[:8]}"
    execute(
        connection,
        """
        INSERT INTO marketplace_listings (
            id, user_id, item_id, name, category, color, brand, image, price, currency, seller, condition_label, distance_label, season, is_favorite, is_nearby, created_at
        ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, FALSE, TRUE, %s)
        """,
        (
            listing_id,
            user["id"],
            item["id"],
            item["name"],
            item["category"],
            item["color"],
            item["brand"],
            item["image"],
            payload.price,
            payload.currency,
            user["username"],
            "Good",
            "0.8 km",
            item["season"],
            datetime.utcnow(),
        ),
    )
    row = fetch_one(connection, "SELECT * FROM marketplace_listings WHERE id = %s", (listing_id,))
    return parse_listing(row)
