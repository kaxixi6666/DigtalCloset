from __future__ import annotations

import os
import sqlite3
from contextlib import contextmanager
from datetime import datetime
from pathlib import Path
from typing import Any, Iterator
from uuid import uuid4

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel


BASE_DIR = Path(__file__).resolve().parent
DB_PATH = Path(os.getenv("CLOSET_PLUS_DB_PATH", str(BASE_DIR / "closet_plus.db")))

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
def get_db() -> Iterator[sqlite3.Connection]:
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row
    try:
        yield connection
        connection.commit()
    finally:
        connection.close()


def rows_to_dicts(rows: list[sqlite3.Row]) -> list[dict[str, Any]]:
    return [dict(row) for row in rows]


def to_bool(value: Any) -> bool:
    return bool(value)


def parse_item(row: sqlite3.Row) -> dict[str, Any]:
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


def parse_listing(row: sqlite3.Row) -> dict[str, Any]:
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


def fetch_bootstrap(connection: sqlite3.Connection) -> dict[str, Any]:
    items = [
        parse_item(row)
        for row in connection.execute("SELECT * FROM closet_items ORDER BY created_at DESC").fetchall()
    ]
    listings = [
        parse_listing(row)
        for row in connection.execute("SELECT * FROM marketplace_listings ORDER BY created_at DESC").fetchall()
    ]
    outfits = []
    for outfit in connection.execute("SELECT * FROM outfits ORDER BY created_at DESC").fetchall():
        item_ids = [
            row["item_id"]
            for row in connection.execute(
                "SELECT item_id FROM outfit_items WHERE outfit_id = ? ORDER BY rowid ASC",
                (outfit["id"],),
            ).fetchall()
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
        for row in connection.execute("SELECT * FROM chat_messages ORDER BY id ASC").fetchall()
    ]
    profile = connection.execute("SELECT username, email FROM users ORDER BY id LIMIT 1").fetchone()
    settings = connection.execute("SELECT language FROM settings WHERE id = 1").fetchone()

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
            "favorites": len([item for item in items if item["isFavorite"]]) + len([item for item in listings if item["isFavorite"]]),
        },
        "settings": {
            "language": settings["language"] if settings else "en",
        },
    }


def init_db() -> None:
    with get_db() as connection:
        connection.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE,
                password TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS settings (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                language TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS closet_items (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                category TEXT NOT NULL,
                color TEXT NOT NULL,
                brand TEXT,
                image TEXT NOT NULL,
                price REAL NOT NULL,
                currency TEXT NOT NULL,
                is_favorite INTEGER NOT NULL DEFAULT 0,
                season TEXT NOT NULL,
                purchase_date TEXT NOT NULL,
                wear_count INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS marketplace_listings (
                id TEXT PRIMARY KEY,
                item_id TEXT,
                name TEXT NOT NULL,
                category TEXT NOT NULL,
                color TEXT NOT NULL,
                brand TEXT,
                image TEXT NOT NULL,
                price REAL NOT NULL,
                currency TEXT NOT NULL,
                seller TEXT NOT NULL,
                condition_label TEXT NOT NULL,
                distance_label TEXT NOT NULL,
                season TEXT NOT NULL,
                is_favorite INTEGER NOT NULL DEFAULT 0,
                is_nearby INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS outfits (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                created_date TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS outfit_items (
                outfit_id TEXT NOT NULL,
                item_id TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS chat_messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                text TEXT NOT NULL,
                sender TEXT NOT NULL,
                created_at TEXT NOT NULL
            );
            """
        )

        user_count = connection.execute("SELECT COUNT(*) FROM users").fetchone()[0]
        if user_count == 0:
            connection.execute(
                "INSERT INTO users (username, email, password) VALUES (?, ?, ?)",
                ("Maya Chen", "maya@example.com", "password123"),
            )

        settings_count = connection.execute("SELECT COUNT(*) FROM settings").fetchone()[0]
        if settings_count == 0:
            connection.execute("INSERT INTO settings (id, language) VALUES (1, 'en')")

        items_count = connection.execute("SELECT COUNT(*) FROM closet_items").fetchone()[0]
        if items_count == 0:
            seed_items = [
                ("1", "Classic White T-Shirt", "Tops", "White", "Uniqlo", "https://images.unsplash.com/photo-1643881080033-e67069c5e4df?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080", 12.0, "USD", 1, "All Season", "2026-03-12", 14),
                ("2", "Cozy Beige Sweater", "Tops", "Beige", "H&M", "https://images.unsplash.com/photo-1773747310819-ae0ca63f5385?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080", 28.0, "USD", 0, "Winter", "2025-12-08", 8),
                ("3", "Slim Fit Denim Jeans", "Bottoms", "Blue", "Levi's", "https://images.unsplash.com/photo-1639602182178-2dc689354103?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080", 40.0, "USD", 1, "All Season", "2025-11-21", 23),
                ("4", "Elegant Black Dress", "Dresses", "Black", "Zara", "https://images.unsplash.com/photo-1743079701830-c4a45ddc11a1?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080", 45.0, "USD", 0, "All Season", "2026-01-15", 6),
                ("5", "White Sneakers", "Shoes", "White", "Nike", "https://images.unsplash.com/photo-1651371409956-20e79c06a8bb?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080", 55.0, "USD", 1, "All Season", "2026-02-05", 18),
                ("6", "Summer Floral Dress", "Dresses", "Multi", "Mango", "https://images.unsplash.com/photo-1754316715606-e50b4d0c2598?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080", 38.0, "USD", 0, "Summer", "2025-07-11", 9),
                ("7", "Leather Jacket", "Outerwear", "Brown", "AllSaints", "https://images.unsplash.com/photo-1521223890158-f9f7c3d5d504?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080", 88.0, "USD", 1, "Winter", "2025-10-19", 12),
            ]
            for seed in seed_items:
                connection.execute(
                    """
                    INSERT INTO closet_items (
                        id, name, category, color, brand, image, price, currency, is_favorite, season, purchase_date, wear_count, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (*seed, datetime.utcnow().isoformat()),
                )

        listing_count = connection.execute("SELECT COUNT(*) FROM marketplace_listings").fetchone()[0]
        if listing_count == 0:
            seed_listings = [
                ("m1", "1", "Classic White T-Shirt", "Tops", "White", "Uniqlo", "https://images.unsplash.com/photo-1643881080033-e67069c5e4df?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080", 12.0, "USD", "Sarah M.", "Good", "0.8 km", "All Season", 0, 1),
                ("m2", "2", "Cozy Beige Sweater", "Tops", "Beige", "H&M", "https://images.unsplash.com/photo-1773747310819-ae0ca63f5385?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080", 28.0, "USD", "Mike J.", "Good", "2.0 km", "Winter", 1, 0),
                ("m3", "3", "Slim Fit Denim Jeans", "Bottoms", "Blue", "Levi's", "https://images.unsplash.com/photo-1639602182178-2dc689354103?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080", 35.0, "USD", "Emma L.", "Excellent", "1.2 km", "All Season", 0, 1),
            ]
            for seed in seed_listings:
                connection.execute(
                    """
                    INSERT INTO marketplace_listings (
                        id, item_id, name, category, color, brand, image, price, currency, seller, condition_label, distance_label, season, is_favorite, is_nearby, created_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (*seed, datetime.utcnow().isoformat()),
                )

        outfits_count = connection.execute("SELECT COUNT(*) FROM outfits").fetchone()[0]
        if outfits_count == 0:
            outfits = [
                ("o1", "Weekend Coffee", "2026-03-15"),
                ("o2", "Office Ready", "2026-03-20"),
            ]
            for outfit_id, name, created_date in outfits:
                connection.execute(
                    "INSERT INTO outfits (id, name, created_date, created_at) VALUES (?, ?, ?, ?)",
                    (outfit_id, name, created_date, datetime.utcnow().isoformat()),
                )
            for outfit_id, item_id in [("o1", "1"), ("o1", "3"), ("o1", "5"), ("o2", "2"), ("o2", "3"), ("o2", "5")]:
                connection.execute(
                    "INSERT INTO outfit_items (outfit_id, item_id) VALUES (?, ?)",
                    (outfit_id, item_id),
                )

        messages_count = connection.execute("SELECT COUNT(*) FROM chat_messages").fetchone()[0]
        if messages_count == 0:
            for text, sender in [
                ("Hi, is the cardigan still available?", "me"),
                ("Yes, it is. I can ship tomorrow.", "them"),
                ("Great. Can you share the measurements?", "me"),
                ("Sure, I'll send them in a minute.", "them"),
            ]:
                connection.execute(
                    "INSERT INTO chat_messages (text, sender, created_at) VALUES (?, ?, ?)",
                    (text, sender, datetime.utcnow().isoformat()),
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
        row = connection.execute("SELECT * FROM closet_items WHERE id = ?", (item_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Item not found")
        return parse_item(row)


@app.post("/api/items")
def create_item(payload: ItemCreate) -> dict[str, Any]:
    item_id = uuid4().hex[:8]
    image = payload.image or "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080"
    with get_db() as connection:
        connection.execute(
            """
            INSERT INTO closet_items (
                id, name, category, color, brand, image, price, currency, is_favorite, season, purchase_date, wear_count, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, 0, ?)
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
                datetime.utcnow().isoformat(),
            ),
        )
        row = connection.execute("SELECT * FROM closet_items WHERE id = ?", (item_id,)).fetchone()
        return parse_item(row)


@app.delete("/api/items/{item_id}")
def delete_item(item_id: str) -> dict[str, bool]:
    with get_db() as connection:
        connection.execute("DELETE FROM closet_items WHERE id = ?", (item_id,))
        connection.execute("DELETE FROM marketplace_listings WHERE item_id = ?", (item_id,))
        connection.execute("DELETE FROM outfit_items WHERE item_id = ?", (item_id,))
        return {"ok": True}


@app.post("/api/items/{item_id}/wear")
def mark_item_worn(item_id: str) -> dict[str, Any]:
    with get_db() as connection:
        connection.execute("UPDATE closet_items SET wear_count = wear_count + 1 WHERE id = ?", (item_id,))
        row = connection.execute("SELECT * FROM closet_items WHERE id = ?", (item_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Item not found")
        return parse_item(row)


@app.post("/api/items/{item_id}/sell")
def sell_item(item_id: str) -> dict[str, Any]:
    with get_db() as connection:
        item = connection.execute("SELECT * FROM closet_items WHERE id = ?", (item_id,)).fetchone()
        if not item:
            raise HTTPException(status_code=404, detail="Item not found")

        existing = connection.execute("SELECT * FROM marketplace_listings WHERE item_id = ?", (item_id,)).fetchone()
        if existing:
            return parse_listing(existing)

        listing_id = f"m_{uuid4().hex[:8]}"
        connection.execute(
            """
            INSERT INTO marketplace_listings (
                id, item_id, name, category, color, brand, image, price, currency, seller, condition_label, distance_label, season, is_favorite, is_nearby, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 1, ?)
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
                datetime.utcnow().isoformat(),
            ),
        )
        row = connection.execute("SELECT * FROM marketplace_listings WHERE id = ?", (listing_id,)).fetchone()
        return parse_listing(row)


@app.post("/api/marketplace/{listing_id}/favorite")
def toggle_marketplace_favorite(listing_id: str) -> dict[str, Any]:
    with get_db() as connection:
        listing = connection.execute("SELECT is_favorite FROM marketplace_listings WHERE id = ?", (listing_id,)).fetchone()
        if not listing:
            raise HTTPException(status_code=404, detail="Listing not found")
        next_value = 0 if listing["is_favorite"] else 1
        connection.execute("UPDATE marketplace_listings SET is_favorite = ? WHERE id = ?", (next_value, listing_id))
        row = connection.execute("SELECT * FROM marketplace_listings WHERE id = ?", (listing_id,)).fetchone()
        return parse_listing(row)


@app.post("/api/outfits")
def create_outfit(payload: OutfitCreate) -> dict[str, Any]:
    outfit_id = f"o_{uuid4().hex[:8]}"
    created_date = datetime.utcnow().date().isoformat()
    with get_db() as connection:
        connection.execute(
            "INSERT INTO outfits (id, name, created_date, created_at) VALUES (?, ?, ?, ?)",
            (outfit_id, payload.name, created_date, datetime.utcnow().isoformat()),
        )
        for item_id in payload.item_ids:
            connection.execute(
                "INSERT INTO outfit_items (outfit_id, item_id) VALUES (?, ?)",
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
        connection.execute(
            "INSERT INTO chat_messages (text, sender, created_at) VALUES (?, ?, ?)",
            (payload.text, payload.sender, datetime.utcnow().isoformat()),
        )
        row = connection.execute("SELECT * FROM chat_messages ORDER BY id DESC LIMIT 1").fetchone()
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
        connection.execute("UPDATE settings SET language = ? WHERE id = 1", (payload.language,))
        return {"language": payload.language}


@app.post("/api/auth/login")
def login(payload: AuthPayload) -> dict[str, Any]:
    with get_db() as connection:
        user = connection.execute(
            "SELECT username, email FROM users WHERE email = ? AND password = ?",
            (payload.email, payload.password),
        ).fetchone()
        if not user:
            raise HTTPException(status_code=401, detail="Invalid credentials")
        return {"username": user["username"], "email": user["email"]}


@app.post("/api/auth/register")
def register(payload: AuthPayload) -> dict[str, Any]:
    username = payload.username or payload.email.split("@")[0]
    with get_db() as connection:
        existing = connection.execute("SELECT id FROM users WHERE email = ?", (payload.email,)).fetchone()
        if existing:
            raise HTTPException(status_code=400, detail="Email already registered")
        connection.execute(
            "INSERT INTO users (username, email, password) VALUES (?, ?, ?)",
            (username, payload.email, payload.password),
        )
        return {"username": username, "email": payload.email}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
