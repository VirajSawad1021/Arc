"""
StudentState — shared context object stored in Redis.

Every agent reads from and writes into this state. The orchestrator
passes it between agent nodes in the LangGraph graph.
"""
from __future__ import annotations

from datetime import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


class CognitiveFingerprint(BaseModel):
    depth: float = 0.5          # 0..1 — analytical depth preference
    pacing: float = 0.5         # 0..1 — learning pace (slow vs fast)
    retention: float = 0.5      # 0..1 — short vs long-term retention strength
    collaboration: float = 0.5  # 0..1 — solo vs group learner
    motivation: float = 0.5     # 0..1 — intrinsic vs extrinsic motivation
    structure: float = 0.5      # 0..1 — needs structure vs prefers freedom


class StudyStats(BaseModel):
    sessions_this_week: int = 0
    hours_this_week: float = 0.0
    weak_subjects: List[str] = Field(default_factory=list)
    flashcard_due_count: int = 0
    avg_session_quality: float = 0.0   # 0..1


class WellnessStats(BaseModel):
    sleep_hours_avg: float = 7.0
    stress_level: float = 0.3          # 0..1
    burnout_risk: float = 0.0          # 0..1
    consecutive_high_focus_days: int = 0
    last_rest_block: Optional[str] = None  # ISO date


class AgentPreference(BaseModel):
    agent_id: str
    enabled: bool = True
    last_run: Optional[str] = None     # ISO datetime
    last_output_summary: Optional[str] = None


class StudentState(BaseModel):
    """
    Shared context for all 8 ARC agents.
    Persisted in Redis under key `arc:{user_id}:state`.
    """
    user_id: str
    name: str
    institution: str = ""
    role: str = "student"

    # Cognitive profile
    fingerprint: CognitiveFingerprint = Field(default_factory=CognitiveFingerprint)

    # Academic context
    study: StudyStats = Field(default_factory=StudyStats)
    wellness: WellnessStats = Field(default_factory=WellnessStats)

    # Agent preferences
    agent_prefs: List[AgentPreference] = Field(default_factory=list)

    # Pending agent outputs (tasks/notifications to write to Supabase)
    pending_tasks: List[Dict[str, Any]] = Field(default_factory=list)
    pending_notifications: List[Dict[str, Any]] = Field(default_factory=list)

    # Trigger metadata
    last_updated: str = Field(default_factory=lambda: datetime.utcnow().isoformat())
    trigger_type: Optional[str] = None   # "cron" | "event" | "manual"
    trigger_agent: Optional[str] = None  # agent that triggered the run

    @classmethod
    def redis_key(cls, user_id: str) -> str:
        return f"arc:{user_id}:state"

    def model_dump_json_safe(self) -> Dict[str, Any]:
        return self.model_dump(mode="json")
