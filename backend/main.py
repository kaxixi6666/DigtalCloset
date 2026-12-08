from __future__ import annotations

import os
from datetime import datetime
from typing import Any

from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from app.db import close_pool, execute, fetch_one, get_db
from app.init_db import init_db
from app.routers.data import router as data_router
from app.routers.auth import AuthPayload, login, register, router as auth_router
from app.routers.chat import MessageCreate, create_message, router as chat_router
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
from app.routers.marketplace import (
    MarketplaceMessageCreate,
    create_marketplace_message,
    get_marketplace_listing,
    get_marketplace_messages,
    router as marketplace_router,
    toggle_marketplace_favorite,
)
from app.routers.outfits import OutfitCreate, create_outfit, delete_outfit, router as outfits_router
from app.routers.profile import ProfileAvatarUpdate, ProfileDetailsUpdate, router as profile_router, update_profile_avatar, update_profile_details
from app.routers.settings import LanguageUpdate, router as settings_router, update_language
from app.routers.membership import router as membership_router
from app.services.auth_service import require_user
from app.services.bootstrap_service import fetch_bootstrap
from app.services.item_service import parse_item, parse_listing


def parse_cors_allow_origins(raw_value: str | None) -> list[str]:
    """Parse the comma-separated CORS origin list from the environment."""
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
app.include_router(data_router)
app.include_router(items_router)
app.include_router(marketplace_router)
app.include_router(settings_router)
app.include_router(profile_router)
app.include_router(outfits_router)
app.include_router(chat_router)
app.include_router(membership_router)


@app.middleware("http")
async def prevent_private_data_caching(request, call_next):
    response = await call_next(request)
    if request.url.path.startswith("/api/data/"):
        response.headers["Cache-Control"] = "private, no-store"
    return response


@app.on_event("startup")
def startup_event() -> None:
    """Initialize database tables and seed data when the API starts."""
    init_db()


@app.on_event("shutdown")
def shutdown_event() -> None:
    close_pool()


@app.get("/healthz")
def healthz() -> dict[str, str]:
    """Return a simple health response for uptime checks."""
    return {"status": "ok"}


@app.get("/api/bootstrap")
def get_bootstrap(x_closet_user_email: str | None = Header(default=None)) -> dict[str, Any]:
    """Return the authenticated user's initial closet, marketplace, profile, and settings data."""
    with get_db() as connection:
        user = require_user(connection, x_closet_user_email)
        return fetch_bootstrap(connection, user)

if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
