"""
MatchAgent — Open Orbit profile broadcast.

Reads the student's profile and broadcasts a structured 'talent card'
to the Open Orbit feature.  Also surfaces incoming match requests from
other users/organisations stored in Supabase.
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


class MatchAgent(BaseAgent):
    agent_id = "match_agent"
    display_name = "Match Agent"

    def __init__(self) -> None:
        self._llm = ChatOpenAI(
            api_key=settings.openai_api_key,
            model=settings.openai_model,
            temperature=0.4,
        )

    async def _fetch_profile(self, user_id: str) -> Dict[str, Any]:
        try:
            supabase = get_supabase()
            resp = (
                supabase.table("profiles")
                .select("*")
                .eq("id", user_id)
                .single()
                .execute()
            )
            return resp.data or {}
        except Exception as exc:
            log.warning("match_agent.fetch_profile_error", error=str(exc))
            return {}

    async def run(
        self,
        user_id: str,
        state: StudentState,
        trigger: str = "manual",
    ) -> AgentResult:
        log.info("match_agent.run", user_id=user_id, trigger=trigger)

        profile = await self._fetch_profile(user_id)

        # Build talent card via GPT
        prompt = f"""You are a talent card generator for a student collaboration platform.

Profile data: {json.dumps(profile, default=str)[:2000]}
Institution: {state.institution}

Generate a compelling talent card for the Open Orbit platform.
Return ONLY raw JSON:
{{
  "headline": "string (max 12 words)",
  "bio": "string (max 40 words)",
  "skills_highlight": ["string", ...],
  "looking_for": ["collaboration", "mentorship", "internship", ...],
  "availability": "available|busy|open-to-opportunities"
}}"""

        try:
            resp = await self._llm.ainvoke([
                SystemMessage(content="You are a precise JSON-only talent card generator."),
                HumanMessage(content=prompt),
            ])
            card = json.loads(resp.content)
        except Exception as exc:
            log.warning("match_agent.llm_error", error=str(exc))
            card = {
                "headline": "Student looking for opportunities",
                "bio": "Passionate learner seeking collaborations.",
                "skills_highlight": [],
                "looking_for": ["collaboration"],
                "availability": "available",
            }

        # Upsert talent card to Supabase `orbit_profiles` table
        try:
            supabase = get_supabase()
            supabase.table("orbit_profiles").upsert({
                "user_id": user_id,
                **card,
                "updated_at": datetime.utcnow().isoformat(),
            }).execute()
        except Exception as exc:
            log.warning("match_agent.upsert_error", error=str(exc))

        # Cache for quick UI reads
        await redis_set(f"arc:{user_id}:orbit_card", card, ttl=3600)

        # Check for incoming match requests
        incoming: List[Dict[str, Any]] = []
        try:
            supabase = get_supabase()
            resp2 = (
                supabase.table("orbit_matches")
                .select("*")
                .eq("target_user_id", user_id)
                .eq("status", "pending")
                .limit(5)
                .execute()
            )
            incoming = resp2.data or []
        except Exception as exc:
            log.warning("match_agent.fetch_matches_error", error=str(exc))

        if incoming:
            await self.notify(
                user_id,
                "🌐 New Connection Requests",
                f"You have {len(incoming)} new connection request(s) on Open Orbit.",
                data={"count": len(incoming)},
            )

        return AgentResult(
            agent_id=self.agent_id,
            user_id=user_id,
            trigger=trigger,
            output_type="match",
            data={"card": card, "incoming_requests": len(incoming)},
            summary=card.get("headline", ""),
        )
