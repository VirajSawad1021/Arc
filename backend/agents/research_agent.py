"""
ResearchAgent — Academic paper discovery & RAG-based summarisation.

On cron (weekly) it discovers relevant papers via OpenAlex free API.
On-demand it can summarise a paper the user uploaded.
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

OPENALEX_URL = "https://api.openalex.org/works"


class ResearchAgent(BaseAgent):
    agent_id = "research_agent"
    display_name = "Research Agent"

    def __init__(self) -> None:
        self._llm = ChatOpenAI(
            api_key=settings.openai_api_key,
            model=settings.openai_model,
            temperature=0.3,
        )

    async def _search_papers(self, query: str, limit: int = 5) -> List[Dict[str, Any]]:
        """Search OpenAlex for recent papers matching a query."""
        try:
            async with httpx.AsyncClient(timeout=15) as client:
                resp = await client.get(
                    OPENALEX_URL,
                    params={
                        "search": query,
                        "per-page": limit,
                        "sort": "publication_date:desc",
                        "filter": "is_oa:true",
                        "select": "title,doi,publication_date,open_access,abstract_inverted_index",
                    },
                )
                resp.raise_for_status()
                data = resp.json()
                return data.get("results", [])
        except Exception as exc:
            log.warning("research_agent.search_error", error=str(exc))
            return []

    async def run(
        self,
        user_id: str,
        state: StudentState,
        trigger: str = "cron",
        extra: Dict[str, Any] | None = None,
    ) -> AgentResult:
        log.info("research_agent.run", user_id=user_id, trigger=trigger)

        subjects = state.study.weak_subjects or ["Computer Science"]
        search_query = " ".join(subjects[:2])

        papers = await self._search_papers(search_query)

        if not papers:
            return AgentResult(
                agent_id=self.agent_id,
                user_id=user_id,
                trigger=trigger,
                output_type="notification",
                data={"papers": []},
                summary="No new papers found this week.",
            )

        # Build a compact paper list for GPT
        paper_summaries = []
        for p in papers[:5]:
            title = p.get("title", "Untitled")
            doi = p.get("doi", "")
            date = p.get("publication_date", "")
            paper_summaries.append(f"- {title} ({date}) DOI: {doi}")

        papers_text = "\n".join(paper_summaries)
        prompt = f"""You are an academic research assistant.

Student's focus areas: {search_query}

Recent open-access papers:
{papers_text}

Pick the 2 most relevant papers and for each write a 1-sentence reading recommendation.
Return ONLY raw JSON:
{{
  "picks": [
    {{"title": "...", "doi": "...", "why": "..."}}
  ]
}}"""

        try:
            resp = await self._llm.ainvoke([
                SystemMessage(content="You are a precise JSON-only academic advisor."),
                HumanMessage(content=prompt),
            ])
            picks = json.loads(resp.content).get("picks", [])
        except Exception as exc:
            log.warning("research_agent.llm_error", error=str(exc))
            picks = []

        # Write reading tasks
        tasks = [
            {
                "title": f"Read: {p['title'][:60]}",
                "description": p.get("why", ""),
                "priority": "low",
                "status": "pending",
                "category": "research",
                "metadata": p,
            }
            for p in picks
        ]
        if tasks:
            await self.write_tasks(user_id, tasks)
            await self.notify(
                user_id,
                "📄 New Papers to Read",
                f"{len(picks)} papers match your current focus.",
                data={"picks": picks},
            )

        return AgentResult(
            agent_id=self.agent_id,
            user_id=user_id,
            trigger=trigger,
            output_type="tasks",
            data={"picks": picks, "total_found": len(papers)},
            summary=f"Found {len(papers)} papers, recommended {len(picks)}.",
        )
