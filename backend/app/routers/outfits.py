from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Header
from pydantic import BaseModel

from app.db import get_db
from app.services import auth_service, outfit_service


router = APIRouter()


class OutfitCreate(BaseModel):
    name: str
    item_ids: list[str]


@router.post("/api/outfits")
def create_outfit(payload: OutfitCreate, x_closet_user_email: str | None = Header(default=None)) -> dict[str, Any]:
    """Create an outfit for the authenticated user from the submitted item ids."""
    with get_db() as connection:
        user = auth_service.require_user(connection, x_closet_user_email)
        return outfit_service.create_outfit(connection, user["id"], payload.name, payload.item_ids)


@router.delete("/api/outfits/{outfit_id}")
def delete_outfit(outfit_id: str, x_closet_user_email: str | None = Header(default=None)) -> dict[str, bool]:
    """Delete one outfit owned by the authenticated user."""
    with get_db() as connection:
        user = auth_service.require_user(connection, x_closet_user_email)
        return outfit_service.delete_outfit(connection, user["id"], outfit_id)
