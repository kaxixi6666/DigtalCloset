from __future__ import annotations

from typing import Any

from fastapi import APIRouter
from pydantic import BaseModel

from app.db import get_db
from app.services import auth_service


router = APIRouter(prefix="/api/auth")


class AuthPayload(BaseModel):
    username: str | None = None
    email: str
    password: str


@router.post("/login")
def login(payload: AuthPayload) -> dict[str, Any]:
    with get_db() as connection:
        return auth_service.login_user(connection, payload.email, payload.password)


@router.post("/register")
def register(payload: AuthPayload) -> dict[str, Any]:
    with get_db() as connection:
        return auth_service.register_user(connection, payload.username, payload.email, payload.password)
