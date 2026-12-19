from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Header, Query
from pydantic import BaseModel
from starlette.responses import Response

from app.db import get_db
from app.services import auth_service, item_service
from app.services.image_service import stored_image


router = APIRouter()


@router.get("/api/items/{item_id}/image/{version}")
def get_item_image(item_id: str, version: str, thumbnail: bool = Query(default=False), authorization: str | None = Header(default=None)) -> Response:
    with get_db() as connection:
        user = auth_service.require_user(connection, authorization)
        return stored_image(connection, "closet", item_id, version, user["id"], thumbnail)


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


class ItemSellPayload(BaseModel):
    price: float
    currency: str


class ItemScorePayload(BaseModel):
    score: int


@router.get("/api/items/{item_id}")
def get_item(item_id: str, authorization: str | None = Header(default=None)) -> dict[str, Any]:
    """Return one closet item by id."""
    with get_db() as connection:
        user = auth_service.require_user(connection, authorization)
        return item_service.get_item_by_id(connection, user["id"], item_id)


@router.post("/api/items")
def create_item(payload: ItemCreate, authorization: str | None = Header(default=None)) -> dict[str, Any]:
    """Create a closet item for the authenticated user."""
    with get_db() as connection:
        user = auth_service.require_user(connection, authorization)
        return item_service.create_item(connection, user["id"], payload)


@router.put("/api/items/{item_id}")
def update_item(
    item_id: str,
    payload: ItemUpdate,
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    """Update an authenticated user's closet item."""
    with get_db() as connection:
        user = auth_service.require_user(connection, authorization)
        return item_service.update_item(connection, user["id"], item_id, payload)


@router.delete("/api/items/{item_id}")
def delete_item(item_id: str, authorization: str | None = Header(default=None)) -> dict[str, bool]:
    """Delete a closet item owned by the authenticated user."""
    with get_db() as connection:
        user = auth_service.require_user(connection, authorization)
        return item_service.delete_item(connection, user["id"], item_id)


@router.post("/api/items/{item_id}/wear")
def mark_item_worn(item_id: str, authorization: str | None = Header(default=None)) -> dict[str, Any]:
    """Increment the wear count for an authenticated user's closet item."""
    with get_db() as connection:
        user = auth_service.require_user(connection, authorization)
        return item_service.mark_item_worn(connection, user["id"], item_id)


@router.post("/api/items/{item_id}/score")
def score_item(
    item_id: str,
    payload: ItemScorePayload,
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    """Store one supported companion score for an authenticated user's closet item."""
    with get_db() as connection:
        user = auth_service.require_user(connection, authorization)
        return item_service.score_item(connection, user["id"], item_id, payload.score)


@router.post("/api/items/{item_id}/sell")
def sell_item(
    item_id: str,
    payload: ItemSellPayload,
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    """Create or update the marketplace listing for an authenticated user's closet item."""
    with get_db() as connection:
        user = auth_service.require_user(connection, authorization)
        return item_service.sell_item(connection, user, item_id, payload)
