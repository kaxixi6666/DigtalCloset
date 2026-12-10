from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Header
from pydantic import BaseModel

from app.db import get_db
from app.services import auth_service


router = APIRouter(prefix="/api/auth")


class AuthPayload(BaseModel):
    username: str | None = None
    email: str
    password: str


class SendRegisterCodePayload(BaseModel):
    type: str
    email: str | None = None
    phone: str | None = None


class RegisterWithCodePayload(BaseModel):
    type: str
    email: str | None = None
    phone: str | None = None
    code: str
    password: str


class LoginWithCodePayload(BaseModel):
    type: str
    email: str | None = None
    phone: str | None = None
    code: str


@router.post("/login")
def login(payload: AuthPayload) -> dict[str, Any]:
    """Authenticate a user with email and password."""
    with get_db() as connection:
        return auth_service.login_user(connection, payload.email, payload.password)


@router.post("/logout")
def logout(authorization: str | None = Header(default=None)) -> dict[str, bool]:
    """Revoke the current session token."""
    with get_db() as connection:
        auth_service.revoke_session(connection, authorization)
    return {"ok": True}


@router.post("/register")
def register(payload: AuthPayload) -> dict[str, Any]:
    """Create a password-based user account without verification."""
    with get_db() as connection:
        return auth_service.register_user(connection, payload.username, payload.email, payload.password)


@router.post("/send-register-code")
def send_register_code(payload: SendRegisterCodePayload) -> dict[str, Any]:
    """Issue a verification code for email or phone registration."""
    with get_db() as connection:
        return auth_service.send_register_code(connection, payload.type, payload.email, payload.phone)


@router.post("/register-with-code")
def register_with_code(payload: RegisterWithCodePayload) -> dict[str, Any]:
    """Create a user account after consuming a valid registration code."""
    with get_db() as connection:
        return auth_service.register_user_with_code(
            connection,
            payload.type,
            payload.email,
            payload.phone,
            payload.code,
            payload.password,
        )


@router.post("/send-login-code")
def send_login_code(payload: SendRegisterCodePayload) -> dict[str, Any]:
    """Issue a verification code for an existing email or phone account."""
    with get_db() as connection:
        return auth_service.send_login_code(connection, payload.type, payload.email, payload.phone)


@router.post("/login-with-code")
def login_with_code(payload: LoginWithCodePayload) -> dict[str, Any]:
    """Authenticate a user after consuming a valid login code."""
    with get_db() as connection:
        return auth_service.login_user_with_code(connection, payload.type, payload.email, payload.phone, payload.code)
