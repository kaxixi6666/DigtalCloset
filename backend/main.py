from __future__ import annotations

import os
from contextlib import contextmanager
from datetime import datetime
from typing import Any, Iterator
from uuid import uuid4

from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from psycopg import Connection, connect
from psycopg.rows import dict_row


DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://closetplus:closetplus@127.0.0.1:5432/closetplus",
)


def parse_cors_allow_origins(raw_value: str | None) -> list[str]:
    if raw_value is None:
        return ["*"]

    origins = [origin.strip() for origin in raw_value.split(",") if origin.strip()]
    return origins or ["*"]


CORS_ALLOW_ORIGINS = parse_cors_allow_origins(os.getenv("CORS_ALLOW_ORIGINS"))

app = FastAPI(title="Closet+ API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ALLOW_ORIGINS,
    allow_credentials="*" not in CORS_ALLOW_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
)


class ItemCreate(BaseModel):
    name: str
    category: str
    color: str
    season: str
    purchase_date: str
    price: float
    currency: str
    image: str | None = None


class ItemUpdate(ItemCreate):
    wear_count: int | None = None


class OutfitCreate(BaseModel):
    name: str
    item_ids: list[str]


class MessageCreate(BaseModel):
    text: str
    sender: str


class MarketplaceMessageCreate(BaseModel):
    text: str


class LanguageUpdate(BaseModel):
    language: str


class ProfileAvatarUpdate(BaseModel):
    avatar_url: str | None = None
    avatarUrl: str | None = None


class ItemSellPayload(BaseModel):
    price: float
    currency: str


class ItemScorePayload(BaseModel):
    score: int


class AuthPayload(BaseModel):
    username: str | None = None
    email: str
    password: str


@contextmanager
def get_db() -> Iterator[Connection[Any]]:
    connection = connect(DATABASE_URL, row_factory=dict_row)
    try:
        yield connection
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def to_bool(value: Any) -> bool:
    return bool(value)


def fetch_one(connection: Connection[Any], query: str, params: tuple[Any, ...] = ()) -> dict[str, Any] | None:
    with connection.cursor() as cursor:
        cursor.execute(query, params)
        return cursor.fetchone()


def fetch_all(connection: Connection[Any], query: str, params: tuple[Any, ...] = ()) -> list[dict[str, Any]]:
    with connection.cursor() as cursor:
        cursor.execute(query, params)
        rows = cursor.fetchall()
    return list(rows)


def execute(connection: Connection[Any], query: str, params: tuple[Any, ...] = ()) -> None:
    with connection.cursor() as cursor:
        cursor.execute(query, params)


def scalar(connection: Connection[Any], query: str, params: tuple[Any, ...] = ()) -> Any:
    row = fetch_one(connection, query, params)
    return None if row is None else next(iter(row.values()))


def parse_item(row: dict[str, Any]) -> dict[str, Any]:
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


def parse_marketplace_message(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": str(row["id"]),
        "listingId": row["listing_id"],
        "authorUserId": row["user_id"],
        "authorName": row["username"],
        "text": row["text"],
        "createdAt": row["created_at"],
    }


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
        outfits.append(
            {
                "id": outfit["id"],
                "name": outfit["name"],
                "itemIds": item_ids,
                "createdDate": outfit["created_date"],
            }
        )
    messages = [
        {
            "id": str(row["id"]),
            "text": row["text"],
            "sender": row["sender"],
            "createdAt": row["created_at"],
        }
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
            "totalItems": len(items),
            "listings": listing_count or 0,
            "favorites": len([item for item in items if item["isFavorite"]]) + (marketplace_favorite_count or 0),
        },
        "settings": {
            "language": settings["language"] if settings else "en",
        },
    }


def init_db() -> None:
    with get_db() as connection:
        execute(
            connection,
            """
            CREATE TABLE IF NOT EXISTS users (
                id SERIAL PRIMARY KEY,
                username TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE,
                password TEXT NOT NULL,
                avatar_url TEXT
            )
            """,
        )
        execute(
            connection,
            """
            CREATE TABLE IF NOT EXISTS settings (
                id INTEGER PRIMARY KEY,
                language TEXT NOT NULL
            )
            """,
        )
        execute(
            connection,
            """
            CREATE TABLE IF NOT EXISTS closet_items (
                id TEXT PRIMARY KEY,
                user_id INTEGER REFERENCES users (id) ON DELETE CASCADE,
                name TEXT NOT NULL,
                category TEXT NOT NULL,
                color TEXT NOT NULL,
                brand TEXT,
                image TEXT NOT NULL,
                price DOUBLE PRECISION NOT NULL,
                currency TEXT NOT NULL,
                is_favorite BOOLEAN NOT NULL DEFAULT FALSE,
                season TEXT NOT NULL,
                purchase_date TEXT NOT NULL,
                wear_count INTEGER NOT NULL DEFAULT 0,
                score INTEGER,
                created_at TIMESTAMP NOT NULL
            )
            """,
        )
        execute(
            connection,
            """
            CREATE TABLE IF NOT EXISTS marketplace_listings (
                id TEXT PRIMARY KEY,
                user_id INTEGER REFERENCES users (id) ON DELETE CASCADE,
                item_id TEXT REFERENCES closet_items (id) ON DELETE SET NULL,
                name TEXT NOT NULL,
                category TEXT NOT NULL,
                color TEXT NOT NULL,
                brand TEXT,
                image TEXT NOT NULL,
                price DOUBLE PRECISION NOT NULL,
                currency TEXT NOT NULL,
                seller TEXT NOT NULL,
                condition_label TEXT NOT NULL,
                distance_label TEXT NOT NULL,
                season TEXT NOT NULL,
                is_favorite BOOLEAN NOT NULL DEFAULT FALSE,
                is_nearby BOOLEAN NOT NULL DEFAULT FALSE,
                created_at TIMESTAMP NOT NULL
            )
            """,
        )
        execute(
            connection,
            """
            CREATE TABLE IF NOT EXISTS marketplace_favorites (
                id SERIAL PRIMARY KEY,
                user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
                listing_id TEXT NOT NULL REFERENCES marketplace_listings (id) ON DELETE CASCADE,
                created_at TIMESTAMP NOT NULL,
                UNIQUE (user_id, listing_id)
            )
            """,
        )
        execute(
            connection,
            """
            CREATE TABLE IF NOT EXISTS outfits (
                id TEXT PRIMARY KEY,
                user_id INTEGER REFERENCES users (id) ON DELETE CASCADE,
                name TEXT NOT NULL,
                created_date TEXT NOT NULL,
                created_at TIMESTAMP NOT NULL
            )
            """,
        )
        execute(
            connection,
            """
            CREATE TABLE IF NOT EXISTS outfit_items (
                id SERIAL PRIMARY KEY,
                outfit_id TEXT NOT NULL REFERENCES outfits (id) ON DELETE CASCADE,
                item_id TEXT NOT NULL REFERENCES closet_items (id) ON DELETE CASCADE
            )
            """,
        )
        execute(
            connection,
            """
            CREATE TABLE IF NOT EXISTS chat_messages (
                id SERIAL PRIMARY KEY,
                user_id INTEGER REFERENCES users (id) ON DELETE CASCADE,
                text TEXT NOT NULL,
                sender TEXT NOT NULL,
                created_at TIMESTAMP NOT NULL
            )
            """,
        )
        execute(
            connection,
            """
            CREATE TABLE IF NOT EXISTS marketplace_messages (
                id SERIAL PRIMARY KEY,
                listing_id TEXT NOT NULL REFERENCES marketplace_listings (id) ON DELETE CASCADE,
                user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
                text TEXT NOT NULL,
                created_at TIMESTAMP NOT NULL
            )
            """,
        )

        if scalar(connection, "SELECT COUNT(*) FROM users") == 0:
            execute(
                connection,
                "INSERT INTO users (username, email, password) VALUES (%s, %s, %s)",
                ("Maya Chen", "maya@example.com", "password123"),
            )

        first_user_id = scalar(connection, "SELECT id FROM users ORDER BY id LIMIT 1")

        execute(connection, "ALTER TABLE closet_items ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES users (id) ON DELETE CASCADE")
        execute(connection, "ALTER TABLE marketplace_listings ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES users (id) ON DELETE CASCADE")
        execute(connection, "ALTER TABLE outfits ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES users (id) ON DELETE CASCADE")
        execute(connection, "ALTER TABLE chat_messages ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES users (id) ON DELETE CASCADE")
        execute(connection, "ALTER TABLE closet_items ADD COLUMN IF NOT EXISTS score INTEGER")
        execute(connection, "ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url TEXT")

        if scalar(connection, "SELECT COUNT(*) FROM settings") == 0:
            execute(
                connection,
                "INSERT INTO settings (id, language) VALUES (1, %s)",
                ("en",),
            )

        if first_user_id is not None:
            execute(connection, "UPDATE settings SET id = %s WHERE id = 1 AND NOT EXISTS (SELECT 1 FROM settings WHERE id = %s)", (first_user_id, first_user_id))
            execute(connection, "UPDATE closet_items SET user_id = %s WHERE user_id IS NULL", (first_user_id,))
            execute(connection, "UPDATE marketplace_listings SET user_id = %s WHERE user_id IS NULL", (first_user_id,))
            execute(connection, "UPDATE outfits SET user_id = %s WHERE user_id IS NULL", (first_user_id,))
            execute(connection, "UPDATE chat_messages SET user_id = %s WHERE user_id IS NULL", (first_user_id,))

        execute(connection, "DELETE FROM marketplace_listings WHERE id IN ('m1', 'm2', 'm3')")

        if scalar(connection, "SELECT COUNT(*) FROM closet_items") == 0:
            seed_items = [
                (
                    "1",
                    "Classic White T-Shirt",
                    "Tops",
                    "White",
                    "Uniqlo",
                    "https://images.unsplash.com/photo-1643881080033-e67069c5e4df?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080",
                    12.0,
                    "USD",
                    True,
                    "All Season",
                    "2026-03-12",
                    14,
                ),
                (
                    "2",
                    "Cozy Beige Sweater",
                    "Tops",
                    "Beige",
                    "H&M",
                    "https://images.unsplash.com/photo-1773747310819-ae0ca63f5385?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080",
                    28.0,
                    "USD",
                    False,
                    "Winter",
                    "2025-12-08",
                    8,
                ),
                (
                    "3",
                    "Slim Fit Denim Jeans",
                    "Bottoms",
                    "Blue",
                    "Levi's",
                    "https://images.unsplash.com/photo-1639602182178-2dc689354103?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080",
                    40.0,
                    "USD",
                    True,
                    "All Season",
                    "2025-11-21",
                    23,
                ),
                (
                    "4",
                    "Elegant Black Dress",
                    "Dresses",
                    "Black",
                    "Zara",
                    "https://images.unsplash.com/photo-1743079701830-c4a45ddc11a1?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080",
                    45.0,
                    "USD",
                    False,
                    "All Season",
                    "2026-01-15",
                    6,
                ),
                (
                    "5",
                    "White Sneakers",
                    "Shoes",
                    "White",
                    "Nike",
                    "https://images.unsplash.com/photo-1651371409956-20e79c06a8bb?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080",
                    55.0,
                    "USD",
                    True,
                    "All Season",
                    "2026-02-05",
                    18,
                ),
                (
                    "6",
                    "Summer Floral Dress",
                    "Dresses",
                    "Multi",
                    "Mango",
                    "https://images.unsplash.com/photo-1754316715606-e50b4d0c2598?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080",
                    38.0,
                    "USD",
                    False,
                    "Summer",
                    "2025-07-11",
                    9,
                ),
                (
                    "7",
                    "Leather Jacket",
                    "Outerwear",
                    "Brown",
                    "AllSaints",
                    "https://images.unsplash.com/photo-1521223890158-f9f7c3d5d504?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080",
                    88.0,
                    "USD",
                    True,
                    "Winter",
                    "2025-10-19",
                    12,
                ),
            ]
            for seed in seed_items:
                execute(
                    connection,
                    """
                    INSERT INTO closet_items (
                        id, user_id, name, category, color, brand, image, price, currency, is_favorite, season, purchase_date, wear_count, created_at
                    ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                    """,
                    (seed[0], first_user_id, *seed[1:], datetime.utcnow()),
                )

        if scalar(connection, "SELECT COUNT(*) FROM outfits") == 0:
            outfits = [
                ("o1", "Weekend Coffee", "2026-03-15"),
                ("o2", "Office Ready", "2026-03-20"),
            ]
            for outfit_id, name, created_date in outfits:
                execute(
                    connection,
                    "INSERT INTO outfits (id, user_id, name, created_date, created_at) VALUES (%s, %s, %s, %s, %s)",
                    (outfit_id, first_user_id, name, created_date, datetime.utcnow()),
                )
            for outfit_id, item_id in [
                ("o1", "1"),
                ("o1", "3"),
                ("o1", "5"),
                ("o2", "2"),
                ("o2", "3"),
                ("o2", "5"),
            ]:
                execute(
                    connection,
                    "INSERT INTO outfit_items (outfit_id, item_id) VALUES (%s, %s)",
                    (outfit_id, item_id),
                )

        if scalar(connection, "SELECT COUNT(*) FROM chat_messages") == 0:
            for text, sender in [
                ("Hi, is the cardigan still available?", "me"),
                ("Yes, it is. I can ship tomorrow.", "them"),
                ("Great. Can you share the measurements?", "me"),
                ("Sure, I'll send them in a minute.", "them"),
            ]:
                execute(
                    connection,
                    "INSERT INTO chat_messages (user_id, text, sender, created_at) VALUES (%s, %s, %s, %s)",
                    (first_user_id, text, sender, datetime.utcnow()),
                )


@app.on_event("startup")
def startup_event() -> None:
    init_db()


@app.get("/healthz")
def healthz() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/bootstrap")
def get_bootstrap(x_closet_user_email: str | None = Header(default=None)) -> dict[str, Any]:
    with get_db() as connection:
        user = require_user(connection, x_closet_user_email)
        return fetch_bootstrap(connection, user)


@app.get("/api/items/{item_id}")
def get_item(item_id: str) -> dict[str, Any]:
    with get_db() as connection:
        row = fetch_one(connection, "SELECT * FROM closet_items WHERE id = %s", (item_id,))
        if not row:
            raise HTTPException(status_code=404, detail="Item not found")
        return parse_item(row)


@app.post("/api/items")
def create_item(payload: ItemCreate, x_closet_user_email: str | None = Header(default=None)) -> dict[str, Any]:
    item_id = uuid4().hex[:8]
    image = (
        payload.image
        or "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080"
    )
    with get_db() as connection:
        user = require_user(connection, x_closet_user_email)
        execute(
            connection,
            """
            INSERT INTO closet_items (
                id, user_id, name, category, color, brand, image, price, currency, is_favorite, season, purchase_date, wear_count, score, created_at
            ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, FALSE, %s, %s, 0, NULL, %s)
            """,
            (
                item_id,
                user["id"],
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


@app.put("/api/items/{item_id}")
def update_item(
    item_id: str,
    payload: ItemUpdate,
    x_closet_user_email: str | None = Header(default=None),
) -> dict[str, Any]:
    with get_db() as connection:
        user = require_user(connection, x_closet_user_email)
        current = fetch_one(connection, "SELECT * FROM closet_items WHERE id = %s AND user_id = %s", (item_id, user["id"]))
        if not current:
            raise HTTPException(status_code=404, detail="Item not found")

        if payload.wear_count is not None and payload.wear_count < 0:
            raise HTTPException(status_code=400, detail="Wear count must be zero or greater")

        next_image = payload.image or current["image"]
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
                user["id"],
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
                user["id"],
            ),
        )
        row = fetch_one(connection, "SELECT * FROM closet_items WHERE id = %s AND user_id = %s", (item_id, user["id"]))
        return parse_item(row)


@app.delete("/api/items/{item_id}")
def delete_item(item_id: str, x_closet_user_email: str | None = Header(default=None)) -> dict[str, bool]:
    with get_db() as connection:
        user = require_user(connection, x_closet_user_email)
        execute(connection, "DELETE FROM closet_items WHERE id = %s AND user_id = %s", (item_id, user["id"]))
        execute(connection, "DELETE FROM marketplace_listings WHERE item_id = %s", (item_id,))
        execute(connection, "DELETE FROM outfit_items WHERE item_id = %s", (item_id,))
        return {"ok": True}


@app.post("/api/items/{item_id}/wear")
def mark_item_worn(item_id: str, x_closet_user_email: str | None = Header(default=None)) -> dict[str, Any]:
    with get_db() as connection:
        user = require_user(connection, x_closet_user_email)
        execute(
            connection,
            "UPDATE closet_items SET wear_count = wear_count + 1 WHERE id = %s AND user_id = %s",
            (item_id, user["id"]),
        )
        row = fetch_one(connection, "SELECT * FROM closet_items WHERE id = %s AND user_id = %s", (item_id, user["id"]))
        if not row:
            raise HTTPException(status_code=404, detail="Item not found")
        return parse_item(row)


@app.post("/api/items/{item_id}/score")
def score_item(
    item_id: str,
    payload: ItemScorePayload,
    x_closet_user_email: str | None = Header(default=None),
) -> dict[str, Any]:
    if payload.score not in {100, 80, 60, 30, 0}:
        raise HTTPException(status_code=400, detail="Unsupported score")
    with get_db() as connection:
        user = require_user(connection, x_closet_user_email)
        execute(
            connection,
            "UPDATE closet_items SET score = %s WHERE id = %s AND user_id = %s",
            (payload.score, item_id, user["id"]),
        )
        row = fetch_one(connection, "SELECT * FROM closet_items WHERE id = %s AND user_id = %s", (item_id, user["id"]))
        if not row:
            raise HTTPException(status_code=404, detail="Item not found")
        return parse_item(row)


@app.post("/api/items/{item_id}/sell")
def sell_item(
    item_id: str,
    payload: ItemSellPayload,
    x_closet_user_email: str | None = Header(default=None),
) -> dict[str, Any]:
    with get_db() as connection:
        user = require_user(connection, x_closet_user_email)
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


@app.post("/api/marketplace/{listing_id}/favorite")
def toggle_marketplace_favorite(listing_id: str, x_closet_user_email: str | None = Header(default=None)) -> dict[str, Any]:
    with get_db() as connection:
        user = require_user(connection, x_closet_user_email)
        listing = fetch_one(
            connection,
            "SELECT id FROM marketplace_listings WHERE id = %s",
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
            WHERE l.id = %s
            """,
            (user["id"], listing_id),
        )
        return parse_listing(row)


@app.get("/api/marketplace/{listing_id}")
def get_marketplace_listing(listing_id: str, x_closet_user_email: str | None = Header(default=None)) -> dict[str, Any]:
    with get_db() as connection:
        user = require_user(connection, x_closet_user_email)
        row = fetch_one(
            connection,
            """
            SELECT
                l.*,
                (mf.user_id IS NOT NULL) AS viewer_is_favorite,
                COALESCE(i.purchase_date, '') AS purchase_date,
                COALESCE(i.wear_count, 0) AS wear_count
            FROM marketplace_listings l
            LEFT JOIN closet_items i ON i.id = l.item_id
            LEFT JOIN marketplace_favorites mf
                ON mf.listing_id = l.id AND mf.user_id = %s
            WHERE l.id = %s
            """,
            (user["id"], listing_id),
        )
        if not row:
            raise HTTPException(status_code=404, detail="Listing not found")
        listing = parse_listing(row)
        listing["purchaseDate"] = row["purchase_date"]
        listing["wearCount"] = row["wear_count"]
        return listing


@app.get("/api/marketplace/{listing_id}/messages")
def get_marketplace_messages(listing_id: str, x_closet_user_email: str | None = Header(default=None)) -> list[dict[str, Any]]:
    with get_db() as connection:
        require_user(connection, x_closet_user_email)
        listing = fetch_one(connection, "SELECT id FROM marketplace_listings WHERE id = %s", (listing_id,))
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


@app.post("/api/marketplace/{listing_id}/messages")
def create_marketplace_message(
    listing_id: str,
    payload: MarketplaceMessageCreate,
    x_closet_user_email: str | None = Header(default=None),
) -> dict[str, Any]:
    with get_db() as connection:
        user = require_user(connection, x_closet_user_email)
        listing = fetch_one(connection, "SELECT id FROM marketplace_listings WHERE id = %s", (listing_id,))
        if not listing:
            raise HTTPException(status_code=404, detail="Listing not found")
        row = fetch_one(
            connection,
            """
            INSERT INTO marketplace_messages (listing_id, user_id, text, created_at)
            VALUES (%s, %s, %s, %s)
            RETURNING id, listing_id, user_id, text, created_at
            """,
            (listing_id, user["id"], payload.text, datetime.utcnow()),
        )
        return {
            "id": str(row["id"]),
            "listingId": row["listing_id"],
            "authorUserId": row["user_id"],
            "authorName": user["username"],
            "text": row["text"],
            "createdAt": row["created_at"],
        }


@app.post("/api/outfits")
def create_outfit(payload: OutfitCreate, x_closet_user_email: str | None = Header(default=None)) -> dict[str, Any]:
    outfit_id = f"o_{uuid4().hex[:8]}"
    created_date = datetime.utcnow().date().isoformat()
    with get_db() as connection:
        user = require_user(connection, x_closet_user_email)
        execute(
            connection,
            "INSERT INTO outfits (id, user_id, name, created_date, created_at) VALUES (%s, %s, %s, %s, %s)",
            (outfit_id, user["id"], payload.name, created_date, datetime.utcnow()),
        )
        for item_id in payload.item_ids:
            execute(
                connection,
                "INSERT INTO outfit_items (outfit_id, item_id) VALUES (%s, %s)",
                (outfit_id, item_id),
            )
        return {
            "id": outfit_id,
            "name": payload.name,
            "itemIds": payload.item_ids,
            "createdDate": created_date,
        }


@app.delete("/api/outfits/{outfit_id}")
def delete_outfit(outfit_id: str, x_closet_user_email: str | None = Header(default=None)) -> dict[str, bool]:
    with get_db() as connection:
        user = require_user(connection, x_closet_user_email)
        outfit = fetch_one(connection, "SELECT id FROM outfits WHERE id = %s AND user_id = %s", (outfit_id, user["id"]))
        if not outfit:
            raise HTTPException(status_code=404, detail="Outfit not found")
        execute(connection, "DELETE FROM outfits WHERE id = %s AND user_id = %s", (outfit_id, user["id"]))
        return {"ok": True}


@app.post("/api/chat/messages")
def create_message(payload: MessageCreate, x_closet_user_email: str | None = Header(default=None)) -> dict[str, Any]:
    with get_db() as connection:
        user = require_user(connection, x_closet_user_email)
        row = fetch_one(
            connection,
            """
            INSERT INTO chat_messages (user_id, text, sender, created_at)
            VALUES (%s, %s, %s, %s)
            RETURNING id, text, sender, created_at
            """,
            (user["id"], payload.text, payload.sender, datetime.utcnow()),
        )
        return {
            "id": str(row["id"]),
            "text": row["text"],
            "sender": row["sender"],
            "createdAt": row["created_at"],
        }


@app.put("/api/settings/language")
def update_language(payload: LanguageUpdate, x_closet_user_email: str | None = Header(default=None)) -> dict[str, str]:
    if payload.language not in {"en", "zh", "ja", "th"}:
        raise HTTPException(status_code=400, detail="Unsupported language")
    with get_db() as connection:
        user = require_user(connection, x_closet_user_email)
        execute(
            connection,
            """
            INSERT INTO settings (id, language)
            VALUES (%s, %s)
            ON CONFLICT (id) DO UPDATE SET language = EXCLUDED.language
            """,
            (user["id"], payload.language),
        )
        return {"language": payload.language}


@app.put("/api/profile/avatar")
def update_profile_avatar(
    payload: ProfileAvatarUpdate,
    x_closet_user_email: str | None = Header(default=None),
) -> dict[str, Any]:
    avatar_url = payload.avatarUrl if payload.avatarUrl is not None else payload.avatar_url
    if avatar_url is not None and not avatar_url.strip():
        avatar_url = None

    with get_db() as connection:
        user = require_user(connection, x_closet_user_email)
        execute(
            connection,
            "UPDATE users SET avatar_url = %s WHERE id = %s",
            (avatar_url, user["id"]),
        )
        updated = fetch_one(connection, "SELECT id, username, email, avatar_url FROM users WHERE id = %s", (user["id"],))
        if not updated:
            raise HTTPException(status_code=404, detail="User not found")
        return {
            "id": updated["id"],
            "username": updated["username"],
            "email": updated["email"],
            "avatarUrl": updated.get("avatar_url"),
        }


@app.post("/api/auth/login")
def login(payload: AuthPayload) -> dict[str, Any]:
    with get_db() as connection:
        user = fetch_one(
            connection,
            "SELECT id, username, email, avatar_url FROM users WHERE email = %s AND password = %s",
            (payload.email, payload.password),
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


@app.post("/api/auth/register")
def register(payload: AuthPayload) -> dict[str, Any]:
    username = payload.username or payload.email.split("@")[0]
    with get_db() as connection:
        existing = fetch_one(connection, "SELECT id FROM users WHERE email = %s", (payload.email,))
        if existing:
            raise HTTPException(status_code=400, detail="Email already registered")
        user = fetch_one(
            connection,
            """
            INSERT INTO users (username, email, password)
            VALUES (%s, %s, %s)
            RETURNING id, username, email, avatar_url
            """,
            (username, payload.email, payload.password),
        )
        execute(connection, "INSERT INTO settings (id, language) VALUES (%s, %s)", (user["id"], "en"))
        return {"id": user["id"], "username": user["username"], "email": user["email"], "avatarUrl": user.get("avatar_url")}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
