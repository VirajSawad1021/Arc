"""
StudyAgent — SM-2-based spaced-repetition scheduling + session planning.

Runs nightly (23:00 cron) and on-demand.
Outputs:
  - A list of study tasks injected into Supabase
  - A push notification summarising tomorrow's plan
"""
from __future__ import annotations

import json
from datetime import datetime, timedelta
from typing import Any, Dict, List

import structlog
from langchain_openai import ChatOpenAI
from langchain_core.messages import HumanMessage, SystemMessage

from config import get_settings
from db import redis_get, redis_set
from state import StudentState
from .base import AgentResult, BaseAgent

log = structlog.get_logger()
settings = get_settings()

# ---------------------------------------------------------------------------
# SM-2 helper
# ---------------------------------------------------------------------------

def sm2_next_review(
    easiness: float,
    interval: int,
    repetitions: int,
    quality: int,   # 0-5
) -> tuple[int, float, int]:
    """Return (new_interval_days, new_easiness, new_repetitions)."""
    if quality < 3:
        repetitions = 0
        interval = 1
    else:
        if repetitions == 0:
            interval = 1
        elif repetitions == 1:
            interval = 6
        else:
            interval = round(interval * easiness)
        repetitions += 1

    easiness = max(1.3, easiness + 0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02))
    return interval, easiness, repetitions


# ---------------------------------------------------------------------------
# StudyAgent
# ---------------------------------------------------------------------------

class StudyAgent(BaseAgent):
    agent_id = "study_agent"
    display_name = "Study Agent"

    def __init__(self) -> None:
        self._llm = ChatOpenAI(
            api_key=settings.openai_api_key,
            model=settings.openai_model,
            temperature=0.3,
        )

    async def run(
        self,
        user_id: str,
        state: StudentState,
        trigger: str = "cron",
    ) -> AgentResult:
        log.info("study_agent.run", user_id=user_id, trigger=trigger)

        # 1. Load flashcard due-counts from Redis (populated by frontend SM-2)
        cache_key = f"arc:{user_id}:flashcard_stats"
        stats: Dict[str, Any] = await redis_get(cache_key) or {}
        due_count = stats.get("due_count", state.study.flashcard_due_count)
        weak_subjects = state.study.weak_subjects or ["General"]

        # 2. Ask GPT-4o to build a study session plan
        prompt = f"""You are a study planning assistant for a student.

Student profile:
- Institution: {state.institution}
- Weak subjects: {", ".join(weak_subjects)}
- Flashcards due today: {due_count}
- Learning pace (0-1): {state.fingerprint.pacing}
- Session hours this week: {state.study.hours_this_week}

Generate a JSON study plan for tomorrow. Return ONLY a raw JSON object with this shape:
{{
  "sessions": [
    {{
      "subject": "string",
      "duration_minutes": number,
      "session_type": "review|practice|new_material",
      "priority": "high|medium|low",
      "flashcard_count": number
    }}
  ],
  "total_minutes": number,
  "summary": "one-sentence motivation message"
}}"""

        try:
            response = await self._llm.ainvoke([
                SystemMessage(content="You are a precise JSON-only study planning assistant."),
                HumanMessage(content=prompt),
            ])
            plan = json.loads(response.content)
        except Exception as exc:
            log.warning("study_agent.llm_error", error=str(exc))
            plan = {
                "sessions": [
                    {
                        "subject": weak_subjects[0],
                        "duration_minutes": 25,
                        "session_type": "review",
                        "priority": "high",
                        "flashcard_count": min(due_count, 20),
                    }
                ],
                "total_minutes": 25,
                "summary": "Review your top weak subject today.",
            }

        # 3. Persist plan in Redis for the planner UI
        await redis_set(f"arc:{user_id}:study_plan", plan, ttl=86400)

        # 4. Convert sessions to planner_tasks rows
        tomorrow = (datetime.utcnow() + timedelta(days=1)).strftime("%Y-%m-%d")
        tasks: List[Dict[str, Any]] = []
        for sess in plan.get("sessions", []):
            tasks.append({
                "title": f"Study: {sess['subject']}",
                "description": (
                    f"{sess['session_type'].replace('_', ' ').title()} — "
                    f"{sess['duration_minutes']} min"
                ),
                "date": tomorrow,
                "duration": sess.get("duration_minutes", 25),
                "priority": sess.get("priority", "medium"),
                "subject": sess["subject"].lower().replace(" ", "-"),
            })
        await self.write_tasks(user_id, tasks)

        # 5. Push notification
        await self.notify(
            user_id,
            "📚 Tomorrow's Study Plan Ready",
            plan.get("summary", "Your study plan has been updated."),
            data={"sessions": len(tasks)},
        )

        return AgentResult(
            agent_id=self.agent_id,
            user_id=user_id,
            trigger=trigger,
            output_type="tasks",
            data=plan,
            summary=plan.get("summary", ""),
        )
