from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Header
from pydantic import BaseModel

from app.db import get_db
from app.services import auth_service, chat_service


router = APIRouter()


class MessageCreate(BaseModel):
    text: str
    sender: str


@router.post("/api/chat/messages")
def create_message(payload: MessageCreate, x_closet_user_email: str | None = Header(default=None)) -> dict[str, Any]:
    """Create a chat message for the authenticated user."""
    with get_db() as connection:
        user = auth_service.require_user(connection, x_closet_user_email)
        return chat_service.create_message(connection, user["id"], payload.text, payload.sender)
