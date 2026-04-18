from __future__ import annotations

import os
from datetime import datetime
from typing import Any

from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from app.db import execute, fetch_all, fetch_one, get_db, scalar
from app.init_db import init_db
from app.routers.auth import AuthPayload, login, register, router as auth_router
from app.routers.items import (
    ItemCreate,
    ItemScorePayload,
    ItemSellPayload,
    ItemUpdate,
    create_item,
    delete_item,
    get_item,
    mark_item_worn,
    router as items_router,
    score_item,
    sell_item,
    update_item,
)
from app.services.auth_service import require_user
from app.services.item_service import parse_item, parse_listing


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
app.include_router(auth_router)
app.include_router(items_router)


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


def parse_marketplace_message(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": str(row["id"]),
        "listingId": row["listing_id"],
        "authorUserId": row["user_id"],
        "authorName": row["username"],
        "text": row["text"],
        "createdAt": row["created_at"],
    }


def fetch_bootstrap(connection: Any, user: dict[str, Any]) -> dict[str, Any]:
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
    from uuid import uuid4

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


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
