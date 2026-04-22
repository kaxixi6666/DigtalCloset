from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Header
from pydantic import BaseModel

from app.db import get_db
from app.services import auth_service, profile_service


router = APIRouter()


class ProfileAvatarUpdate(BaseModel):
    avatar_url: str | None = None
    avatarUrl: str | None = None


class ProfileDetailsUpdate(BaseModel):
    username: str | None = None
    gender: str | None = None
    birthday: str | None = None
    address: str | None = None


@router.put("/api/profile/avatar")
def update_profile_avatar(
    payload: ProfileAvatarUpdate,
    x_closet_user_email: str | None = Header(default=None),
) -> dict[str, Any]:
    """Update the authenticated user's profile avatar URL."""
    avatar_url = payload.avatarUrl if payload.avatarUrl is not None else payload.avatar_url
    normalized_avatar_url = profile_service.normalize_avatar_url(avatar_url)
    with get_db() as connection:
        user = auth_service.require_user(connection, x_closet_user_email)
        return profile_service.update_profile_avatar(connection, user["id"], normalized_avatar_url)


@router.put("/api/profile")
def update_profile_details(
    payload: ProfileDetailsUpdate,
    x_closet_user_email: str | None = Header(default=None),
) -> dict[str, Any]:
    """Update editable profile fields for the authenticated user."""
    with get_db() as connection:
        user = auth_service.require_user(connection, x_closet_user_email)
        return profile_service.update_profile_details(
            connection,
            user["id"],
            payload.username,
            payload.gender,
            payload.birthday,
            payload.address,
        )
