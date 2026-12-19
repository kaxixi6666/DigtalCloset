"""Incremental Cloudflare API port. Mutating business routes are still pending."""
from __future__ import annotations

import base64
import binascii
import json
import struct
from datetime import datetime, timedelta, timezone
from hashlib import sha256
from hmac import compare_digest
import re
from secrets import randbelow, token_urlsafe
from urllib.parse import urlsplit
from uuid import uuid4

from fastapi import FastAPI, Header, HTTPException, Query, Request
from fastapi.responses import Response
from pydantic import BaseModel
from js import Response as JSResponse, Uint8Array
from workers import WorkerEntrypoint, asgi

from security import hash_password, js_object, verify_password

app = FastAPI(title="DigitalCloset Cloudflare staging")


class Default(WorkerEntrypoint):
    async def fetch(self, request):
        url = urlsplit(request.url)
        api = url.path == "/api" or url.path.startswith("/api/")
        # Only local Wrangler may serve plain HTTP. Never trust forwarding headers.
        if url.scheme != "https" and url.hostname not in {"127.0.0.1", "localhost", "::1"}:
            if (api or request.method not in {"GET", "HEAD"}
                    or request.headers.get("authorization") or request.headers.get("cookie")):
                return JSResponse.new(None, status=403, headers=js_object({"Cache-Control": "no-store"}))
            return JSResponse.redirect(url._replace(scheme="https").geturl(), 308)

        system_route = url.path in {"/healthz", "/docs", "/docs/oauth2-redirect", "/redoc", "/openapi.json"}
        if api or system_route or not hasattr(self.env, "ASSETS"):
            response = await asgi.fetch(app, request, self.env, self.ctx)
        else:
            asset = await self.env.ASSETS.fetch(request.js_object)
            response = asset.js_object
        if url.scheme == "https":
            # Asset responses have immutable headers. Forward the body as a stream.
            response = JSResponse.new(response.body, response)
            response.headers.set("Strict-Transport-Security", "max-age=31536000")
        return response


DEFAULT_ITEM_IMAGE = "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080"
MAX_IMAGE_BYTES = 2 * 1024 * 1024
MAX_USER_IMAGE_BYTES = 100 * 1024 * 1024
MAX_GLOBAL_IMAGE_BYTES = 8 * 1024 * 1024 * 1024
MAX_UPLOADS_PER_DAY = 20
PENDING_TIMEOUT = timedelta(minutes=10)  # far longer than any request can run
# Usage is derived from the rows that exist, so it cannot drift when a request dies.
USER_USAGE = ("(SELECT COALESCE(SUM(image_bytes), 0) FROM closet_items WHERE user_id = ?1) + "
              "(SELECT COALESCE(SUM(avatar_bytes), 0) FROM users WHERE id = ?1) + "
              "(SELECT COALESCE(SUM(bytes), 0) FROM pending_images WHERE user_id = ?1)")
GLOBAL_USAGE = ("(SELECT COALESCE(SUM(image_bytes), 0) FROM closet_items) + "
                "(SELECT COALESCE(SUM(avatar_bytes), 0) FROM users) + "
                "(SELECT COALESCE(SUM(bytes), 0) FROM pending_images)")
REFERENCED = ("(EXISTS (SELECT 1 FROM closet_items WHERE image_key = {0}) OR "
              "EXISTS (SELECT 1 FROM users WHERE avatar_key = {0}))")
VERIFICATION_CODE_TTL_SECONDS = 300
SUPPORTED_LANGUAGES = {"en", "zh", "ja"}  # "th" disabled
# Mock verification proves nothing about ownership, so it only serves reserved test domains.
MOCK_EMAIL_DOMAINS = ("@example.com", "@example.org", "@example.net", ".test", ".invalid", "@mock.local")


@app.middleware("http")
async def private_api_cache_control(request: Request, call_next):
    response = await call_next(request)
    if request.url.path.startswith("/api/"):
        response.headers["Cache-Control"] = "private, no-store"
    return response


def image_reference(key: str | None, url: str | None, kind: str, image_id: str) -> str:
    if key:
        version = key.rsplit("/", 1)[-1].split(".", 1)[0][:32]
        return f"/api/{kind}/{image_id}/image/{version}"
    return url or ""


def result_rows(result):
    rows = result.results
    return rows.to_py() if hasattr(rows, "to_py") else rows


def item_result(row) -> dict:
    return {"id": row.id, "name": row.name, "category": row.category,
            "color": row.color, "brand": row.brand,
            "image": image_reference(row.image_key, row.image_url, "items", row.id),
            "price": row.price, "currency": row.currency,
            "isFavorite": bool(row.is_favorite), "season": row.season,
            "purchaseDate": row.purchase_date, "wearCount": row.wear_count,
            "score": row.score}


def listing_result(row) -> dict:
    return {"id": row.id, "itemId": row.item_id, "ownerUserId": row.user_id,
            "name": row.name, "category": row.category, "color": row.color,
            "brand": row.brand,
            "image": image_reference(row.image_key, row.image_url, "marketplace", row.id),
            "price": row.price, "currency": row.currency, "seller": row.seller,
            "condition": row.condition_label, "distance": row.distance_label,
            "season": row.season, "isFavorite": bool(row.viewer_is_favorite),
            "isNearby": bool(row.is_nearby)}


def decode_image(value: str) -> tuple[bytes, str, str]:
    header, separator, encoded = value.partition(",")
    formats = {"data:image/jpeg;base64": ("image/jpeg", ".jpg"),
               "data:image/png;base64": ("image/png", ".png"),
               "data:image/webp;base64": ("image/webp", ".webp")}
    if not separator or header not in formats or len(encoded) > MAX_IMAGE_BYTES * 2:
        raise HTTPException(status_code=400, detail="Invalid image")
    try:
        data = base64.b64decode(encoded, validate=True)
    except (ValueError, binascii.Error):
        raise HTTPException(status_code=400, detail="Invalid image") from None
    if not data or len(data) > MAX_IMAGE_BYTES:
        raise HTTPException(status_code=413, detail="Image exceeds size limit")
    mime, extension = formats[header]
    valid = ((mime == "image/jpeg" and len(data) >= 10 and data.startswith(b"\xff\xd8\xff") and data.endswith(b"\xff\xd9")) or
             (mime == "image/png" and len(data) >= 33 and data.startswith(b"\x89PNG\r\n\x1a\n") and
              data[12:16] == b"IHDR" and 0 < struct.unpack(">I", data[16:20])[0] <= 4096 and
              0 < struct.unpack(">I", data[20:24])[0] <= 4096 and data.endswith(b"IEND\xaeB`\x82")) or
             (mime == "image/webp" and len(data) >= 20 and data.startswith(b"RIFF") and
              data[8:12] == b"WEBP" and struct.unpack("<I", data[4:8])[0] + 8 == len(data)))
    if not valid:
        raise HTTPException(status_code=400, detail="Invalid image")
    return data, mime, extension


def thumbnail_key(key: str) -> str:
    return key.replace("/images/", "/images-thumb/").replace("/avatars/", "/avatars-thumb/")


async def delete_image_objects(request: Request, key: str) -> None:
    bucket = request.scope["env"].IMAGES
    await bucket.delete(key)
    await bucket.delete(thumbnail_key(key))


def commit_upload(db, key: str | None):
    """Batch after the write that references a new object."""
    return db.prepare(f"DELETE FROM pending_images WHERE key = ?1 AND {REFERENCED.format('?1')}").bind(key)


def retire_image(db, key: str | None, user_id: int, size: int):
    """Batch after the write that stops referencing an object."""
    return db.prepare(
        "INSERT OR IGNORE INTO pending_images (key, user_id, bytes, created_at) "
        f"SELECT ?1, ?2, ?3, ?4 WHERE ?1 IS NOT NULL AND NOT {REFERENCED.format('?1')}"
    ).bind(key, user_id, size, datetime.now(timezone.utc).isoformat())


async def discard_pending(request: Request, key: str) -> None:
    """Remove an unreferenced object. On failure the row stays for a later sweep."""
    db = request.scope["env"].DB
    try:
        await delete_image_objects(request, key)
        await db.batch([
            db.prepare("DELETE FROM image_upload_events WHERE (user_id, uploaded_at) IN "
                       "(SELECT user_id, event_at FROM pending_images WHERE key = ?)").bind(key),
            db.prepare("DELETE FROM pending_images WHERE key = ?").bind(key),
        ])
    except Exception as error:
        print(f"[storage] cleanup postponed: {type(error).__name__}")


async def sweep_pending(request: Request) -> None:
    """Clean up after requests that died before finishing."""
    env = request.scope["env"]
    if not hasattr(env, "IMAGES"):
        return
    cutoff = (datetime.now(timezone.utc) - PENDING_TIMEOUT).isoformat()
    stale = result_rows(await env.DB.prepare(
        f"SELECT key FROM pending_images p WHERE created_at < ? AND NOT {REFERENCED.format('p.key')} LIMIT 5"
    ).bind(cutoff).all())
    for row in stale:
        await discard_pending(request, row["key"] if isinstance(row, dict) else row.key)


async def store_image(request: Request, value: str, user_id: int, kind: str,
                      thumbnail: str | None = None) -> tuple[str, int]:
    data, mime, extension = decode_image(value)
    thumb_data = thumb_mime = None
    if thumbnail:
        thumb_data, thumb_mime, _ = decode_image(thumbnail)
        if len(thumb_data) > 256 * 1024:
            raise HTTPException(status_code=413, detail="Thumbnail exceeds size limit")
    env = request.scope["env"]
    if not hasattr(env, "IMAGES"):
        raise HTTPException(status_code=503, detail="Image storage is not configured")
    uploaded_bytes = len(data) + (len(thumb_data) if thumb_data else 0)
    await sweep_pending(request)
    now = datetime.now(timezone.utc).isoformat()
    recent = (datetime.now(timezone.utc) - timedelta(days=1)).isoformat()
    key = f"u/{user_id}/{kind}/{uuid4().hex}/{sha256(data).hexdigest()}{extension}"
    # One transaction: the quota check, the pending record and the upload event.
    results = await env.DB.batch([
        env.DB.prepare(
            "INSERT INTO pending_images (key, user_id, bytes, created_at, event_at) "
            f"SELECT ?2, ?1, ?3, ?4, ?4 WHERE {USER_USAGE} + ?3 <= ?5 AND {GLOBAL_USAGE} + ?3 <= ?6 "
            "AND (SELECT COUNT(*) FROM image_upload_events WHERE user_id = ?1 AND uploaded_at >= ?7) < ?8 "
            "RETURNING key"
        ).bind(user_id, key, uploaded_bytes, now, MAX_USER_IMAGE_BYTES, MAX_GLOBAL_IMAGE_BYTES,
               recent, MAX_UPLOADS_PER_DAY),
        env.DB.prepare(
            "INSERT INTO image_upload_events (user_id, uploaded_at) "
            "SELECT ?1, ?2 WHERE EXISTS (SELECT 1 FROM pending_images WHERE key = ?3)"
        ).bind(user_id, now, key),
    ])
    if not result_rows(results[0]):
        events = await env.DB.prepare(
            "SELECT COUNT(*) AS n FROM image_upload_events WHERE user_id = ? AND uploaded_at >= ?"
        ).bind(user_id, recent).first()
        if events.n >= MAX_UPLOADS_PER_DAY:
            raise HTTPException(status_code=429, detail="Daily image upload limit reached")
        raise HTTPException(status_code=413, detail="Image storage limit reached")
    try:
        await env.IMAGES.put(key, Uint8Array.new(data), js_object({"httpMetadata": {"contentType": mime}}))
        if thumb_data:
            await env.IMAGES.put(thumbnail_key(key), Uint8Array.new(thumb_data),
                                 js_object({"httpMetadata": {"contentType": thumb_mime}}))
    except Exception:
        await discard_pending(request, key)
        raise
    return key, uploaded_bytes


async def authenticated_user(request: Request, authorization: str | None):
    scheme, separator, token = (authorization or "").partition(" ")
    if scheme.lower() != "bearer" or not separator or not token or len(token) > 256:
        raise HTTPException(status_code=401, detail="Invalid or expired session")
    user = await request.scope["env"].DB.prepare(
        """SELECT u.id, u.username, u.email, u.avatar_key, u.avatar_url, u.avatar_bytes,
        u.gender, u.birthday, u.address, u.membership_type,
        u.membership_started_at, u.membership_expires_at
        FROM users u JOIN auth_sessions s ON s.user_id = u.id
        WHERE s.token_hash = ? AND datetime(s.expires_at) > datetime('now')"""
    ).bind(sha256(token.encode()).hexdigest()).first()
    if not user:
        raise HTTPException(status_code=401, detail="Invalid or expired session")
    return user


def membership_result(user) -> dict:
    expires = datetime.fromisoformat(user.membership_expires_at) if user.membership_expires_at else None
    if expires and expires.tzinfo is None:
        expires = expires.replace(tzinfo=timezone.utc)
    plan = user.membership_type or "free"
    premium = plan in {"quarterly", "yearly"} and bool(expires and expires > datetime.now(timezone.utc))
    return {"plan": plan, "isPremium": premium, "status": "active" if premium else "inactive",
            "startedAt": user.membership_started_at, "expiresAt": user.membership_expires_at,
            "itemLimit": 300 if premium else 50, "photoLimitPerItem": 5 if premium else 1}


class PasswordLogin(BaseModel):
    email: str
    password: str


class PasswordRegister(PasswordLogin):
    username: str | None = None


@app.post("/api/auth/login")
async def password_login(payload: PasswordLogin, request: Request) -> dict:
    """Issue a D1-backed session only after checking the stored credentials."""
    if not payload.email or not payload.password:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    user = await request.scope["env"].DB.prepare(
        "SELECT id, username, email, password, avatar_key, avatar_url FROM users WHERE email = ?"
    ).bind(payload.email.strip().lower()).first()
    if not user:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    db = request.scope["env"].DB
    now = datetime.now(timezone.utc).isoformat()
    cutoff = (datetime.now(timezone.utc) - timedelta(minutes=15)).isoformat()
    attempts = await db.prepare(
        "INSERT INTO auth_login_limits (user_id, window_started_at, attempts) VALUES (?, ?, 1) "
        "ON CONFLICT(user_id) DO UPDATE SET "
        "attempts = CASE WHEN window_started_at < ? THEN 1 ELSE attempts + 1 END, "
        "window_started_at = CASE WHEN window_started_at < ? THEN ? ELSE window_started_at END "
        "RETURNING attempts"
    ).bind(user.id, now, cutoff, cutoff, now).first()
    if attempts.attempts > 10:
        raise HTTPException(status_code=429, detail="Too many login attempts")
    if not await verify_password(payload.password, user.password):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    await db.prepare("DELETE FROM auth_login_limits WHERE user_id = ?").bind(user.id).run()
    return await issue_session(db, user)


async def issue_session(db, user) -> dict:
    token = token_urlsafe(32)
    expires_at = (datetime.now(timezone.utc) + timedelta(days=30)).isoformat()
    await db.prepare(
        "INSERT INTO auth_sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)"
    ).bind(sha256(token.encode()).hexdigest(), user.id, expires_at).run()
    return {"id": user.id, "username": user.username, "email": user.email,
            "avatarUrl": image_reference(user.avatar_key, user.avatar_url, "profile", str(user.id)).replace("/image/", "/avatar/") or None,
            "token": token}


@app.post("/api/auth/register")
async def register(payload: PasswordRegister, request: Request) -> dict:
    """Create synthetic local test accounts until verified signup is configured."""
    email = payload.email.strip().lower()
    env = request.scope["env"]
    if getattr(env, "ALLOW_UNVERIFIED_REGISTRATION", "") != "local-testing-only" or not email.endswith("@example.invalid"):
        raise HTTPException(status_code=503, detail="Verified registration is not configured")
    if not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", email) or len(email) > 254 or len(payload.password) < 12 or len(payload.password) > 128:
        raise HTTPException(status_code=400, detail="Invalid registration details")
    username = (payload.username or "Closet").strip()
    if not username or len(username) > 80:
        raise HTTPException(status_code=400, detail="Invalid registration details")
    existing = await request.scope["env"].DB.prepare("SELECT id FROM users WHERE email = ?").bind(email).first()
    if existing:
        raise HTTPException(status_code=409, detail="Email already registered")
    password_hash = await hash_password(payload.password)
    db = request.scope["env"].DB
    user_id = randbelow(2**53 - 1) + 1
    await db.batch([
        db.prepare("INSERT INTO users (id, username, email, password) VALUES (?, ?, ?, ?)").bind(
            user_id, username, email, password_hash),
        db.prepare("INSERT INTO settings (id, language) VALUES (?, 'en')").bind(user_id),
    ])
    return await password_login(payload, request)


class VerificationRequest(BaseModel):
    type: str
    email: str | None = None
    phone: str | None = None


class LoginWithCode(VerificationRequest):
    code: str


class RegisterWithCode(LoginWithCode):
    password: str


def mock_code(request: Request) -> str:
    """Only mock delivery exists here; without it the code flows stay closed."""
    code = str(getattr(request.scope["env"], "AUTH_MOCK_VERIFICATION_CODE", "") or "").strip()
    if not re.fullmatch(r"[0-9]{6}", code):
        raise HTTPException(status_code=503, detail="Verification delivery is not configured")
    return code


def normalize_phone(phone: str) -> str:
    """Accept Japanese mobile numbers in domestic or international notation."""
    compact = re.sub(r"[\s()\-]", "", phone.strip())
    if not re.fullmatch(r"(?:0[789]0[0-9]{8}|(?:\+81|0081)[789]0[0-9]{8})", compact):
        raise HTTPException(status_code=400, detail="Invalid Japanese mobile phone number")
    if compact.startswith(("070", "080", "090")):
        return f"+81{compact[1:]}"
    return f"+81{compact[4:]}" if compact.startswith("0081") else compact


def verification_target(request: Request, payload: VerificationRequest) -> tuple[str, str, str | None]:
    """Return (code target, account email, phone)."""
    if payload.type == "email":
        email = (payload.email or "").strip().lower()
        if len(email) > 254 or not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", email):
            raise HTTPException(status_code=400, detail="Invalid email address")
        allowed = str(getattr(request.scope["env"], "MOCK_ALLOWED_EMAILS", "") or "").lower()
        if not email.endswith(MOCK_EMAIL_DOMAINS) and email not in [entry.strip() for entry in allowed.split(",")]:
            raise HTTPException(status_code=403, detail="Use a test address such as name@example.com")
        return email, email, None
    if payload.type == "phone":
        phone = normalize_phone(payload.phone or "")
        return phone, f"phone-{phone[1:]}@mock.local", phone
    raise HTTPException(status_code=400, detail="Invalid verification type")


async def find_account(db, email: str, phone: str | None):
    column, value = ("phone", phone) if phone else ("email", email)
    return await db.prepare(
        f"SELECT id, username, email, avatar_key, avatar_url FROM users WHERE {column} = ?"
    ).bind(value).first()


async def issue_code(request: Request, kind: str, target: str) -> dict:
    code = mock_code(request)
    db = request.scope["env"].DB
    now = datetime.now(timezone.utc)
    await db.batch([
        db.prepare("DELETE FROM verification_codes WHERE target = ? AND type = ?").bind(target, kind),
        db.prepare("INSERT INTO verification_codes (target, type, code, expires_at, created_at) VALUES (?, ?, ?, ?, ?)").bind(
            target, kind, code, (now + timedelta(seconds=VERIFICATION_CODE_TTL_SECONDS)).isoformat(), now.isoformat()),
    ])
    return {"ok": True, "expiresIn": VERIFICATION_CODE_TTL_SECONDS, "delivery": "mock", "mockCode": code}


async def consume_code(request: Request, kind: str, target: str, code: str) -> None:
    mock_code(request)
    used = await request.scope["env"].DB.prepare(
        "UPDATE verification_codes SET used = 1 WHERE target = ? AND type = ? AND code = ? "
        "AND used = 0 AND expires_at > ? RETURNING id"
    ).bind(target, kind, code.strip(), datetime.now(timezone.utc).isoformat()).first()
    if not used:
        raise HTTPException(status_code=400, detail="Invalid verification code")


@app.post("/api/auth/send-register-code")
async def send_register_code(payload: VerificationRequest, request: Request) -> dict:
    mock_code(request)
    target, email, phone = verification_target(request, payload)
    if await find_account(request.scope["env"].DB, email, phone):
        raise HTTPException(status_code=400, detail="Phone already registered" if phone else "Email already registered")
    return await issue_code(request, payload.type, target)


@app.post("/api/auth/register-with-code")
async def register_with_code(payload: RegisterWithCode, request: Request) -> dict:
    mock_code(request)
    target, email, phone = verification_target(request, payload)
    if not payload.password.strip() or not 8 <= len(payload.password) <= 128:
        raise HTTPException(status_code=400, detail="Password must be 8-128 characters")
    await consume_code(request, payload.type, target, payload.code)
    db = request.scope["env"].DB
    if await find_account(db, email, phone):
        raise HTTPException(status_code=400, detail="Phone already registered" if phone else "Email already registered")
    username = email.split("@")[0][:80]
    user_id = randbelow(2**53 - 1) + 1
    await db.batch([
        db.prepare("INSERT INTO users (id, username, email, phone, password) VALUES (?, ?, ?, ?, ?)").bind(
            user_id, username, email, phone, await hash_password(payload.password)),
        db.prepare("INSERT INTO settings (id, language) VALUES (?, 'en')").bind(user_id),
    ])
    return {"id": user_id, "username": username, "email": email, "avatarUrl": None}


@app.post("/api/auth/send-login-code")
async def send_login_code(payload: VerificationRequest, request: Request) -> dict:
    mock_code(request)
    target, email, phone = verification_target(request, payload)
    if not await find_account(request.scope["env"].DB, email, phone):
        raise HTTPException(status_code=404, detail="User not found")
    return await issue_code(request, payload.type, target)


@app.post("/api/auth/login-with-code")
async def login_with_code(payload: LoginWithCode, request: Request) -> dict:
    mock_code(request)
    target, email, phone = verification_target(request, payload)
    await consume_code(request, payload.type, target, payload.code)
    db = request.scope["env"].DB
    user = await find_account(db, email, phone)
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return await issue_session(db, user)


@app.post("/api/auth/logout")
async def logout(request: Request, authorization: str | None = Header(default=None)) -> dict[str, bool]:
    await authenticated_user(request, authorization)
    token = authorization.partition(" ")[2]
    await request.scope["env"].DB.prepare(
        "DELETE FROM auth_sessions WHERE token_hash = ?"
    ).bind(sha256(token.encode()).hexdigest()).run()
    return {"ok": True}


@app.get("/healthz")
async def healthz() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/_probe/d1")
async def d1_probe(request: Request) -> dict[str, bool]:
    """Only check a local/staging D1 binding, without returning table data."""
    env = request.scope["env"]
    result = await env.DB.prepare("SELECT 1 AS ok").first()
    return {"ok": bool(result and result.ok == 1)}


@app.get("/api/data/summary")
async def summary(request: Request, authorization: str | None = Header(default=None)) -> dict:
    user = await authenticated_user(request, authorization)
    counts = await request.scope["env"].DB.prepare(
        """SELECT
        (SELECT COUNT(*) FROM closet_items WHERE user_id = ?) AS total_items,
        (SELECT COUNT(*) FROM marketplace_listings WHERE user_id = ?) AS listings,
        (SELECT COUNT(*) FROM closet_items WHERE user_id = ? AND is_favorite = 1) +
        (SELECT COUNT(*) FROM marketplace_favorites WHERE user_id = ?) AS favorites,
        (SELECT language FROM settings WHERE id = ?) AS language"""
    ).bind(user.id, user.id, user.id, user.id, user.id).first()
    return {
        "items": [], "marketplaceItems": [], "outfits": [], "messages": [],
        "profile": {
            "id": user.id, "username": user.username, "email": user.email,
            "avatarUrl": image_reference(user.avatar_key, user.avatar_url, "profile", str(user.id)).replace("/image/", "/avatar/") or None,
            "gender": user.gender, "birthday": user.birthday, "address": user.address,
            "totalItems": counts.total_items, "listings": counts.listings, "favorites": counts.favorites,
        },
        "settings": {"language": counts.language if counts.language in SUPPORTED_LANGUAGES else "en"},
        "membership": membership_result(user),
    }


@app.get("/api/membership/me")
async def membership_me(request: Request,
                        authorization: str | None = Header(default=None)) -> dict:
    user = await authenticated_user(request, authorization)
    return membership_result(user)


@app.get("/api/storage/me")
async def storage_me(request: Request,
                     authorization: str | None = Header(default=None)) -> dict[str, int]:
    user = await authenticated_user(request, authorization)
    await sweep_pending(request)
    usage = await request.scope["env"].DB.prepare(
        f"SELECT {USER_USAGE} AS used_bytes, "
        "(SELECT COUNT(*) FROM image_upload_events WHERE user_id = ?1 AND uploaded_at >= ?2) AS uploads_last_day"
    ).bind(user.id, (datetime.now(timezone.utc) - timedelta(days=1)).isoformat()).first()
    return {"usedBytes": usage.used_bytes, "limitBytes": MAX_USER_IMAGE_BYTES,
            "uploadsLastDay": usage.uploads_last_day, "uploadLimitPerDay": MAX_UPLOADS_PER_DAY}


@app.get("/api/data/closet")
async def closet_page(request: Request, limit: int = Query(default=30, ge=1, le=100),
                      offset: int = Query(default=0, ge=0), authorization: str | None = Header(default=None)) -> dict:
    user = await authenticated_user(request, authorization)
    result = await request.scope["env"].DB.prepare(
        """SELECT id, name, category, color, brand, image_key, image_url, price, currency,
        is_favorite, season, purchase_date, wear_count, score FROM closet_items
        WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?"""
    ).bind(user.id, limit + 1, offset).all()
    rows = result_rows(result)
    return {"items": [{
        "id": row["id"], "name": row["name"], "category": row["category"],
        "color": row["color"], "brand": row["brand"],
        "image": image_reference(row["image_key"], row["image_url"], "items", row["id"]),
        "price": row["price"], "currency": row["currency"],
        "isFavorite": bool(row["is_favorite"]), "season": row["season"],
        "purchaseDate": row["purchase_date"], "wearCount": row["wear_count"], "score": row["score"],
    } for row in rows[:limit]], "hasMore": len(rows) > limit}


class ItemCreate(BaseModel):
    name: str
    category: str
    color: str
    season: str
    purchase_date: str
    price: float
    currency: str
    image: str | None = None
    thumbnail: str | None = None


class ItemUpdate(ItemCreate):
    wear_count: int | None = None


def validate_item(payload: ItemCreate) -> None:
    if (len(payload.name) > 120 or len(payload.category) > 80 or
        len(payload.color) > 80 or
        len(payload.season) > 80 or len(payload.purchase_date) > 32 or
        not 0 <= payload.price <= 100_000_000 or not payload.currency.strip() or len(payload.currency) > 8):
        raise HTTPException(status_code=400, detail="Invalid item")


@app.get("/api/items/{item_id}")
async def get_item(item_id: str, request: Request,
                   authorization: str | None = Header(default=None)) -> dict:
    user = await authenticated_user(request, authorization)
    row = await request.scope["env"].DB.prepare(
        "SELECT * FROM closet_items WHERE id = ? AND user_id = ?"
    ).bind(item_id, user.id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Item not found")
    return item_result(row)


@app.post("/api/items")
async def create_item(payload: ItemCreate, request: Request,
                      authorization: str | None = Header(default=None)) -> dict:
    user = await authenticated_user(request, authorization)
    validate_item(payload)
    db = request.scope["env"].DB
    membership = membership_result(user)
    item_limit = membership["itemLimit"]
    count = await db.prepare("SELECT COUNT(*) AS n FROM closet_items WHERE user_id = ?").bind(user.id).first()
    if count.n >= item_limit:
        raise HTTPException(status_code=429, detail="Item limit reached")
    image_key = None
    image_url = DEFAULT_ITEM_IMAGE
    image_bytes = 0
    if payload.image and payload.image.startswith("data:"):
        image_key, image_bytes = await store_image(request, payload.image, user.id, "images", payload.thumbnail)
        image_url = None
    elif payload.image:
        if not payload.image.startswith("https://") or len(payload.image) > 2048:
            raise HTTPException(status_code=400, detail="Invalid image")
        image_url = payload.image
    item_id = uuid4().hex[:8]
    now = datetime.now(timezone.utc).isoformat()
    try:
        await db.batch([
            db.prepare(
                "INSERT INTO closet_items (id,user_id,name,category,color,brand,image_key,image_url,image_bytes,price,currency,is_favorite,season,purchase_date,wear_count,score,created_at) "
                "SELECT ?,?,?,?,?,?,?,?,?,?,?,0,?,?,0,NULL,? WHERE (SELECT COUNT(*) FROM closet_items WHERE user_id = ?) < ?"
            ).bind(item_id, user.id, payload.name.strip(), payload.category, payload.color, None,
                   image_key, image_url, image_bytes, payload.price, payload.currency, payload.season,
                   payload.purchase_date, now, user.id, item_limit),
            commit_upload(db, image_key),
        ])
        row = await db.prepare("SELECT * FROM closet_items WHERE id = ? AND user_id = ?").bind(item_id, user.id).first()
        if not row:
            raise HTTPException(status_code=429, detail="Item limit reached")
    except Exception:
        if image_key:
            await discard_pending(request, image_key)
        raise
    return item_result(row)


@app.delete("/api/items/{item_id}")
async def delete_item(item_id: str, request: Request,
                      authorization: str | None = Header(default=None)) -> dict[str, bool]:
    user = await authenticated_user(request, authorization)
    db = request.scope["env"].DB
    results = await db.batch([
        db.prepare(
            "INSERT OR IGNORE INTO pending_images (key, user_id, bytes, created_at) "
            "SELECT image_key, user_id, image_bytes, ? FROM closet_items "
            "WHERE id = ? AND user_id = ? AND image_key IS NOT NULL"
        ).bind(datetime.now(timezone.utc).isoformat(), item_id, user.id),
        db.prepare("DELETE FROM marketplace_listings WHERE item_id = ? AND user_id = ?").bind(item_id, user.id),
        db.prepare("DELETE FROM closet_items WHERE id = ? AND user_id = ? RETURNING image_key").bind(item_id, user.id),
    ])
    for row in result_rows(results[2]):
        key = row["image_key"] if isinstance(row, dict) else row.image_key
        if key and hasattr(request.scope["env"], "IMAGES"):
            await discard_pending(request, key)
    return {"ok": True}


@app.put("/api/items/{item_id}")
async def update_item(item_id: str, payload: ItemUpdate, request: Request,
                      authorization: str | None = Header(default=None)) -> dict:
    user = await authenticated_user(request, authorization)
    validate_item(payload)
    db = request.scope["env"].DB
    current = await db.prepare("SELECT * FROM closet_items WHERE id = ? AND user_id = ?").bind(item_id, user.id).first()
    if not current:
        raise HTTPException(status_code=404, detail="Item not found")
    if payload.wear_count is not None and payload.wear_count < 0:
        raise HTTPException(status_code=400, detail="Invalid wear count")
    image_key, image_url, image_bytes = current.image_key, current.image_url, current.image_bytes
    old_key = image_key
    if payload.image and payload.image.startswith("data:"):
        image_key, image_bytes = await store_image(request, payload.image, user.id, "images", payload.thumbnail)
        image_url = None
    elif payload.image and payload.image != image_reference(current.image_key, current.image_url, "items", item_id):
        if not payload.image.startswith("https://") or len(payload.image) > 2048:
            raise HTTPException(status_code=400, detail="Invalid image")
        image_key, image_url, image_bytes = None, payload.image, 0
    try:
        results = await db.batch([
            db.prepare("UPDATE closet_items SET name=?,category=?,color=?,image_key=?,image_url=?,image_bytes=?,price=?,currency=?,season=?,purchase_date=?,wear_count=? WHERE id=? AND user_id=? AND image_key IS ? RETURNING id").bind(
                payload.name.strip(), payload.category, payload.color, image_key, image_url, image_bytes,
                payload.price, payload.currency, payload.season, payload.purchase_date,
                payload.wear_count if payload.wear_count is not None else current.wear_count,
                item_id, user.id, old_key),
            db.prepare("UPDATE marketplace_listings SET name=?,category=?,color=?,image_key=?,image_url=?,season=? WHERE item_id=? AND user_id=? "
                       "AND EXISTS (SELECT 1 FROM closet_items WHERE id=? AND image_key IS ?)").bind(
                payload.name.strip(), payload.category, payload.color, image_key, image_url,
                payload.season, item_id, user.id, item_id, image_key),
            commit_upload(db, image_key),
            retire_image(db, old_key, user.id, current.image_bytes),
        ])
        if not result_rows(results[0]):
            raise HTTPException(status_code=409, detail="Item changed, please reload")
    except Exception:
        if image_key and image_key != old_key:
            await discard_pending(request, image_key)
        raise
    if old_key and old_key != image_key:
        await discard_pending(request, old_key)
    row = await db.prepare("SELECT * FROM closet_items WHERE id = ? AND user_id = ?").bind(item_id, user.id).first()
    return item_result(row)


@app.post("/api/items/{item_id}/wear")
async def mark_item_worn(item_id: str, request: Request,
                         authorization: str | None = Header(default=None)) -> dict:
    user = await authenticated_user(request, authorization)
    row = await request.scope["env"].DB.prepare(
        "UPDATE closet_items SET wear_count = wear_count + 1 WHERE id = ? AND user_id = ? RETURNING *"
    ).bind(item_id, user.id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Item not found")
    return item_result(row)


class ScorePayload(BaseModel):
    score: int


@app.post("/api/items/{item_id}/score")
async def score_item(item_id: str, payload: ScorePayload, request: Request,
                     authorization: str | None = Header(default=None)) -> dict:
    user = await authenticated_user(request, authorization)
    if payload.score not in {0, 30, 60, 80, 100}:
        raise HTTPException(status_code=400, detail="Unsupported score")
    row = await request.scope["env"].DB.prepare(
        "UPDATE closet_items SET score = ? WHERE id = ? AND user_id = ? RETURNING *"
    ).bind(payload.score, item_id, user.id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Item not found")
    return item_result(row)


@app.get("/api/data/marketplace")
async def marketplace_page(request: Request, limit: int = Query(default=30, ge=1, le=100),
                           offset: int = Query(default=0, ge=0), authorization: str | None = Header(default=None)) -> dict:
    user = await authenticated_user(request, authorization)
    result = await request.scope["env"].DB.prepare(
        """SELECT l.id, l.item_id, l.user_id, l.name, l.category, l.color, l.brand,
        l.image_key, l.image_url, l.price, l.currency, l.seller, l.condition_label,
        l.distance_label, l.season, l.is_nearby,
        (mf.user_id IS NOT NULL) AS viewer_is_favorite
        FROM marketplace_listings l LEFT JOIN marketplace_favorites mf
        ON mf.listing_id = l.id AND mf.user_id = ?
        ORDER BY l.created_at DESC, l.id DESC LIMIT ? OFFSET ?"""
    ).bind(user.id, limit + 1, offset).all()
    rows = result_rows(result)
    return {"items": [{
        "id": row["id"], "itemId": row["item_id"], "ownerUserId": row["user_id"],
        "name": row["name"], "category": row["category"], "color": row["color"],
        "brand": row["brand"],
        "image": image_reference(row["image_key"], row["image_url"], "marketplace", row["id"]),
        "price": row["price"], "currency": row["currency"], "seller": row["seller"],
        "condition": row["condition_label"], "distance": row["distance_label"],
        "season": row["season"], "isFavorite": bool(row["viewer_is_favorite"]),
        "isNearby": bool(row["is_nearby"]),
    } for row in rows[:limit]], "hasMore": len(rows) > limit}


async def listing_for_user(db, listing_id: str, user_id: int):
    row = await db.prepare(
        "SELECT l.*, (mf.user_id IS NOT NULL) AS viewer_is_favorite, "
        "COALESCE(i.purchase_date, '') AS purchase_date, COALESCE(i.wear_count, 0) AS wear_count "
        "FROM marketplace_listings l LEFT JOIN closet_items i ON i.id = l.item_id "
        "LEFT JOIN marketplace_favorites mf ON mf.listing_id = l.id AND mf.user_id = ? "
        "WHERE l.id = ?"
    ).bind(user_id, listing_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Listing not found")
    return row


class SellPayload(BaseModel):
    price: float
    currency: str


@app.post("/api/items/{item_id}/sell")
async def sell_item(item_id: str, payload: SellPayload, request: Request,
                    authorization: str | None = Header(default=None)) -> dict:
    user = await authenticated_user(request, authorization)
    if not 0 <= payload.price <= 100_000_000 or not payload.currency.strip() or len(payload.currency) > 8:
        raise HTTPException(status_code=400, detail="Invalid listing")
    db = request.scope["env"].DB
    item = await db.prepare("SELECT * FROM closet_items WHERE id = ? AND user_id = ?").bind(item_id, user.id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Item not found")
    existing = await db.prepare("SELECT id FROM marketplace_listings WHERE item_id = ? AND user_id = ?").bind(item_id, user.id).first()
    if existing:
        listing_id = existing.id
        await db.prepare("UPDATE marketplace_listings SET price = ?, currency = ?, seller = ? WHERE id = ? AND user_id = ?").bind(
            payload.price, payload.currency, user.username, listing_id, user.id
        ).run()
    else:
        listing_id = "m_" + uuid4().hex[:8]
        await db.prepare(
            "INSERT INTO marketplace_listings (id,user_id,item_id,name,category,color,brand,image_key,image_url,price,currency,seller,condition_label,distance_label,season,is_favorite,is_nearby,created_at) "
            "VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,0,1,?)"
        ).bind(listing_id, user.id, item_id, item.name, item.category, item.color, item.brand,
               item.image_key, item.image_url, payload.price, payload.currency, user.username,
               "Good", "0.8 km", item.season, datetime.now(timezone.utc).isoformat()).run()
    return listing_result(await listing_for_user(db, listing_id, user.id))


@app.get("/api/marketplace/{listing_id}")
async def get_marketplace_listing(listing_id: str, request: Request,
                                  authorization: str | None = Header(default=None)) -> dict:
    user = await authenticated_user(request, authorization)
    listing = await listing_for_user(request.scope["env"].DB, listing_id, user.id)
    result = listing_result(listing)
    result.update({"purchaseDate": listing.purchase_date, "wearCount": listing.wear_count})
    return result


@app.post("/api/marketplace/{listing_id}/favorite")
async def toggle_marketplace_favorite(listing_id: str, request: Request,
                                      authorization: str | None = Header(default=None)) -> dict:
    user = await authenticated_user(request, authorization)
    db = request.scope["env"].DB
    listing = await listing_for_user(db, listing_id, user.id)
    if listing.viewer_is_favorite:
        await db.prepare("DELETE FROM marketplace_favorites WHERE user_id = ? AND listing_id = ?").bind(user.id, listing_id).run()
    else:
        await db.prepare("INSERT INTO marketplace_favorites (user_id, listing_id, created_at) VALUES (?, ?, ?)").bind(
            user.id, listing_id, datetime.now(timezone.utc).isoformat()).run()
    return listing_result(await listing_for_user(db, listing_id, user.id))


def marketplace_message(row) -> dict:
    return {"id": str(row["id"]), "listingId": row["listing_id"], "authorUserId": row["user_id"],
            "authorName": row["username"], "text": row["text"], "createdAt": row["created_at"]}


@app.get("/api/marketplace/{listing_id}/messages")
async def get_marketplace_messages(listing_id: str, request: Request,
                                   authorization: str | None = Header(default=None)) -> list[dict]:
    user = await authenticated_user(request, authorization)
    db = request.scope["env"].DB
    await listing_for_user(db, listing_id, user.id)
    rows = result_rows(await db.prepare(
        "SELECT m.*, u.username FROM marketplace_messages m JOIN users u ON u.id = m.user_id "
        "WHERE m.listing_id = ? ORDER BY m.id ASC"
    ).bind(listing_id).all())
    return [marketplace_message(row) for row in rows]


class MarketplaceMessageCreate(BaseModel):
    text: str


@app.post("/api/marketplace/{listing_id}/messages")
async def create_marketplace_message(listing_id: str, payload: MarketplaceMessageCreate,
                                     request: Request, authorization: str | None = Header(default=None)) -> dict:
    user = await authenticated_user(request, authorization)
    text = payload.text.strip()
    if not text or len(text) > 4000:
        raise HTTPException(status_code=400, detail="Invalid message")
    db = request.scope["env"].DB
    await listing_for_user(db, listing_id, user.id)
    now = datetime.now(timezone.utc).isoformat()
    row = await db.prepare(
        "INSERT INTO marketplace_messages (listing_id,user_id,text,created_at) VALUES (?,?,?,?) RETURNING id"
    ).bind(listing_id, user.id, text, now).first()
    return {"id": str(row.id), "listingId": listing_id, "authorUserId": user.id,
            "authorName": user.username, "text": text, "createdAt": now}


@app.get("/api/data/outfits")
async def outfits(request: Request, authorization: str | None = Header(default=None)) -> list[dict]:
    user = await authenticated_user(request, authorization)
    env = request.scope["env"]
    outfit_rows = result_rows(await env.DB.prepare(
        "SELECT id, name, created_date FROM outfits WHERE user_id = ? ORDER BY created_at DESC"
    ).bind(user.id).all())
    if not outfit_rows:
        return []
    members = result_rows(await env.DB.prepare(
        """SELECT oi.outfit_id, oi.item_id FROM outfit_items oi
        JOIN outfits o ON o.id = oi.outfit_id WHERE o.user_id = ? ORDER BY oi.id ASC"""
    ).bind(user.id).all())
    by_outfit: dict[str, list[str]] = {}
    for member in members:
        by_outfit.setdefault(member["outfit_id"], []).append(member["item_id"])
    return [{"id": row["id"], "name": row["name"], "itemIds": by_outfit.get(row["id"], []),
             "createdDate": row["created_date"]} for row in outfit_rows]


@app.get("/api/data/messages")
async def messages(request: Request, authorization: str | None = Header(default=None)) -> list[dict]:
    user = await authenticated_user(request, authorization)
    rows = result_rows(await request.scope["env"].DB.prepare("""
        SELECT m.id AS mid, m.text, m.sender, m.created_at, i.id, i.name, i.image_key, i.image_url
        FROM chat_messages m LEFT JOIN stylist_picks p ON p.message_id=m.id
        LEFT JOIN closet_items i ON i.id=p.item_id AND i.user_id=m.user_id
        WHERE m.user_id=? ORDER BY m.id
    """).bind(user.id).all())
    history = {}
    for row in rows:
        mid = str(row["mid"])
        message = history.setdefault(mid, {"id": mid, "text": row["text"], "sender": row["sender"],
                                           "createdAt": row["created_at"]})
        if row["id"]:
            message.setdefault("picks", []).append(pick_preview(row))
    return list(history.values())


@app.get("/api/bootstrap")
async def legacy_bootstrap(request: Request,
                           authorization: str | None = Header(default=None)) -> dict:
    """Preserve the legacy full-data contract for older clients only."""
    await authenticated_user(request, authorization)
    data = await summary(request, authorization)
    closet = await closet_page(request, limit=100, offset=0, authorization=authorization)
    market = await marketplace_page(request, limit=100, offset=0, authorization=authorization)
    data["items"] = closet["items"]
    data["marketplaceItems"] = market["items"]
    offset = 100
    while closet["hasMore"]:
        closet = await closet_page(request, limit=100, offset=offset, authorization=authorization)
        data["items"].extend(closet["items"])
        offset += 100
    offset = 100
    while market["hasMore"]:
        market = await marketplace_page(request, limit=100, offset=offset, authorization=authorization)
        data["marketplaceItems"].extend(market["items"])
        offset += 100
    data["outfits"] = await outfits(request, authorization)
    data["messages"] = await messages(request, authorization)
    return data


class LanguageUpdate(BaseModel):
    language: str


@app.put("/api/settings/language")
async def update_language(payload: LanguageUpdate, request: Request,
                          authorization: str | None = Header(default=None)) -> dict[str, str]:
    user = await authenticated_user(request, authorization)
    if payload.language not in SUPPORTED_LANGUAGES:
        raise HTTPException(status_code=400, detail="Unsupported language")
    await request.scope["env"].DB.prepare(
        "INSERT INTO settings (id, language) VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET language = excluded.language"
    ).bind(user.id, payload.language).run()
    return {"language": payload.language}


class StylistRequest(BaseModel):
    text: str
    language: str


# Reserve before inference in one serialized D1 write, never a read followed by a write.
# 60 calls x (<= 4 KiB of messages + template overhead, 768 generated tokens).
RESERVE_STYLIST = """
INSERT INTO stylist_usage(day, slot, user_id)
SELECT date('now'), COUNT(*) + 1, ?1 FROM stylist_usage WHERE day = date('now')
HAVING COUNT(*) < 60 AND COUNT(CASE WHEN user_id = ?1 THEN 1 END) < 10
RETURNING slot
"""
CATEGORIES = "Tops Bottoms Dresses Shoes Outerwear Accessories Sets".split()
COLORS = "Beige White Blue Black Green Gray Brown Pink Red Yellow Purple Orange".split()
SEASONS = "Spring Summer Autumn Fall Winter".split()


def stylist_prompt(text, language, items):
    # Only opaque positions and normalized attributes leave the Worker.
    wardrobe = []
    for index, item in enumerate(items):
        seasons = [s for s in SEASONS if s in item["season"].split("/")]
        wardrobe.append([index, item["category"] if item["category"] in CATEGORIES else "Other",
                         item["color"] if item["color"] in COLORS else "Other",
                         seasons, max(0, min(9999, int(item["wear_count"])))])
    instructions = (
        "You are Closet+ AI Stylist. Give brief practical clothing advice in " +
        {"en": "English", "ja": "Japanese", "zh": "Simplified Chinese"}[language] +
        ". Only discuss clothing. Inventory is a sample [index,category,color,seasons,wear count]. "
        "Only recommend owned pieces from this list. Do not invent weather, purchases or personal facts. "
        "When empty, suggest what to add. Return ONLY JSON with answer (short plain text, no indexes) "
        "and picks (array of up to 5 integer indexes for one outfit, otherwise []). Inventory: "
        + json.dumps(wardrobe, separators=(",", ":"))
    )
    return [{"role": "system", "content": instructions}, {"role": "user", "content": text}]


def parse_stylist(result, items):
    data = result.to_py() if hasattr(result, "to_py") else result
    raw = data.get("response")
    if raw is None:
        raw = data["choices"][0]["message"]["content"]
    obj = json.loads(raw) if isinstance(raw, str) else raw
    answer = obj["answer"].strip()
    if not answer or len(answer) > 2000 or not isinstance(obj["picks"], list):
        raise ValueError("Invalid response")
    picks = list(dict.fromkeys(i for i in obj["picks"] if type(i) is int and 0 <= i < len(items)))
    return answer, [items[i] for i in picks[:5]]


@app.post("/api/chat/stylist")
async def ask_stylist(payload: StylistRequest, request: Request,
                      authorization: str | None = Header(default=None)) -> dict:
    user = await authenticated_user(request, authorization)
    env = request.scope["env"]
    text = payload.text.strip()
    if not text or len(text) > 300 or payload.language not in SUPPORTED_LANGUAGES:
        raise HTTPException(400, "invalid_question")
    if re.search(r"@|(?:\d[\s().+\-]*){9}|https?://|bearer\s", text, re.I):
        raise HTTPException(400, "private_question")
    if getattr(env, "STYLIST_PLAN", None) != "workers-free" or not hasattr(env, "AI"):
        raise HTTPException(503, "stylist_offline")
    db = env.DB
    if not await db.prepare(RESERVE_STYLIST).bind(user.id).first():
        raise HTTPException(429, "stylist_limit")
    # Sample across categories so e.g. recent shoes cannot crowd out every top.
    items = result_rows(await db.prepare("""
        SELECT id,name,image_key,image_url,category,color,season,wear_count FROM (
          SELECT id,name,image_key,image_url,category,color,season,wear_count,
                 ROW_NUMBER() OVER (PARTITION BY category ORDER BY is_favorite DESC, created_at DESC, id) AS pos
          FROM closet_items WHERE user_id = ?
        ) ORDER BY pos,category LIMIT 18
    """).bind(user.id).all())
    prompt = stylist_prompt(text, payload.language, items)
    if len(json.dumps(prompt, ensure_ascii=False).encode()) > 4096:
        raise HTTPException(400, "invalid_question")
    try:
        result = await env.AI.run("@cf/openai/gpt-oss-20b", js_object({
            "messages": prompt, "max_tokens": 768, "response_format": {"type": "json_object"},
        }))
        answer, picks = parse_stylist(result, items)
    except Exception:
        # Do not log prompts, provider exceptions or retry a potentially billed operation.
        raise HTTPException(503, "stylist_offline") from None
    now = datetime.now(timezone.utc).isoformat()
    # A single INSERT keeps the question and reply together. Batch picks with the pair.
    statements = [db.prepare("""
        INSERT INTO chat_messages (user_id,text,sender,created_at)
        VALUES (?1,?2,'me',?4),(?1,?3,'them',?4) RETURNING id,sender
    """).bind(user.id, text, answer, now)]
    for item in picks:
        statements.append(db.prepare("""
            INSERT INTO stylist_picks(message_id,item_id)
            SELECT (SELECT MAX(id) FROM chat_messages WHERE user_id=?1), id
            FROM closet_items WHERE user_id=?1 AND id=?2
        """).bind(user.id, item["id"]))
    stored = await db.batch(statements)
    pair = result_rows(stored[0])
    return {"messages": chat_result(pair, text, answer, now, picks)}


def chat_result(pair, text, answer, now, picks):
    ids = {r["sender"]: str(r["id"]) for r in pair}
    return [{"id": ids["me"], "sender": "me", "text": text, "createdAt": now},
            {"id": ids["them"], "sender": "them", "text": answer, "createdAt": now,
             "picks": [pick_preview(item) for item in picks]}]


def pick_preview(row):
    return {"id": row["id"], "name": row["name"],
            "image": image_reference(row["image_key"], row["image_url"], "items", row["id"])}


class ChatMessageCreate(BaseModel):
    text: str
    sender: str


@app.post("/api/chat/messages")
async def create_chat_message(payload: ChatMessageCreate, request: Request,
                              authorization: str | None = Header(default=None)) -> dict:
    user = await authenticated_user(request, authorization)
    text = payload.text.strip()
    if not text or len(text) > 4000 or payload.sender not in {"me", "them"}:
        raise HTTPException(status_code=400, detail="Invalid message")
    now = datetime.now(timezone.utc).isoformat()
    row = await request.scope["env"].DB.prepare(
        "INSERT INTO chat_messages (user_id, text, sender, created_at) VALUES (?, ?, ?, ?) RETURNING id"
    ).bind(user.id, text, payload.sender, now).first()
    return {"id": str(row.id), "text": text, "sender": payload.sender, "createdAt": now}


class ProfileUpdate(BaseModel):
    username: str | None = None
    gender: str | None = None
    birthday: str | None = None
    address: str | None = None


def profile_result(user) -> dict:
    return {"id": user.id, "username": user.username, "email": user.email,
            "avatarUrl": image_reference(user.avatar_key, user.avatar_url, "profile", str(user.id)).replace("/image/", "/avatar/") or None,
            "gender": user.gender, "birthday": user.birthday, "address": user.address}


@app.put("/api/profile")
async def update_profile(payload: ProfileUpdate, request: Request,
                         authorization: str | None = Header(default=None)) -> dict:
    user = await authenticated_user(request, authorization)
    # A blank name keeps the current one; blank optional fields are cleared.
    username = (payload.username or "").strip() or user.username
    gender, birthday, address = (
        previous if value is None else value.strip() or None
        for value, previous in ((payload.gender, user.gender), (payload.birthday, user.birthday),
                                (payload.address, user.address))
    )
    if len(username) > 80 or any(value is not None and len(value) > 500 for value in (payload.gender, payload.birthday, payload.address)):
        raise HTTPException(status_code=400, detail="Invalid profile")
    updated = await request.scope["env"].DB.prepare(
        "UPDATE users SET username = ?, gender = ?, birthday = ?, address = ? WHERE id = ? "
        "RETURNING id, username, email, avatar_key, avatar_url, gender, birthday, address"
    ).bind(username, gender, birthday, address, user.id).first()
    return profile_result(updated)


class AvatarUpdate(BaseModel):
    avatarUrl: str | None = None
    avatar_url: str | None = None
    thumbnail: str | None = None


@app.put("/api/profile/avatar")
async def update_avatar(payload: AvatarUpdate, request: Request,
                        authorization: str | None = Header(default=None)) -> dict:
    user = await authenticated_user(request, authorization)
    value = payload.avatarUrl if payload.avatarUrl is not None else payload.avatar_url
    old_key = user.avatar_key
    new_key = None
    avatar_bytes = 0
    if value:
        if not value.startswith("data:"):
            raise HTTPException(status_code=400, detail="Invalid avatar")
        new_key, avatar_bytes = await store_image(request, value, user.id, "avatars", payload.thumbnail)
    db = request.scope["env"].DB
    try:
        results = await db.batch([
            db.prepare("UPDATE users SET avatar_key = ?, avatar_url = NULL, avatar_bytes = ? "
                       "WHERE id = ? AND avatar_key IS ? RETURNING id").bind(new_key, avatar_bytes, user.id, old_key),
            commit_upload(db, new_key),
            retire_image(db, old_key, user.id, user.avatar_bytes),
        ])
        if not result_rows(results[0]):
            raise HTTPException(status_code=409, detail="Profile changed, please reload")
    except Exception:
        if new_key:
            await discard_pending(request, new_key)
        raise
    if old_key and old_key != new_key:
        await discard_pending(request, old_key)
    updated = await db.prepare(
        "SELECT id, username, email, avatar_key, avatar_url, gender, birthday, address FROM users WHERE id = ?"
    ).bind(user.id).first()
    return profile_result(updated)


class OutfitCreate(BaseModel):
    name: str
    item_ids: list[str]


@app.post("/api/outfits")
async def create_outfit(payload: OutfitCreate, request: Request,
                        authorization: str | None = Header(default=None)) -> dict:
    user = await authenticated_user(request, authorization)
    name = payload.name.strip()
    ids = list(dict.fromkeys(payload.item_ids))
    if not name or len(name) > 100 or not ids or len(ids) > 30:
        raise HTTPException(status_code=400, detail="Invalid outfit")
    db = request.scope["env"].DB
    owned = result_rows(await db.prepare(
        f"SELECT id FROM closet_items WHERE user_id = ? AND id IN ({','.join('?' for _ in ids)})"
    ).bind(user.id, *ids).all())
    if len(owned) != len(ids):
        raise HTTPException(status_code=400, detail="Outfit contains an unowned item")
    outfit_id = uuid4().hex[:8]
    now = datetime.now(timezone.utc).isoformat()
    statements = [db.prepare(
        "INSERT INTO outfits (id, user_id, name, created_date, created_at) VALUES (?, ?, ?, ?, ?)"
    ).bind(outfit_id, user.id, name, now[:10], now)]
    for item_id in ids:
        statements.append(db.prepare("INSERT INTO outfit_items (outfit_id, item_id) VALUES (?, ?)").bind(outfit_id, item_id))
    await db.batch(statements)
    return {"id": outfit_id, "name": name, "itemIds": ids, "createdDate": now[:10]}


@app.delete("/api/outfits/{outfit_id}")
async def delete_outfit(outfit_id: str, request: Request,
                        authorization: str | None = Header(default=None)) -> dict[str, bool]:
    user = await authenticated_user(request, authorization)
    await request.scope["env"].DB.prepare("DELETE FROM outfits WHERE id = ? AND user_id = ?").bind(outfit_id, user.id).run()
    return {"ok": True}


@app.get("/api/_probe/items/{item_id}/image")
async def private_image_probe(item_id: str, request: Request, authorization: str | None = Header(default=None)) -> Response:
    """Exercise D1 authorization and private R2 access using synthetic staging rows."""
    user = await authenticated_user(request, authorization)
    env = request.scope["env"]
    row = await env.DB.prepare(
        "SELECT image_key FROM closet_items WHERE id = ? AND user_id = ?"
    ).bind(item_id, user.id).first()
    if not row or not row.image_key:
        raise HTTPException(status_code=404, detail="Image not found")
    if not hasattr(env, "IMAGES"):
        raise HTTPException(status_code=503, detail="Image storage is not configured")
    obj = await env.IMAGES.get(row.image_key)
    if obj is None:
        raise HTTPException(status_code=404, detail="Image not found")
    return await image_response(obj)


async def image_response(obj) -> Response:
    body = await obj.arrayBuffer()
    content_type = obj.httpMetadata.contentType if obj.httpMetadata and obj.httpMetadata.contentType else "image/webp"
    return Response(content=bytes(body), media_type=content_type, headers={
        "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff"
    })


def checked_key(key: str | None, version: str) -> str:
    if not key or len(version) != 32 or not all(char in "0123456789abcdef" for char in version):
        raise HTTPException(status_code=404, detail="Image not found")
    fingerprint = key.rsplit("/", 1)[-1].split(".", 1)[0]
    if len(fingerprint) != 64 or not compare_digest(fingerprint[:32], version):
        raise HTTPException(status_code=404, detail="Image not found")
    return key


async def r2_image(request: Request, key: str, thumbnail: bool) -> Response:
    env = request.scope["env"]
    if not hasattr(env, "IMAGES"):
        raise HTTPException(status_code=503, detail="Image storage is not configured")
    if thumbnail:
        thumb_key = key.replace("/images/", "/images-thumb/").replace("/avatars/", "/avatars-thumb/")
        obj = await env.IMAGES.get(thumb_key)
        if obj is not None:
            return await image_response(obj)
    obj = await env.IMAGES.get(key)
    if obj is None:
        raise HTTPException(status_code=404, detail="Image not found")
    return await image_response(obj)


@app.get("/api/items/{item_id}/image/{version}")
async def item_image(item_id: str, version: str, request: Request,
                     thumbnail: bool = Query(default=False), authorization: str | None = Header(default=None)) -> Response:
    user = await authenticated_user(request, authorization)
    row = await request.scope["env"].DB.prepare(
        "SELECT image_key FROM closet_items WHERE id = ? AND user_id = ?"
    ).bind(item_id, user.id).first()
    return await r2_image(request, checked_key(row.image_key if row else None, version), thumbnail)


@app.get("/api/marketplace/{listing_id}/image/{version}")
async def listing_image(listing_id: str, version: str, request: Request,
                        thumbnail: bool = Query(default=False), authorization: str | None = Header(default=None)) -> Response:
    await authenticated_user(request, authorization)
    row = await request.scope["env"].DB.prepare(
        "SELECT image_key FROM marketplace_listings WHERE id = ?"
    ).bind(listing_id).first()
    return await r2_image(request, checked_key(row.image_key if row else None, version), thumbnail)


@app.get("/api/profile/{user_id}/avatar/{version}")
async def avatar_image(user_id: int, version: str, request: Request,
                       authorization: str | None = Header(default=None)) -> Response:
    user = await authenticated_user(request, authorization)
    if user.id != user_id:
        raise HTTPException(status_code=404, detail="Image not found")
    return await r2_image(request, checked_key(user.avatar_key, version), False)
