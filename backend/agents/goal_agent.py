"""
GoalAgent — Milestone tracking and progress nudges.

Reads the student's goals from Supabase, evaluates completion status,
and generates personalised encouragement or corrective nudges.
"""
from __future__ import annotations

import json
from datetime import datetime, date
from typing import Any, Dict, List

import structlog
from langchain_openai import ChatOpenAI
from langchain_core.messages import HumanMessage, SystemMessage

from config import get_settings
from db import get_supabase
from state import StudentState
from .base import AgentResult, BaseAgent

log = structlog.get_logger()
settings = get_settings()


class GoalAgent(BaseAgent):
    agent_id = "goal_agent"
    display_name = "Goal Agent"

    def __init__(self) -> None:
        self._llm = ChatOpenAI(
            api_key=settings.openai_api_key,
            model=settings.openai_model,
            temperature=0.4,
        )

    async def _fetch_goals(self, user_id: str) -> List[Dict[str, Any]]:
        try:
            supabase = get_supabase()
            resp = (
                supabase.table("goals")
                .select("*")
                .eq("user_id", user_id)
                .eq("status", "active")
                .limit(10)
                .execute()
            )
            return resp.data or []
        except Exception as exc:
            log.warning("goal_agent.fetch_goals_error", error=str(exc))
            return []

    async def run(
        self,
        user_id: str,
        state: StudentState,
        trigger: str = "cron",
    ) -> AgentResult:
        log.info("goal_agent.run", user_id=user_id, trigger=trigger)

        goals = await self._fetch_goals(user_id)

        if not goals:
            return AgentResult(
                agent_id=self.agent_id,
                user_id=user_id,
                trigger=trigger,
                output_type="notification",
                data={"goals": []},
                summary="No active goals found. Consider setting some goals!",
            )

        today = date.today().isoformat()
        goals_text = "\n".join(
            f"- {g.get('title','?')} | deadline: {g.get('deadline', 'no deadline')} | "
            f"progress: {g.get('progress_pct', 0)}%"
            for g in goals[:5]
        )

        prompt = f"""You are a goal coaching assistant.

Today: {today}
Student streak: {state.study.sessions_this_week} study sessions this week

Active goals:
{goals_text}

For each goal, evaluate if they are on track.  Generate a concise coaching message.
Return ONLY raw JSON:
{{
  "assessments": [
    {{
      "title": "string",
      "on_track": true/false,
      "nudge": "one-sentence coaching message"
    }}
  ],
  "overall_message": "one encouraging sentence"
}}"""

        try:
            resp = await self._llm.ainvoke([
                SystemMessage(content="You are a precise JSON-only goal coach."),
                HumanMessage(content=prompt),
            ])
            result = json.loads(resp.content)
        except Exception as exc:
            log.warning("goal_agent.llm_error", error=str(exc))
            result = {
                "assessments": [],
                "overall_message": "Keep pushing toward your goals!",
            }

        assessments: List[Dict[str, Any]] = result.get("assessments", [])

        # Notify only if some goals are off-track
        off_track = [a for a in assessments if not a.get("on_track", True)]
        if off_track:
            await self.notify(
                user_id,
                "🎯 Goal Check-In",
                result.get("overall_message", "Review your goal progress."),
                data={"off_track_count": len(off_track)},
            )

        return AgentResult(
            agent_id=self.agent_id,
            user_id=user_id,
            trigger=trigger,
            output_type="notification",
            data=result,
            summary=result.get("overall_message", ""),
        )
