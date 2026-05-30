"""
Tasks router — CRUD for tasks synced to Supabase.
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Any, Dict, List, Optional

from db import get_supabase

router = APIRouter()


class TaskCreate(BaseModel):
    user_id: str
    title: str
    description: Optional[str] = None
    due_date: Optional[str] = None
    priority: Optional[str] = "medium"
    category: Optional[str] = None
    metadata: Optional[Dict[str, Any]] = None


class TaskUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    due_date: Optional[str] = None
    priority: Optional[str] = None
    status: Optional[str] = None
    category: Optional[str] = None


@router.get("")
async def list_tasks(user_id: str, status: Optional[str] = None, limit: int = 50):
    try:
        supabase = get_supabase()
        q = supabase.table("tasks").select("*").eq("user_id", user_id).limit(limit)
        if status:
            q = q.eq("status", status)
        resp = q.order("created_at", desc=True).execute()
        return resp.data or []
    except Exception as exc:
        raise HTTPException(500, detail=str(exc))


@router.post("")
async def create_task(body: TaskCreate):
    try:
        supabase = get_supabase()
        resp = supabase.table("tasks").insert(body.model_dump(exclude_none=True)).execute()
        return resp.data[0] if resp.data else {}
    except Exception as exc:
        raise HTTPException(500, detail=str(exc))


@router.patch("/{task_id}")
async def update_task(task_id: str, body: TaskUpdate, user_id: str):
    try:
        supabase = get_supabase()
        resp = (
            supabase.table("tasks")
            .update(body.model_dump(exclude_none=True))
            .eq("id", task_id)
            .eq("user_id", user_id)
            .execute()
        )
        return resp.data[0] if resp.data else {}
    except Exception as exc:
        raise HTTPException(500, detail=str(exc))


@router.delete("/{task_id}")
async def delete_task(task_id: str, user_id: str):
    try:
        supabase = get_supabase()
        supabase.table("tasks").delete().eq("id", task_id).eq("user_id", user_id).execute()
        return {"deleted": True}
    except Exception as exc:
        raise HTTPException(500, detail=str(exc))
