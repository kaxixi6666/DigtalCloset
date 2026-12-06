from __future__ import annotations

from datetime import datetime, timedelta
from typing import Any

from fastapi import APIRouter, Header, HTTPException

from app.db import execute, fetch_one, get_db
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
def get_membership_info(x_closet_user_email: str | None = Header(default=None)) -> dict[str, Any]:
    """Return the authenticated user's membership plan, status, and limits."""
    with get_db() as connection:
        user = require_user(connection, x_closet_user_email)
        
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

@router.post("/dev/upgrade")
def upgrade_membership(plan: str, x_closet_user_email: str | None = Header(default=None)) -> dict[str, Any]:
    """Set the authenticated user's membership to a dev premium plan."""
    if plan not in ["quarterly", "yearly"]:
        raise HTTPException(status_code=400, detail="Invalid plan")
    
    with get_db() as connection:
        user = require_user(connection, x_closet_user_email)
        user_id = user["id"]
        
        now = datetime.utcnow()
        if plan == "quarterly":
            expires_at = now + timedelta(days=90)
        else:  # yearly
            expires_at = now + timedelta(days=365)
        
        execute(
            connection,
            "UPDATE users SET membership_type = %s, membership_started_at = %s, membership_expires_at = %s WHERE id = %s",
            (plan, now, expires_at, user_id)
        )
        
        return {
            "message": f"Successfully upgraded to {plan} plan",
            "startedAt": now.isoformat(),
            "expiresAt": expires_at.isoformat()
        }

@router.post("/dev/reset")
def reset_membership(x_closet_user_email: str | None = Header(default=None)) -> dict[str, str]:
    """Reset the authenticated user's membership back to the free plan."""
    with get_db() as connection:
        user = require_user(connection, x_closet_user_email)
        user_id = user["id"]
        
        execute(
            connection,
            "UPDATE users SET membership_type = 'free', membership_started_at = NULL, membership_expires_at = NULL WHERE id = %s",
            (user_id,)
        )
        
        return {"message": "Successfully reset membership to free"}
