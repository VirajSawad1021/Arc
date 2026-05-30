"""
SkillAgent — Gap detection between current skills and career path requirements.

Reads the student's stated skills from Supabase profile and compares them
against the target role's typical requirements via GPT-4o.
"""
from __future__ import annotations

import json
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


class SkillAgent(BaseAgent):
    agent_id = "skill_agent"
    display_name = "Skill Gap Agent"

    def __init__(self) -> None:
        self._llm = ChatOpenAI(
            api_key=settings.openai_api_key,
            model=settings.openai_model,
            temperature=0.3,
        )

    async def _fetch_profile(self, user_id: str) -> Dict[str, Any]:
        try:
            supabase = get_supabase()
            resp = (
                supabase.table("profiles")
                .select("skills, career_goal")
                .eq("id", user_id)
                .single()
                .execute()
            )
            return resp.data or {}
        except Exception as exc:
            log.warning("skill_agent.fetch_profile_error", error=str(exc))
            return {}

    async def run(
        self,
        user_id: str,
        state: StudentState,
        trigger: str = "manual",
    ) -> AgentResult:
        log.info("skill_agent.run", user_id=user_id, trigger=trigger)

        profile = await self._fetch_profile(user_id)
        current_skills: List[str] = profile.get("skills") or []
        career_goal: str = profile.get("career_goal") or "Software Engineer"

        prompt = f"""You are a career skills advisor.

Student's current skills: {", ".join(current_skills) or "None listed"}
Career goal: {career_goal}

Identify the top 5 skill gaps and suggest one actionable learning resource per gap.
Return ONLY raw JSON:
{{
  "gaps": [
    {{
      "skill": "string",
      "importance": "critical|important|nice-to-have",
      "resource": "string (course/book/project suggestion)"
    }}
  ],
  "summary": "one-sentence overall assessment"
}}"""

        try:
            resp = await self._llm.ainvoke([
                SystemMessage(content="You are a precise JSON-only career skills advisor."),
                HumanMessage(content=prompt),
            ])
            result = json.loads(resp.content)
        except Exception as exc:
            log.warning("skill_agent.llm_error", error=str(exc))
            result = {"gaps": [], "summary": "Skill analysis unavailable."}

        gaps: List[Dict[str, Any]] = result.get("gaps", [])

        # Write learning tasks for critical gaps
        tasks = [
            {
                "title": f"Learn: {g['skill']}",
                "description": g.get("resource", ""),
                "priority": "high" if g.get("importance") == "critical" else "medium",
                "status": "pending",
                "category": "skill",
                "metadata": g,
            }
            for g in gaps
            if g.get("importance") in ("critical", "important")
        ]
        if tasks:
            await self.write_tasks(user_id, tasks)

        await self.notify(
            user_id,
            "🧠 Skill Gap Report",
            result.get("summary", "Your skill analysis is ready."),
            data={"gap_count": len(gaps)},
        )

        return AgentResult(
            agent_id=self.agent_id,
            user_id=user_id,
            trigger=trigger,
            output_type="tasks",
            data=result,
            summary=result.get("summary", ""),
        )
