from __future__ import annotations

import os
import re
import smtplib
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from hashlib import pbkdf2_hmac, sha256
from hmac import compare_digest
from secrets import token_bytes
from secrets import token_urlsafe
from secrets import randbelow
from typing import Any

from fastapi import HTTPException
from psycopg import Connection

from app.db import execute, fetch_one
from app.services.avatar_service import USER_COLUMNS, avatar_reference


VERIFICATION_CODE_TTL_SECONDS = 300


def smtp_email_enabled() -> bool:
    """Return whether all required SMTP environment variables are configured."""
    return bool(
        os.getenv("SMTP_HOST")
        and os.getenv("SMTP_PORT")
        and os.getenv("SMTP_USERNAME")
        and os.getenv("SMTP_PASSWORD")
        and os.getenv("SMTP_FROM_EMAIL")
    )


def smtp_timeout_seconds() -> int:
    """Return the SMTP socket timeout in seconds."""
    timeout_raw = os.getenv("SMTP_TIMEOUT_SECONDS", "20")
    try:
        timeout = int(timeout_raw)
    except ValueError as error:
        raise RuntimeError("SMTP_TIMEOUT_SECONDS must be an integer") from error
    if timeout <= 0:
        raise RuntimeError("SMTP_TIMEOUT_SECONDS must be greater than 0")
    return timeout


def send_verification_email(recipient: str, code: str, purpose: str) -> None:
    """Send a verification code by SMTP using the configured mail server."""
    host = os.getenv("SMTP_HOST")
    port_raw = os.getenv("SMTP_PORT")
    username = os.getenv("SMTP_USERNAME")
    password = os.getenv("SMTP_PASSWORD")
    from_email = os.getenv("SMTP_FROM_EMAIL")
    from_name = os.getenv("SMTP_FROM_NAME", "DigitalCloset")
    starttls_enabled = os.getenv("SMTP_STARTTLS", "true").lower() not in {"0", "false", "no"}
    timeout = smtp_timeout_seconds()

    if not all((host, port_raw, username, password, from_email)):
        raise RuntimeError("SMTP is not fully configured")

    try:
        port = int(port_raw)
    except ValueError as error:
        raise RuntimeError("SMTP_PORT must be an integer") from error

    message = EmailMessage()
    message["Subject"] = f"DigitalCloset {purpose.capitalize()} Verification Code"
    message["From"] = f"{from_name} <{from_email}>"
    message["To"] = recipient
    message.set_content(
        "\n".join(
            [
                "Your DigitalCloset verification code is below.",
                "",
                f"Code: {code}",
                "",
                f"This code expires in {VERIFICATION_CODE_TTL_SECONDS // 60} minutes.",
                "If you did not request this code, you can ignore this email.",
            ]
        )
    )

    try:
        with smtplib.SMTP(host, port, timeout=timeout) as smtp:
            try:
                smtp.ehlo()
            except Exception as error:
                raise RuntimeError(f"SMTP EHLO failed: {error}") from error
            if starttls_enabled:
                try:
                    smtp.starttls()
                    smtp.ehlo()
                except Exception as error:
                    raise RuntimeError(f"SMTP STARTTLS failed: {error}") from error
            try:
                smtp.login(username, password)
            except Exception as error:
                raise RuntimeError(f"SMTP login failed: {error}") from error
            try:
                smtp.send_message(message)
            except Exception as error:
                raise RuntimeError(f"SMTP send_message failed: {error}") from error
    except RuntimeError:
        raise
    except Exception as error:
        raise RuntimeError(f"SMTP connect failed: {error}") from error


def normalize_phone(phone: str) -> str:
    """Accept Japanese mobile numbers in domestic or international notation."""
    compact = re.sub(r"[\s()\-]", "", phone.strip())
    if not re.fullmatch(r"(?:0[789]0[0-9]{8}|(?:\+81|0081)[789]0[0-9]{8})", compact):
        raise HTTPException(status_code=400, detail="Invalid Japanese mobile phone number")
    # Canonicalize domestic and international notation to the same account key.
    if compact.startswith(("070", "080", "090")):
        return f"+81{compact[1:]}"
    return f"+81{compact[4:]}" if compact.startswith("0081") else compact


def build_phone_login_email(phone: str) -> str:
    """Build the synthetic email address used to store phone-based accounts."""
    normalized_digits = normalize_phone(phone).replace("+", "")
    return f"phone-{normalized_digits}@mock.local"


def resolve_verification_target(
    verification_type: str,
    email: str | None,
    phone: str | None,
) -> tuple[str, str | None, str | None]:
    """Resolve and validate the email or phone target for a verification flow."""
    if verification_type == "email":
        if not email or not email.strip():
            raise HTTPException(status_code=400, detail="Email is required")
        normalized_email = email.strip().lower()
        if not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", normalized_email):
            raise HTTPException(status_code=400, detail="Invalid email address")
        return normalized_email, normalized_email, None

    if verification_type == "phone":
        if not phone or not phone.strip():
            raise HTTPException(status_code=400, detail="Phone is required")
        normalized_phone = normalize_phone(phone)
        return normalized_phone, build_phone_login_email(normalized_phone), normalized_phone

    raise HTTPException(status_code=400, detail="Invalid verification type")


def build_auth_response(connection: Connection[Any], user: dict[str, Any]) -> dict[str, Any]:
    """Issue a verifiable session token; only its digest is stored."""
    token = token_urlsafe(32)
    execute(
        connection,
        "INSERT INTO auth_sessions (token_hash, user_id, expires_at) VALUES (%s, %s, %s)",
        (sha256(token.encode()).hexdigest(), user["id"], datetime.now(timezone.utc) + timedelta(days=30)),
    )
    return {
        "id": user["id"],
        "username": user["username"],
        "email": user["email"],
        "avatarUrl": avatar_reference(user),
        "token": token,
    }


def issue_verification_code(
    connection: Connection[Any],
    verification_type: str,
    target: str,
    purpose: str,
) -> dict[str, Any]:
    """Create a fresh verification code and deliver it through the configured channel."""
    mock_code = os.getenv("AUTH_MOCK_VERIFICATION_CODE", "").strip()
    if mock_code and not (len(mock_code) == 6 and mock_code.isascii() and mock_code.isdigit()):
        raise RuntimeError("AUTH_MOCK_VERIFICATION_CODE must contain exactly six ASCII digits")
    code = mock_code or f"{randbelow(1_000_000):06d}"
    expires_at = datetime.now(timezone.utc) + timedelta(seconds=VERIFICATION_CODE_TTL_SECONDS)
    now = datetime.now(timezone.utc)

    execute(
        connection,
        "UPDATE verification_codes SET used = TRUE WHERE target = %s AND type = %s AND used = FALSE",
        (target, verification_type),
    )
    execute(
        connection,
        """
        INSERT INTO verification_codes (target, type, code, expires_at, used, created_at)
        VALUES (%s, %s, %s, %s, FALSE, %s)
        """,
        (target, verification_type, code, expires_at, now),
    )

    if mock_code:
        # Explicit testing mode never contacts an email or SMS provider.
        return {
            "ok": True,
            "expiresIn": VERIFICATION_CODE_TTL_SECONDS,
            "delivery": "mock",
            "mockCode": mock_code,
        }

    if verification_type == "email":
        if smtp_email_enabled():
            try:
                send_verification_email(target, code, purpose)
            except Exception as error:
                print(f"[auth] failed to send {purpose} verification email: {type(error).__name__}")
                raise HTTPException(status_code=502, detail="Unable to send verification email") from error
            return {"ok": True, "expiresIn": VERIFICATION_CODE_TTL_SECONDS, "delivery": "smtp"}

        return {"ok": True, "expiresIn": VERIFICATION_CODE_TTL_SECONDS, "delivery": "log"}

    else:
        return {"ok": True, "expiresIn": VERIFICATION_CODE_TTL_SECONDS, "delivery": "mock"}


def consume_verification_code(
    connection: Connection[Any],
    verification_type: str,
    target: str,
    code: str,
) -> dict[str, Any]:
    """Validate the latest unused code for a target and mark it as consumed."""
    verification = fetch_one(
        connection,
        """
        SELECT id, target, type, code, expires_at, used, created_at
        FROM verification_codes
        WHERE target = %s AND type = %s AND used = FALSE
        ORDER BY created_at DESC
        LIMIT 1
        """,
        (target, verification_type),
    )
    if not verification or verification["code"] != code.strip():
        raise HTTPException(status_code=400, detail="Invalid verification code")

    expires_at = verification["expires_at"]
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="Verification code expired")

    execute(connection, "UPDATE verification_codes SET used = TRUE WHERE id = %s", (verification["id"],))
    return verification


def require_user(connection: Connection[Any], authorization: str | None) -> dict[str, Any]:
    """Resolve identity only from an unexpired bearer token."""
    scheme, separator, token = (authorization or "").partition(" ")
    if scheme.lower() != "bearer" or not separator or not token or len(token) > 256:
        raise HTTPException(status_code=401, detail="Invalid or expired session")
    user = fetch_one(
        connection,
        f"""SELECT {USER_COLUMNS} FROM users WHERE id = (
        SELECT user_id FROM auth_sessions WHERE token_hash = %s AND expires_at > %s)""",
        (sha256(token.encode()).hexdigest(), datetime.now(timezone.utc)),
    )
    if not user:
        raise HTTPException(status_code=401, detail="Invalid or expired session")
    return user


def revoke_session(connection: Connection[Any], authorization: str | None) -> None:
    """Delete only the presented, verified session."""
    require_user(connection, authorization)
    token = authorization.partition(" ")[2]
    execute(connection, "DELETE FROM auth_sessions WHERE token_hash = %s", (sha256(token.encode()).hexdigest(),))


PASSWORD_PREFIX = "pbkdf2_sha256$600000$"


def hash_password(password: str) -> str:
    salt = token_bytes(16)
    digest = pbkdf2_hmac("sha256", password.encode(), salt, 600_000)
    return f"{PASSWORD_PREFIX}{salt.hex()}${digest.hex()}"


def verify_password(password: str, stored: str) -> bool:
    if not stored.startswith("pbkdf2_sha256$"):
        # Legacy rows are upgraded only after successful authentication.
        return compare_digest(password.encode(), stored.encode())
    if not stored.startswith(PASSWORD_PREFIX):
        return False
    try:
        salt, digest = map(bytes.fromhex, stored[len(PASSWORD_PREFIX):].split("$"))
    except ValueError:
        return False
    return len(salt) == 16 and len(digest) == 32 and compare_digest(
        pbkdf2_hmac("sha256", password.encode(), salt, 600_000), digest
    )


def login_user(connection: Connection[Any], email: str, password: str) -> dict[str, Any]:
    user = fetch_one(connection, f"SELECT {USER_COLUMNS}, password FROM users WHERE email = %s FOR UPDATE", (email,))
    if not user or not verify_password(password, user["password"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    if not user["password"].startswith(PASSWORD_PREFIX):
        execute(connection, "UPDATE users SET password = %s WHERE id = %s",
                (hash_password(password), user["id"]))
    return build_auth_response(connection, user)


def register_user(
    connection: Connection[Any],
    username: str | None,
    email: str,
    password: str,
) -> dict[str, Any]:
    """Create a user and default settings row for an unused email address."""
    if not password.strip():
        raise HTTPException(status_code=400, detail="Password is required")
    resolved_username = username or email.split("@")[0]
    existing = fetch_one(connection, "SELECT id FROM users WHERE email = %s", (email,))
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    user = fetch_one(
        connection,
        """
        INSERT INTO users (username, email, password)
        VALUES (%s, %s, %s)
        RETURNING id, username, email, avatar_url
        """,
        (resolved_username, email, hash_password(password)),
    )
    execute(connection, "INSERT INTO settings (id, language) VALUES (%s, %s)", (user["id"], "en"))
    return {
        "id": user["id"],
        "username": user["username"],
        "email": user["email"],
        "avatarUrl": avatar_reference(user),
    }


def send_register_code(
    connection: Connection[Any],
    register_type: str,
    email: str | None,
    phone: str | None,
) -> dict[str, Any]:
    """Send a registration code after checking that the target is unused."""
    target, resolved_email, resolved_phone = resolve_verification_target(register_type, email, phone)

    if resolved_phone:
        existing = fetch_one(connection, "SELECT id FROM users WHERE phone = %s", (resolved_phone,))
        if existing:
            raise HTTPException(status_code=400, detail="Phone already registered")
    else:
        existing = fetch_one(connection, "SELECT id FROM users WHERE email = %s", (resolved_email,))
        if existing:
            raise HTTPException(status_code=400, detail="Email already registered")

    return issue_verification_code(connection, register_type, target, "register")


def register_user_with_code(
    connection: Connection[Any],
    register_type: str,
    email: str | None,
    phone: str | None,
    code: str,
    password: str,
) -> dict[str, Any]:
    """Register a user after validating a verification code."""
    if not password.strip():
        raise HTTPException(status_code=400, detail="Password is required")

    target, resolved_email, resolved_phone = resolve_verification_target(register_type, email, phone)
    consume_verification_code(connection, register_type, target, code)

    if resolved_phone:
        existing = fetch_one(connection, "SELECT id FROM users WHERE phone = %s", (resolved_phone,))
        if existing:
            raise HTTPException(status_code=400, detail="Phone already registered")
    result = register_user(connection, None, resolved_email, password)

    if resolved_phone:
        execute(connection, "UPDATE users SET phone = %s WHERE id = %s", (resolved_phone, result["id"]))
    return result


def send_login_code(
    connection: Connection[Any],
    login_type: str,
    email: str | None,
    phone: str | None,
) -> dict[str, Any]:
    """Send a login code only when the requested account already exists."""
    target, resolved_email, resolved_phone = resolve_verification_target(login_type, email, phone)

    if resolved_phone:
        existing = fetch_one(connection, "SELECT id FROM users WHERE phone = %s", (resolved_phone,))
        if not existing:
            raise HTTPException(status_code=404, detail="User not found")
    else:
        existing = fetch_one(connection, "SELECT id FROM users WHERE email = %s", (resolved_email,))
        if not existing:
            raise HTTPException(status_code=404, detail="User not found")

    return issue_verification_code(connection, login_type, target, "login")


def login_user_with_code(
    connection: Connection[Any],
    login_type: str,
    email: str | None,
    phone: str | None,
    code: str,
) -> dict[str, Any]:
    """Authenticate a user after validating a verification code."""
    target, resolved_email, resolved_phone = resolve_verification_target(login_type, email, phone)
    consume_verification_code(connection, login_type, target, code)

    if resolved_phone:
        user = fetch_one(connection, f"SELECT {USER_COLUMNS} FROM users WHERE phone = %s", (resolved_phone,))
    else:
        user = fetch_one(connection, f"SELECT {USER_COLUMNS} FROM users WHERE email = %s", (resolved_email,))

    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return build_auth_response(connection, user)
