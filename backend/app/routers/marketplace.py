from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Header, Query
from pydantic import BaseModel
from starlette.responses import Response

from app.db import get_db
from app.services import auth_service, marketplace_service
from app.services.image_service import stored_image


router = APIRouter()


@router.get("/api/marketplace/{listing_id}/image/{version}")
def get_marketplace_image(listing_id: str, version: str, thumbnail: bool = Query(default=False), x_closet_user_email: str | None = Header(default=None)) -> Response:
    with get_db() as connection:
        user = auth_service.require_user(connection, x_closet_user_email)
        return stored_image(connection, "marketplace", listing_id, version, user["id"], thumbnail)


class MarketplaceMessageCreate(BaseModel):
    text: str


@router.post("/api/marketplace/{listing_id}/favorite")
def toggle_marketplace_favorite(listing_id: str, x_closet_user_email: str | None = Header(default=None)) -> dict[str, Any]:
    """Toggle the authenticated user's favorite state for a marketplace listing."""
    with get_db() as connection:
        user = auth_service.require_user(connection, x_closet_user_email)
        return marketplace_service.toggle_marketplace_favorite(connection, user, listing_id)


@router.get("/api/marketplace/{listing_id}")
def get_marketplace_listing(listing_id: str, x_closet_user_email: str | None = Header(default=None)) -> dict[str, Any]:
    """Return marketplace listing details as viewed by the authenticated user."""
    with get_db() as connection:
        user = auth_service.require_user(connection, x_closet_user_email)
        return marketplace_service.get_marketplace_listing(connection, user, listing_id)


@router.get("/api/marketplace/{listing_id}/messages")
def get_marketplace_messages(listing_id: str, x_closet_user_email: str | None = Header(default=None)) -> list[dict[str, Any]]:
    """Return all messages for an existing marketplace listing."""
    with get_db() as connection:
        auth_service.require_user(connection, x_closet_user_email)
        return marketplace_service.get_marketplace_messages(connection, listing_id)


@router.post("/api/marketplace/{listing_id}/messages")
def create_marketplace_message(
    listing_id: str,
    payload: MarketplaceMessageCreate,
    x_closet_user_email: str | None = Header(default=None),
) -> dict[str, Any]:
    """Create a message on a marketplace listing from the authenticated user."""
    with get_db() as connection:
        user = auth_service.require_user(connection, x_closet_user_email)
        return marketplace_service.create_marketplace_message(connection, user, listing_id, payload.text)
