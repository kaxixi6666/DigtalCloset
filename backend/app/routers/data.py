"""Small authenticated reads used by individual app screens."""
from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Header, Query

from app.db import get_db
from app.services.auth_service import require_user
from app.services.bootstrap_service import (
    fetch_closet_page, fetch_marketplace_page, fetch_messages,
    fetch_outfits, fetch_profile_summary,
)

router = APIRouter(prefix="/api/data")


@router.get("/summary")
def summary(x_closet_user_email: str | None = Header(default=None)) -> dict[str, Any]:
    with get_db() as connection:
        user = require_user(connection, x_closet_user_email)
        return fetch_profile_summary(connection, user)


@router.get("/closet")
def closet_page(
    limit: int = Query(default=30, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    x_closet_user_email: str | None = Header(default=None),
) -> dict[str, Any]:
    with get_db() as connection:
        user = require_user(connection, x_closet_user_email)
        return fetch_closet_page(connection, user["id"], limit, offset)


@router.get("/marketplace")
def marketplace_page(
    limit: int = Query(default=30, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    x_closet_user_email: str | None = Header(default=None),
) -> dict[str, Any]:
    with get_db() as connection:
        user = require_user(connection, x_closet_user_email)
        return fetch_marketplace_page(connection, user["id"], limit, offset)


@router.get("/outfits")
def outfits(x_closet_user_email: str | None = Header(default=None)) -> list[dict[str, Any]]:
    with get_db() as connection:
        user = require_user(connection, x_closet_user_email)
        return fetch_outfits(connection, user["id"])


@router.get("/messages")
def messages(x_closet_user_email: str | None = Header(default=None)) -> list[dict[str, Any]]:
    with get_db() as connection:
        user = require_user(connection, x_closet_user_email)
        return fetch_messages(connection, user["id"])
