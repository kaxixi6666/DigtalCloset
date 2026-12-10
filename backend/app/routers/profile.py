from __future__ import annotations

from typing import Any
import base64
import binascii

from fastapi import APIRouter, Header, HTTPException
from starlette.responses import Response
from pydantic import BaseModel

from app.db import get_db, fetch_one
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
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    """Update the authenticated user's profile avatar URL."""
    avatar_url = payload.avatarUrl if payload.avatarUrl is not None else payload.avatar_url
    normalized_avatar_url = profile_service.normalize_avatar_url(avatar_url)
    with get_db() as connection:
        user = auth_service.require_user(connection, authorization)
        return profile_service.update_profile_avatar(connection, user["id"], normalized_avatar_url)


@router.put("/api/profile")
def update_profile_details(
    payload: ProfileDetailsUpdate,
    authorization: str | None = Header(default=None),
) -> dict[str, Any]:
    """Update editable profile fields for the authenticated user."""
    with get_db() as connection:
        user = auth_service.require_user(connection, authorization)
        return profile_service.update_profile_details(
            connection,
            user["id"],
            payload.username,
            payload.gender,
            payload.birthday,
            payload.address,
        )


@router.get("/api/profile/{user_id}/avatar/{version}")
def get_profile_avatar(user_id: int, version: str, if_none_match: str | None = Header(default=None), authorization: str | None = Header(default=None)) -> Response:
    """Serve an avatar by its content fingerprint, independently of app JSON."""
    if len(version) != 32 or any(char not in "0123456789abcdef" for char in version):
        raise HTTPException(status_code=404, detail="Avatar not found")
    with get_db() as connection:
        user = auth_service.require_user(connection, authorization)
        if user["id"] != user_id:
            raise HTTPException(status_code=404, detail="Avatar not found")
        row = fetch_one(connection, "SELECT avatar_url FROM users WHERE id = %s AND md5(avatar_url) = %s", (user_id, version))
    if not row or not row["avatar_url"]:
        raise HTTPException(status_code=404, detail="Avatar not found")
    try:
        metadata, encoded = row["avatar_url"].split(",", 1)
        media_type = metadata.removeprefix("data:").removesuffix(";base64")
        if not metadata.endswith(";base64") or media_type not in {"image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"}:
            raise ValueError("Unsupported avatar")
        content = base64.b64decode(encoded, validate=True)
    except (ValueError, binascii.Error):
        raise HTTPException(status_code=404, detail="Avatar not found") from None
    headers = {"Cache-Control": "private, no-store", "ETag": f'"{version}"', "X-Content-Type-Options": "nosniff"}
    if if_none_match == headers["ETag"]:
        return Response(status_code=304, headers=headers)
    return Response(content=content, media_type=media_type, headers=headers)
