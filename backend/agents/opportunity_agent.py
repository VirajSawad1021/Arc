"""
OpportunityAgent — Scrape + rank opportunities (jobs, internships, grants, hackathons).

Uses Firecrawl to discover fresh listings, then scores them against the
student's profile via GPT-4o.  Writes top matches as tasks/notifications.
"""
from __future__ import annotations

import json
from typing import Any, Dict, List

import httpx
import structlog
from langchain_openai import ChatOpenAI
from langchain_core.messages import HumanMessage, SystemMessage

from config import get_settings
from state import StudentState
from .base import AgentResult, BaseAgent

log = structlog.get_logger()
settings = get_settings()

FIRECRAWL_BASE = "https://api.firecrawl.dev/v1"
OPPORTUNITY_SOURCES = [
    "https://devpost.com/hackathons",
    "https://www.idealist.org/en/internships",
]


class OpportunityAgent(BaseAgent):
    agent_id = "opportunity_agent"
    display_name = "Opportunity Agent"

    def __init__(self) -> None:
        self._llm = ChatOpenAI(
            api_key=settings.openai_api_key,
            model=settings.openai_model,
            temperature=0.3,
        )

    async def _scrape(self, url: str) -> str:
        """Scrape a URL via Firecrawl and return markdown content."""
        if not settings.firecrawl_api_key:
            return ""
        async with httpx.AsyncClient(timeout=30) as client:
            resp = await client.post(
                f"{FIRECRAWL_BASE}/scrape",
                headers={"Authorization": f"Bearer {settings.firecrawl_api_key}"},
                json={"url": url, "formats": ["markdown"]},
            )
            resp.raise_for_status()
            data = resp.json()
            return data.get("data", {}).get("markdown", "")

    async def run(
        self,
        user_id: str,
        state: StudentState,
        trigger: str = "cron",
    ) -> AgentResult:
        log.info("opportunity_agent.run", user_id=user_id, trigger=trigger)

        # 1. Scrape sources (best-effort)
        scraped_chunks: List[str] = []
        for url in OPPORTUNITY_SOURCES:
            try:
                chunk = await self._scrape(url)
                if chunk:
                    scraped_chunks.append(chunk[:3000])  # keep token budget manageable
            except Exception as exc:
                log.warning("opportunity_agent.scrape_error", url=url, error=str(exc))

        combined = "\n\n---\n\n".join(scraped_chunks) if scraped_chunks else "No scraped content available."

        # 2. Ask GPT-4o to rank + filter
        profile_str = (
            f"Institution: {state.institution}, Role: {state.role}, "
            f"Subjects: {', '.join(state.study.weak_subjects or ['General'])}"
        )
        prompt = f"""You are an opportunity matching assistant.

Student profile: {profile_str}

Below is scraped opportunity listings (markdown):
{combined[:6000]}

Extract and rank the TOP 3 most relevant opportunities.
Return ONLY raw JSON:
{{
  "opportunities": [
    {{
      "title": "string",
      "type": "internship|hackathon|grant|job|scholarship",
      "relevance_score": 0.0-1.0,
      "deadline": "YYYY-MM-DD or null",
      "url": "string",
      "why": "one sentence"
    }}
  ]
}}"""

        try:
            resp = await self._llm.ainvoke([
                SystemMessage(content="You are a precise JSON-only opportunity matcher."),
                HumanMessage(content=prompt),
            ])
            result = json.loads(resp.content)
        except Exception as exc:
            log.warning("opportunity_agent.llm_error", error=str(exc))
            result = {"opportunities": []}

        opportunities: List[Dict[str, Any]] = result.get("opportunities", [])

        # 3. Write top opportunities as tasks
        tasks = []
        for opp in opportunities[:3]:
            tasks.append({
                "title": f"Apply: {opp.get('title', 'Opportunity')}",
                "description": opp.get("why", ""),
                "due_date": opp.get("deadline"),
                "priority": "high" if opp.get("relevance_score", 0) > 0.8 else "medium",
                "status": "pending",
                "category": "opportunity",
                "metadata": opp,
            })
        if tasks:
            await self.write_tasks(user_id, tasks)
            await self.notify(
                user_id,
                "🚀 New Opportunities Found",
                f"{len(tasks)} new opportunities match your profile.",
                data={"count": len(tasks)},
            )

        return AgentResult(
            agent_id=self.agent_id,
            user_id=user_id,
            trigger=trigger,
            output_type="tasks",
            data=result,
            summary=f"Found {len(opportunities)} opportunities.",
        )
