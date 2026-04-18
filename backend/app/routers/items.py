from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Header
from pydantic import BaseModel

from app.db import get_db
from app.services import auth_service, item_service


router = APIRouter()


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
def get_item(item_id: str) -> dict[str, Any]:
    with get_db() as connection:
        return item_service.get_item_by_id(connection, item_id)


@router.post("/api/items")
def create_item(payload: ItemCreate, x_closet_user_email: str | None = Header(default=None)) -> dict[str, Any]:
    with get_db() as connection:
        user = auth_service.require_user(connection, x_closet_user_email)
        return item_service.create_item(connection, user["id"], payload)


@router.put("/api/items/{item_id}")
def update_item(
    item_id: str,
    payload: ItemUpdate,
    x_closet_user_email: str | None = Header(default=None),
) -> dict[str, Any]:
    with get_db() as connection:
        user = auth_service.require_user(connection, x_closet_user_email)
        return item_service.update_item(connection, user["id"], item_id, payload)


@router.delete("/api/items/{item_id}")
def delete_item(item_id: str, x_closet_user_email: str | None = Header(default=None)) -> dict[str, bool]:
    with get_db() as connection:
        user = auth_service.require_user(connection, x_closet_user_email)
        return item_service.delete_item(connection, user["id"], item_id)


@router.post("/api/items/{item_id}/wear")
def mark_item_worn(item_id: str, x_closet_user_email: str | None = Header(default=None)) -> dict[str, Any]:
    with get_db() as connection:
        user = auth_service.require_user(connection, x_closet_user_email)
        return item_service.mark_item_worn(connection, user["id"], item_id)


@router.post("/api/items/{item_id}/score")
def score_item(
    item_id: str,
    payload: ItemScorePayload,
    x_closet_user_email: str | None = Header(default=None),
) -> dict[str, Any]:
    with get_db() as connection:
        user = auth_service.require_user(connection, x_closet_user_email)
        return item_service.score_item(connection, user["id"], item_id, payload.score)


@router.post("/api/items/{item_id}/sell")
def sell_item(
    item_id: str,
    payload: ItemSellPayload,
    x_closet_user_email: str | None = Header(default=None),
) -> dict[str, Any]:
    with get_db() as connection:
        user = auth_service.require_user(connection, x_closet_user_email)
        return item_service.sell_item(connection, user, item_id, payload)
