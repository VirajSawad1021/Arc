"""
BaseAgent — abstract base class for all 8 ARC agents.

Every agent must implement `run(user_id, state, trigger) -> AgentResult`.
The `notify()` helper writes to Supabase `notifications` table and
publishes the payload to a Redis pub-sub channel so the WebSocket
manager can fan it out to the connected browser client.
"""
from __future__ import annotations

import uuid
from abc import ABC, abstractmethod
from datetime import datetime
from typing import Any, Dict, Optional

import structlog
from pydantic import BaseModel, Field

from db import get_supabase, redis_publish
from state import StudentState

log = structlog.get_logger()

# Maps agent-generated priority strings to planner_tasks Eisenhower values.
_PRIORITY_MAP: Dict[str, str] = {
    "high":             "urgent-important",
    "medium":           "important",
    "low":              "neither",
    # Pass-through for already-correct Eisenhower values
    "urgent-important": "urgent-important",
    "important":        "important",
    "urgent":           "urgent",
    "neither":          "neither",
}


# ---------------------------------------------------------------------------
# Result model
# ---------------------------------------------------------------------------

class AgentResult(BaseModel):
    result_id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    agent_id: str
    user_id: str
    trigger: str = "manual"          # "cron" | "event" | "manual"
    output_type: str = "notification" # "tasks" | "notification" | "plan" | "match"
    data: Dict[str, Any] = Field(default_factory=dict)
    summary: str = ""
    timestamp: str = Field(default_factory=lambda: datetime.utcnow().isoformat())


# ---------------------------------------------------------------------------
# Abstract base
# ---------------------------------------------------------------------------

class BaseAgent(ABC):
    """
    Inherit and implement `run()`.

    Agents are stateless objects — they receive a StudentState snapshot,
    do their work, and return an AgentResult. Side-effects (writing tasks
    or notifications) are performed inside `run()` via helpers below.
    """

    agent_id: str = "base"
    display_name: str = "Base Agent"

    # -- public API ----------------------------------------------------------

    @abstractmethod
    async def run(
        self,
        user_id: str,
        state: StudentState,
        trigger: str = "manual",
    ) -> AgentResult:
        """Execute agent logic and return a result."""
        ...

    # -- helper utilities ----------------------------------------------------

    async def notify(
        self,
        user_id: str,
        title: str,
        message: str,
        data: Optional[Dict[str, Any]] = None,
    ) -> None:
        """
        Insert a notification row into Supabase and broadcast it over
        the Redis pub-sub channel `arc:{user_id}:notifications`.
        """
        payload: Dict[str, Any] = {
            "user_id": user_id,
            "type": "agent",
            "agent_id": self.agent_id,
            "title": title,
            "body": message,          # column is `body` in Supabase
            "data": data or {},
            "read": False,
            "created_at": datetime.utcnow().isoformat(),
        }
        try:
            supabase = get_supabase()
            supabase.table("notifications").insert(payload).execute()
        except Exception as exc:
            log.warning("notify.supabase_error", agent=self.agent_id, error=str(exc))

        try:
            channel = f"arc:{user_id}:notifications"
            await redis_publish(channel, payload)
        except Exception as exc:
            log.warning("notify.redis_error", agent=self.agent_id, error=str(exc))

    async def complete_task(self, user_id: str, task_id: str) -> bool:
        """Mark a specific planner_task as completed."""
        try:
            supabase = get_supabase()
            result = (
                supabase.table("planner_tasks")
                .update({"completed": True})
                .eq("id", task_id)
                .eq("user_id", user_id)
                .execute()
            )
            log.info("complete_task.done", agent=self.agent_id, task_id=task_id)
            return bool(result.data)
        except Exception as exc:
            log.warning("complete_task.error", agent=self.agent_id, task_id=task_id, error=str(exc))
            return False

    async def update_task_quadrant(
        self,
        user_id: str,
        task_id: str,
        priority: str,  # "urgent-important" | "important" | "urgent" | "neither"
    ) -> bool:
        """Move a task to a different Eisenhower quadrant by updating its priority."""
        valid = {"urgent-important", "important", "urgent", "neither"}
        mapped = _PRIORITY_MAP.get(priority.lower(), None)
        if mapped is None and priority not in valid:
            log.warning("update_task_quadrant.invalid_priority", priority=priority)
            return False
        final_priority = mapped or priority
        try:
            supabase = get_supabase()
            result = (
                supabase.table("planner_tasks")
                .update({"priority": final_priority})
                .eq("id", task_id)
                .eq("user_id", user_id)
                .execute()
            )
            log.info("update_task_quadrant.done", agent=self.agent_id, task_id=task_id, priority=final_priority)
            return bool(result.data)
        except Exception as exc:
            log.warning("update_task_quadrant.error", error=str(exc))
            return False

    async def write_flashcard_deck(
        self,
        user_id: str,
        deck_name: str,
        subject: str,
        cards: list[Dict[str, str]],  # [{"front": ..., "back": ...}, ...]
        color: str = "#5B4EFF",
    ) -> Optional[str]:
        """
        Create a flashcard deck + cards in Supabase.
        Returns the deck_id if successful, None on failure.
        """
        if not cards:
            return None
        try:
            supabase = get_supabase()
            # 1. Create deck
            deck_resp = (
                supabase.table("flashcard_decks")
                .insert({
                    "user_id": user_id,
                    "title": deck_name,
                    "subject": subject,
                    "color": color,
                    "card_count": len(cards),
                    "agent_generated": True,
                })
                .select()
                .single()
                .execute()
            )
            deck_id: str = deck_resp.data["id"]

            # 2. Insert cards
            card_rows = [
                {"user_id": user_id, "deck_id": deck_id, "front": c["front"], "back": c["back"]}
                for c in cards if c.get("front") and c.get("back")
            ]
            if card_rows:
                supabase.table("flashcards").insert(card_rows).execute()

            log.info("write_flashcard_deck.done", agent=self.agent_id, deck_id=deck_id, cards=len(card_rows))
            return deck_id
        except Exception as exc:
            log.warning("write_flashcard_deck.error", agent=self.agent_id, error=str(exc))
            return None

    async def broadcast_to_agents(
        self,
        user_id: str,
        message: str,
        target_agents: Optional[list[str]] = None,
        data: Optional[Dict[str, Any]] = None,
    ) -> None:
        """
        Publish an inter-agent message on the Redis channel so other agents
        (and the frontend conversation feed) can react to it in real time.
        """
        payload: Dict[str, Any] = {
            "from_agent": self.agent_id,
            "target_agents": target_agents or [],
            "message": message,
            "data": data or {},
            "user_id": user_id,
            "timestamp": datetime.utcnow().isoformat(),
        }
        try:
            # Store in Supabase notifications with type "agent" so frontend shows it
            supabase = get_supabase()
            supabase.table("notifications").insert({
                "user_id": user_id,
                "type": "agent",
                "agent_id": self.agent_id,
                "title": f"{self.display_name} signal",
                "body": message,
                "data": payload,
                "read": False,
            }).execute()
        except Exception as exc:
            log.warning("broadcast_to_agents.supabase_error", error=str(exc))
        try:
            await redis_publish(f"arc:{user_id}:agent_broadcast", payload)
        except Exception as exc:
            log.warning("broadcast_to_agents.redis_error", error=str(exc))

    async def write_tasks(
        self,
        user_id: str,
        tasks: list[Dict[str, Any]],
    ) -> None:
        """
        Bulk-insert agent-generated tasks into Supabase `planner_tasks`.

        Accepts the legacy shape agents already produce (due_date, status,
        category, metadata, …) and remaps to the live planner_tasks schema
        so no agent needs to be rewritten for field names.
        """
        if not tasks:
            return

        today = datetime.utcnow().strftime("%Y-%m-%d")
        rows: list[Dict[str, Any]] = []
        for t in tasks:
            meta: Dict[str, Any] = t.get("metadata") or {}
            raw_priority = str(t.get("priority", "medium")).lower()
            rows.append({
                "user_id": user_id,
                "title": t.get("title", "Agent Task"),
                "description": t.get("description"),
                # Accept either new `date` or legacy `due_date`
                "date": t.get("date") or t.get("due_date") or today,
                "time": t.get("time", "09:00"),
                # Accept explicit duration, legacy metadata key, or default 30 min
                "duration": (
                    t.get("duration")
                    or t.get("duration_minutes")
                    or meta.get("duration_minutes", 30)
                ),
                "agent": self.agent_id,
                # Accept new `subject` or legacy `category`
                "subject": t.get("subject") or t.get("category"),
                "completed": False,
                "is_rest_block": t.get("is_rest_block", False),
                "priority": _PRIORITY_MAP.get(raw_priority, "important"),
            })

        try:
            supabase = get_supabase()
            supabase.table("planner_tasks").insert(rows).execute()
        except Exception as exc:
            log.warning("write_tasks.error", agent=self.agent_id, error=str(exc))

    # -- repr ----------------------------------------------------------------

    def __repr__(self) -> str:
        return f"<{self.__class__.__name__} id={self.agent_id}>"
