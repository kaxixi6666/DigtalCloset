from __future__ import annotations

from fastapi import APIRouter, Header
from pydantic import BaseModel

from app.db import get_db
from app.services import auth_service, settings_service


router = APIRouter()


class LanguageUpdate(BaseModel):
    language: str


@router.put("/api/settings/language")
def update_language(payload: LanguageUpdate, x_closet_user_email: str | None = Header(default=None)) -> dict[str, str]:
    """Update the authenticated user's language setting."""
    with get_db() as connection:
        user = auth_service.require_user(connection, x_closet_user_email)
        return settings_service.update_language(connection, user["id"], payload.language)
