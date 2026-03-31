from __future__ import annotations

import os
from contextlib import contextmanager
from datetime import datetime
from typing import Any, Iterator
from uuid import uuid4

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from psycopg import Connection, connect
from psycopg.rows import dict_row


DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://closetplus:closetplus@127.0.0.1:5432/closetplus",
)

app = FastAPI(title="Closet+ API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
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


class OutfitCreate(BaseModel):
    name: str
    item_ids: list[str]


class MessageCreate(BaseModel):
    text: str
    sender: str


class LanguageUpdate(BaseModel):
    language: str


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
    }


def parse_listing(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": row["id"],
        "itemId": row["item_id"],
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
        "isFavorite": to_bool(row["is_favorite"]),
        "isNearby": to_bool(row["is_nearby"]),
    }


def fetch_bootstrap(connection: Connection[Any]) -> dict[str, Any]:
    items = [
        parse_item(row)
        for row in fetch_all(connection, "SELECT * FROM closet_items ORDER BY created_at DESC")
    ]
    listings = [
        parse_listing(row)
        for row in fetch_all(connection, "SELECT * FROM marketplace_listings ORDER BY created_at DESC")
    ]
    outfits: list[dict[str, Any]] = []
    for outfit in fetch_all(connection, "SELECT * FROM outfits ORDER BY created_at DESC"):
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
        for row in fetch_all(connection, "SELECT * FROM chat_messages ORDER BY id ASC")
    ]
    profile = fetch_one(connection, "SELECT username, email FROM users ORDER BY id LIMIT 1")
    settings = fetch_one(connection, "SELECT language FROM settings WHERE id = 1")

    return {
        "items": items,
        "marketplaceItems": listings,
        "outfits": outfits,
        "messages": messages,
        "profile": {
            "username": profile["username"] if profile else "Maya Chen",
            "email": profile["email"] if profile else "maya@example.com",
            "totalItems": len(items),
            "listings": len(listings),
            "favorites": len([item for item in items if item["isFavorite"]])
            + len([item for item in listings if item["isFavorite"]]),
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
                password TEXT NOT NULL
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
                created_at TIMESTAMP NOT NULL
            )
            """,
        )
        execute(
            connection,
            """
            CREATE TABLE IF NOT EXISTS marketplace_listings (
                id TEXT PRIMARY KEY,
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
            CREATE TABLE IF NOT EXISTS outfits (
                id TEXT PRIMARY KEY,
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
                text TEXT NOT NULL,
                sender TEXT NOT NULL,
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

        if scalar(connection, "SELECT COUNT(*) FROM settings") == 0:
            execute(
                connection,
                "INSERT INTO settings (id, language) VALUES (1, %s)",
                ("en",),
            )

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
                        id, name, category, color, brand, image, price, currency, is_favorite, season, purchase_date, wear_count, created_at
                    ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                    """,
                    (*seed, datetime.utcnow()),
                )

        if scalar(connection, "SELECT COUNT(*) FROM marketplace_listings") == 0:
            seed_listings = [
                (
                    "m1",
                    "1",
                    "Classic White T-Shirt",
                    "Tops",
                    "White",
                    "Uniqlo",
                    "https://images.unsplash.com/photo-1643881080033-e67069c5e4df?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080",
                    12.0,
                    "USD",
                    "Sarah M.",
                    "Good",
                    "0.8 km",
                    "All Season",
                    False,
                    True,
                ),
                (
                    "m2",
                    "2",
                    "Cozy Beige Sweater",
                    "Tops",
                    "Beige",
                    "H&M",
                    "https://images.unsplash.com/photo-1773747310819-ae0ca63f5385?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080",
                    28.0,
                    "USD",
                    "Mike J.",
                    "Good",
                    "2.0 km",
                    "Winter",
                    True,
                    False,
                ),
                (
                    "m3",
                    "3",
                    "Slim Fit Denim Jeans",
                    "Bottoms",
                    "Blue",
                    "Levi's",
                    "https://images.unsplash.com/photo-1639602182178-2dc689354103?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080",
                    35.0,
                    "USD",
                    "Emma L.",
                    "Excellent",
                    "1.2 km",
                    "All Season",
                    False,
                    True,
                ),
            ]
            for seed in seed_listings:
                execute(
                    connection,
                    """
                    INSERT INTO marketplace_listings (
                        id, item_id, name, category, color, brand, image, price, currency, seller, condition_label, distance_label, season, is_favorite, is_nearby, created_at
                    ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                    """,
                    (*seed, datetime.utcnow()),
                )

        if scalar(connection, "SELECT COUNT(*) FROM outfits") == 0:
            outfits = [
                ("o1", "Weekend Coffee", "2026-03-15"),
                ("o2", "Office Ready", "2026-03-20"),
            ]
            for outfit_id, name, created_date in outfits:
                execute(
                    connection,
                    "INSERT INTO outfits (id, name, created_date, created_at) VALUES (%s, %s, %s, %s)",
                    (outfit_id, name, created_date, datetime.utcnow()),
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
                    "INSERT INTO chat_messages (text, sender, created_at) VALUES (%s, %s, %s)",
                    (text, sender, datetime.utcnow()),
                )


@app.on_event("startup")
def startup_event() -> None:
    init_db()


@app.get("/api/bootstrap")
def get_bootstrap() -> dict[str, Any]:
    with get_db() as connection:
        return fetch_bootstrap(connection)


@app.get("/api/items/{item_id}")
def get_item(item_id: str) -> dict[str, Any]:
    with get_db() as connection:
        row = fetch_one(connection, "SELECT * FROM closet_items WHERE id = %s", (item_id,))
        if not row:
            raise HTTPException(status_code=404, detail="Item not found")
        return parse_item(row)


@app.post("/api/items")
def create_item(payload: ItemCreate) -> dict[str, Any]:
    item_id = uuid4().hex[:8]
    image = (
        payload.image
        or "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080"
    )
    with get_db() as connection:
        execute(
            connection,
            """
            INSERT INTO closet_items (
                id, name, category, color, brand, image, price, currency, is_favorite, season, purchase_date, wear_count, created_at
            ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, FALSE, %s, %s, 0, %s)
            """,
            (
                item_id,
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


@app.delete("/api/items/{item_id}")
def delete_item(item_id: str) -> dict[str, bool]:
    with get_db() as connection:
        execute(connection, "DELETE FROM closet_items WHERE id = %s", (item_id,))
        execute(connection, "DELETE FROM marketplace_listings WHERE item_id = %s", (item_id,))
        execute(connection, "DELETE FROM outfit_items WHERE item_id = %s", (item_id,))
        return {"ok": True}


@app.post("/api/items/{item_id}/wear")
def mark_item_worn(item_id: str) -> dict[str, Any]:
    with get_db() as connection:
        execute(
            connection,
            "UPDATE closet_items SET wear_count = wear_count + 1 WHERE id = %s",
            (item_id,),
        )
        row = fetch_one(connection, "SELECT * FROM closet_items WHERE id = %s", (item_id,))
        if not row:
            raise HTTPException(status_code=404, detail="Item not found")
        return parse_item(row)


@app.post("/api/items/{item_id}/sell")
def sell_item(item_id: str) -> dict[str, Any]:
    with get_db() as connection:
        item = fetch_one(connection, "SELECT * FROM closet_items WHERE id = %s", (item_id,))
        if not item:
            raise HTTPException(status_code=404, detail="Item not found")

        existing = fetch_one(
            connection,
            "SELECT * FROM marketplace_listings WHERE item_id = %s",
            (item_id,),
        )
        if existing:
            return parse_listing(existing)

        listing_id = f"m_{uuid4().hex[:8]}"
        execute(
            connection,
            """
            INSERT INTO marketplace_listings (
                id, item_id, name, category, color, brand, image, price, currency, seller, condition_label, distance_label, season, is_favorite, is_nearby, created_at
            ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, FALSE, TRUE, %s)
            """,
            (
                listing_id,
                item["id"],
                item["name"],
                item["category"],
                item["color"],
                item["brand"],
                item["image"],
                item["price"],
                item["currency"],
                "Maya Chen",
                "Good",
                "0.8 km",
                item["season"],
                datetime.utcnow(),
            ),
        )
        row = fetch_one(connection, "SELECT * FROM marketplace_listings WHERE id = %s", (listing_id,))
        return parse_listing(row)


@app.post("/api/marketplace/{listing_id}/favorite")
def toggle_marketplace_favorite(listing_id: str) -> dict[str, Any]:
    with get_db() as connection:
        listing = fetch_one(
            connection,
            "SELECT is_favorite FROM marketplace_listings WHERE id = %s",
            (listing_id,),
        )
        if not listing:
            raise HTTPException(status_code=404, detail="Listing not found")
        next_value = not to_bool(listing["is_favorite"])
        execute(
            connection,
            "UPDATE marketplace_listings SET is_favorite = %s WHERE id = %s",
            (next_value, listing_id),
        )
        row = fetch_one(connection, "SELECT * FROM marketplace_listings WHERE id = %s", (listing_id,))
        return parse_listing(row)


@app.post("/api/outfits")
def create_outfit(payload: OutfitCreate) -> dict[str, Any]:
    outfit_id = f"o_{uuid4().hex[:8]}"
    created_date = datetime.utcnow().date().isoformat()
    with get_db() as connection:
        execute(
            connection,
            "INSERT INTO outfits (id, name, created_date, created_at) VALUES (%s, %s, %s, %s)",
            (outfit_id, payload.name, created_date, datetime.utcnow()),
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


@app.post("/api/chat/messages")
def create_message(payload: MessageCreate) -> dict[str, Any]:
    with get_db() as connection:
        row = fetch_one(
            connection,
            """
            INSERT INTO chat_messages (text, sender, created_at)
            VALUES (%s, %s, %s)
            RETURNING id, text, sender, created_at
            """,
            (payload.text, payload.sender, datetime.utcnow()),
        )
        return {
            "id": str(row["id"]),
            "text": row["text"],
            "sender": row["sender"],
            "createdAt": row["created_at"],
        }


@app.put("/api/settings/language")
def update_language(payload: LanguageUpdate) -> dict[str, str]:
    if payload.language not in {"en", "zh", "ja"}:
        raise HTTPException(status_code=400, detail="Unsupported language")
    with get_db() as connection:
        execute(
            connection,
            "UPDATE settings SET language = %s WHERE id = 1",
            (payload.language,),
        )
        return {"language": payload.language}


@app.post("/api/auth/login")
def login(payload: AuthPayload) -> dict[str, Any]:
    with get_db() as connection:
        user = fetch_one(
            connection,
            "SELECT username, email FROM users WHERE email = %s AND password = %s",
            (payload.email, payload.password),
        )
        if not user:
            raise HTTPException(status_code=401, detail="Invalid credentials")
        return {
            "username": user["username"],
            "email": user["email"],
            "token": uuid4().hex,
        }


@app.post("/api/auth/register")
def register(payload: AuthPayload) -> dict[str, Any]:
    username = payload.username or payload.email.split("@")[0]
    with get_db() as connection:
        existing = fetch_one(connection, "SELECT id FROM users WHERE email = %s", (payload.email,))
        if existing:
            raise HTTPException(status_code=400, detail="Email already registered")
        execute(
            connection,
            "INSERT INTO users (username, email, password) VALUES (%s, %s, %s)",
            (username, payload.email, payload.password),
        )
        return {"username": username, "email": payload.email}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
