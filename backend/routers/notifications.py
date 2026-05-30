"""
Notifications router — push + list notifications.
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Any, Dict, Optional

from db import get_supabase, redis_publish
from datetime import datetime

router = APIRouter()


class PushRequest(BaseModel):
    user_id: str
    title: str
    message: str
    agent_id: Optional[str] = "system"
    data: Optional[Dict[str, Any]] = None


@router.post("/push")
async def push_notification(body: PushRequest):
    payload = {
        "user_id": body.user_id,
        "title": body.title,
        "message": body.message,
        "agent_id": body.agent_id,
        "data": body.data or {},
        "read": False,
        "created_at": datetime.utcnow().isoformat(),
    }
    try:
        supabase = get_supabase()
        resp = supabase.table("notifications").insert(payload).execute()
        row = resp.data[0] if resp.data else payload
    except Exception as exc:
        raise HTTPException(500, detail=str(exc))

    # Broadcast over WebSocket
    try:
        await redis_publish(f"arc:{body.user_id}:notifications", payload)
    except Exception:
        pass

    return {"sent": True, "notification": row}


@router.get("")
async def list_notifications(user_id: str, unread_only: bool = False, limit: int = 20):
    try:
        supabase = get_supabase()
        q = supabase.table("notifications").select("*").eq("user_id", user_id).limit(limit)
        if unread_only:
            q = q.eq("read", False)
        resp = q.order("created_at", desc=True).execute()
        return resp.data or []
    except Exception as exc:
        raise HTTPException(500, detail=str(exc))


@router.patch("/{notification_id}/read")
async def mark_read(notification_id: str, user_id: str):
    try:
        supabase = get_supabase()
        supabase.table("notifications").update({"read": True}).eq("id", notification_id).eq("user_id", user_id).execute()
        return {"marked_read": True}
    except Exception as exc:
        raise HTTPException(500, detail=str(exc))
