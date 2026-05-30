"""
WellnessAgent — Cognitive load monitor and burnout detector.

Runs every hour.  Reads accumulated study data from Redis, calculates
a burnout risk score, and injects rest blocks into the planner when
the score exceeds thresholds.
"""
from __future__ import annotations

import json
from datetime import datetime
from typing import Any, Dict

import structlog
from langchain_openai import ChatOpenAI
from langchain_core.messages import HumanMessage, SystemMessage

from config import get_settings
from db import get_supabase, redis_get, redis_set
from state import StudentState
from .base import AgentResult, BaseAgent

log = structlog.get_logger()
settings = get_settings()


class WellnessAgent(BaseAgent):
    agent_id = "wellness_agent"
    display_name = "Wellness Agent"

    BURNOUT_THRESHOLD = 0.70     # >70 % → warn
    CRITICAL_THRESHOLD = 0.85   # >85 % → force rest block

    def __init__(self) -> None:
        self._llm = ChatOpenAI(
            api_key=settings.openai_api_key,
            model=settings.openai_model,
            temperature=0.2,
        )

    # ------------------------------------------------------------------
    # Internal scoring
    # ------------------------------------------------------------------

    def _compute_burnout(self, state: StudentState) -> float:
        """
        Heuristic burnout score (0..1) from wellness stats.
        Weighted combination of stress, sleep deficit, and consecutive days.
        """
        stress = state.wellness.stress_level
        sleep_deficit = max(0.0, (7.0 - state.wellness.sleep_hours_avg) / 7.0)
        consecutive_days_factor = min(state.wellness.consecutive_high_focus_days / 7.0, 1.0)

        score = (stress * 0.50) + (sleep_deficit * 0.30) + (consecutive_days_factor * 0.20)
        return round(min(score, 1.0), 3)

    # ------------------------------------------------------------------
    # Run
    # ------------------------------------------------------------------

    async def run(
        self,
        user_id: str,
        state: StudentState,
        trigger: str = "cron",
    ) -> AgentResult:
        log.info("wellness_agent.run", user_id=user_id, trigger=trigger)

        burnout_score = self._compute_burnout(state)

        advice = ""
        inject_rest = False

        if burnout_score >= self.CRITICAL_THRESHOLD:
            inject_rest = True
            advice_prompt = (
                f"Student burnout score: {burnout_score:.0%}. CRITICAL level. "
                "Generate a short (1-2 sentence) urgent rest recommendation."
            )
        elif burnout_score >= self.BURNOUT_THRESHOLD:
            inject_rest = True
            advice_prompt = (
                f"Student burnout score: {burnout_score:.0%}. HIGH level. "
                "Generate a short (1-2 sentence) gentle rest suggestion."
            )
        else:
            advice_prompt = (
                f"Student burnout score: {burnout_score:.0%}. Normal. "
                "Generate a short encouraging message (max 20 words)."
            )

        try:
            resp = await self._llm.ainvoke([
                SystemMessage(content="You are a compassionate student wellness coach. Reply in plain text only."),
                HumanMessage(content=advice_prompt),
            ])
            advice = resp.content.strip()
        except Exception as exc:
            log.warning("wellness_agent.llm_error", error=str(exc))
            advice = "Take a 10-minute break and hydrate." if inject_rest else "Keep up the great work!"

        # 1. Persist updated burnout score in StudentState
        state.wellness.burnout_risk = burnout_score

        # 2. Upsert to wellness_snapshots — the canonical source of truth.
        #    orchestrator.load_state() reads this back so flow_agent always
        #    sees the latest burnout score via state.wellness.burnout_risk.
        try:
            supabase = get_supabase()
            supabase.table("wellness_snapshots").upsert(
                {
                    "user_id": user_id,
                    "burnout_score": burnout_score,
                    "stress_level": state.wellness.stress_level,
                    "advice": advice,
                    "updated_at": datetime.utcnow().isoformat(),
                },
                on_conflict="user_id",
            ).execute()
        except Exception as exc:
            log.warning("wellness_agent.snapshot_upsert_error", error=str(exc))

        # 3. Inject rest block into daily schedule cache (Supabase-backed KV)
        if inject_rest:
            schedule_key = f"arc:{user_id}:daily_schedule"
            schedule: Dict[str, Any] = await redis_get(schedule_key) or {}
            blocks = schedule.get("blocks", [])
            now = datetime.utcnow()
            rest_block_cache = {
                "start_time": now.strftime("%H:%M"),
                "end_time": f"{now.hour}:{(now.minute + 15) % 60:02d}",
                "title": "\U0001f9d8 Mandatory Rest Break",
                "type": "break",
                "task_id": None,
            }
            blocks.insert(0, rest_block_cache)
            schedule["blocks"] = blocks
            await redis_set(schedule_key, schedule, ttl=86400)

            # Also write a real planner_tasks row so the planner UI shows it.
            try:
                supabase = get_supabase()
                supabase.table("planner_tasks").insert({
                    "user_id": user_id,
                    "title": "\U0001f9d8 Rest & Recovery Block",
                    "description": advice,
                    "date": now.strftime("%Y-%m-%d"),
                    "time": now.strftime("%H:%M"),
                    "duration": 15,
                    "agent": self.agent_id,
                    "subject": "wellness",
                    "completed": False,
                    "is_rest_block": True,
                    "priority": "urgent-important",
                }).execute()
            except Exception as exc:
                log.warning("wellness_agent.rest_block_insert_error", error=str(exc))

        # 4. Write cross-agent signal so flow_agent can read it immediately
        #    even before the next orchestrator run reloads wellness_snapshots.
        if burnout_score >= self.BURNOUT_THRESHOLD:
            signal_key = f"arc:{user_id}:signals"
            current_signals: Dict[str, Any] = await redis_get(signal_key) or {}
            current_signals["reduce_load"] = True
            current_signals["burnout_score"] = burnout_score
            current_signals["signaled_at"] = datetime.utcnow().isoformat()
            await redis_set(signal_key, current_signals, ttl=43200)  # 12 h

            await self.notify(
                user_id,
                "\U0001f33f Wellness Check-In",
                advice,
                data={"burnout_score": burnout_score, "rest_injected": inject_rest},
            )

        return AgentResult(
            agent_id=self.agent_id,
            user_id=user_id,
            trigger=trigger,
            output_type="notification",
            data={
                "burnout_score": burnout_score,
                "advice": advice,
                "rest_injected": inject_rest,
            },
            summary=advice,
        )
