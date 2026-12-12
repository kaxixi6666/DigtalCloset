from __future__ import annotations

from datetime import datetime
from typing import Any

from fastapi import APIRouter, Header, HTTPException

from app.db import get_db
from app.services.auth_service import require_user

router = APIRouter(prefix="/api/membership", tags=["membership"])

def get_membership_limits(membership_type: str, is_premium: bool) -> dict[str, int]:
    """Return item and photo limits for the current premium state."""
    if is_premium:
        return {"item_limit": 300, "photo_limit_per_item": 5}
    return {"item_limit": 50, "photo_limit_per_item": 1}

def is_premium(membership_type: str, membership_expires_at: datetime | None) -> bool:
    """Return whether a paid membership type is still active."""
    if membership_type not in ["quarterly", "yearly"]:
        return False
    if membership_expires_at is None:
        return False
    return membership_expires_at > datetime.utcnow()

@router.get("/me")
def get_membership_info(authorization: str | None = Header(default=None)) -> dict[str, Any]:
    """Return the authenticated user's membership plan, status, and limits."""
    with get_db() as connection:
        user = require_user(connection, authorization)
        
        membership_type = user.get("membership_type", "free")
        membership_started_at = user.get("membership_started_at")
        membership_expires_at = user.get("membership_expires_at")
        
        is_premium_status = is_premium(membership_type, membership_expires_at)
        limits = get_membership_limits(membership_type, is_premium_status)
        
        return {
            "plan": membership_type,
            "isPremium": is_premium_status,
            "status": "active" if is_premium_status else "inactive",
            "startedAt": membership_started_at.isoformat() if membership_started_at else None,
            "expiresAt": membership_expires_at.isoformat() if membership_expires_at else None,
            "itemLimit": limits["item_limit"],
            "photoLimitPerItem": limits["photo_limit_per_item"]
        }
