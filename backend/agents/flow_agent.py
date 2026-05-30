"""
FlowAgent — Daily planner writer.

Reads the student's pending tasks from Supabase and calls GPT-4o to
block them into a time-boxed daily schedule.  The result is stored in
Redis so the Flow page can render it, and individual time-blocks are
written back as tasks.
"""
from __future__ import annotations

import json
from datetime import datetime
from typing import Any, Dict, List

import structlog
from langchain_openai import ChatOpenAI
from langchain_core.messages import HumanMessage, SystemMessage

from config import get_settings
from db import get_supabase, redis_set
from state import StudentState
from .base import AgentResult, BaseAgent

log = structlog.get_logger()
settings = get_settings()


class FlowAgent(BaseAgent):
    agent_id = "flow_agent"
    display_name = "Flow Agent"

    def __init__(self) -> None:
        self._llm = ChatOpenAI(
            api_key=settings.openai_api_key,
            model=settings.openai_model,
            temperature=0.4,
        )

    async def run(
        self,
        user_id: str,
        state: StudentState,
        trigger: str = "manual",
    ) -> AgentResult:
        log.info("flow_agent.run", user_id=user_id, trigger=trigger)

        # 0. Respect wellness cross-agent signal — reduce load when burned out.
        burnout_score: float = getattr(state.wellness, "burnout_risk", 0.0)
        task_limit = 10 if burnout_score >= 0.70 else 20
        if burnout_score >= 0.70:
            log.info(
                "flow_agent.reduced_load",
                user_id=user_id,
                burnout_score=burnout_score,
                task_limit=task_limit,
            )

        # 1. Fetch today's incomplete tasks from Supabase planner_tasks
        today = datetime.utcnow().strftime("%Y-%m-%d")
        try:
            supabase = get_supabase()
            resp = (
                supabase.table("planner_tasks")
                .select("*")
                .eq("user_id", user_id)
                .eq("completed", False)
                .gte("date", today)
                .limit(task_limit)
                .execute()
            )
            raw_tasks: List[Dict[str, Any]] = resp.data or []
        except Exception as exc:
            log.warning("flow_agent.fetch_tasks_error", error=str(exc))
            raw_tasks = []

        task_list_str = "\n".join(
            f"- {t.get('title','Untitled')} ({t.get('priority','important')} priority, "
            f"~{t.get('duration', 30)} min)"
            for t in raw_tasks
        ) or "No pending tasks."

        # 2. Ask GPT-4o to time-block the day
        prompt = f"""You are a daily planner assistant.

Student wellness score: {state.wellness.stress_level:.2f} (stress, lower is better)
Best hour of day: morning (default)
Tasks to schedule:
{task_list_str}

Return ONLY a raw JSON object:
{{
  "blocks": [
    {{
      "start_time": "HH:MM",
      "end_time": "HH:MM",
      "title": "string",
      "type": "focus|break|admin|study",
      "task_id": "string or null"
    }}
  ],
  "summary": "one-sentence overview of the day"
}}
Schedule between 08:00 and 22:00.  Insert 5-min breaks every 2 focus blocks."""

        try:
            resp2 = await self._llm.ainvoke([
                SystemMessage(content="You are a precise JSON-only scheduling assistant."),
                HumanMessage(content=prompt),
            ])
            schedule = json.loads(resp2.content)
        except Exception as exc:
            log.warning("flow_agent.llm_error", error=str(exc))
            schedule = {
                "blocks": [
                    {"start_time": "09:00", "end_time": "09:30", "title": "Review tasks", "type": "admin", "task_id": None}
                ],
                "summary": "Start your day with a quick task review.",
            }

        # 3. Persist schedule in Supabase agent_state (via redis_set backed by Supabase)
        await redis_set(f"arc:{user_id}:daily_schedule", schedule, ttl=86400)

        # 4. Notify
        await self.notify(
            user_id,
            "🗓️ Daily Schedule Ready",
            schedule.get("summary", "Your daily schedule has been updated."),
        )

        return AgentResult(
            agent_id=self.agent_id,
            user_id=user_id,
            trigger=trigger,
            output_type="plan",
            data=schedule,
            summary=schedule.get("summary", ""),
        )
