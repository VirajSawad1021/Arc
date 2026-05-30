"""
LangGraph orchestrator.

Builds a StateGraph where each of the 8 ARC agents is a node.
Routing is driven by `trigger_type` embedded in StudentState:

  "study_check"    → study_agent
  "wellness_check" → wellness_agent
  "planner"        → flow_agent
  "opportunity"    → opportunity_agent
  "research"       → research_agent
  "skill_check"    → skill_agent
  "match"          → match_agent
  "goal_check"     → goal_agent
  "full_run"       → all agents sequentially (default)
"""
from __future__ import annotations

import asyncio
from typing import Any, Dict, Optional

import structlog
from langgraph.graph import StateGraph, END

from agents import AGENTS, AgentResult
from db import redis_get, redis_set, get_supabase
from state.student_state import StudentState

log = structlog.get_logger()

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

async def load_state(user_id: str) -> StudentState:
    """Load StudentState from Supabase agent_state, then overlay latest wellness data."""
    data = await redis_get(StudentState.redis_key(user_id))
    if data:
        state = StudentState(**data)
    else:
        state = StudentState(user_id=user_id, name="Student")

    # Overlay latest burnout data from wellness_snapshots so cross-agent
    # signals (wellness → flow) work even across separate orchestrator runs.
    try:
        supabase = get_supabase()
        snap = (
            supabase.table("wellness_snapshots")
            .select("burnout_score, stress_level")
            .eq("user_id", user_id)
            .maybe_single()
            .execute()
        )
        if snap.data:
            row = snap.data
            if row.get("burnout_score") is not None:
                state.wellness.burnout_risk = float(row["burnout_score"])
            if row.get("stress_level") is not None:
                state.wellness.stress_level = float(row["stress_level"])
    except Exception as exc:
        log.warning("load_state.wellness_overlay_error", user_id=user_id, error=str(exc))

    return state


async def save_state(state: StudentState) -> None:
    await redis_set(StudentState.redis_key(state.user_id), state.model_dump_json_safe())


# ---------------------------------------------------------------------------
# Node functions (one per agent)
# ---------------------------------------------------------------------------

def _make_node(agent_id: str):
    """Factory: returns an async node function for a given agent."""
    agent = AGENTS[agent_id]

    async def node(graph_state: Dict[str, Any]) -> Dict[str, Any]:
        user_id: str = graph_state["user_id"]
        state: StudentState = graph_state["student_state"]
        trigger: str = graph_state.get("trigger_type", "manual")

        try:
            result: AgentResult = await agent.run(user_id, state, trigger)
            results: Dict[str, Any] = graph_state.get("results", {})
            results[agent_id] = result.model_dump(mode="json")
            return {**graph_state, "results": results}
        except Exception as exc:
            log.error("orchestrator.node_error", agent=agent_id, error=str(exc))
            return graph_state

    node.__name__ = agent_id
    return node


# ---------------------------------------------------------------------------
# Router
# ---------------------------------------------------------------------------

TRIGGER_MAP: Dict[str, list[str]] = {
    "study_check":    ["study_agent"],
    "wellness_check": ["wellness_agent"],
    "planner":        ["flow_agent"],
    "opportunity":    ["opportunity_agent"],
    "research":       ["research_agent"],
    "skill_check":    ["skill_agent"],
    "match":          ["match_agent"],
    "goal_check":     ["goal_agent"],
    "full_run":       list(AGENTS.keys()),
}

ALL_AGENTS_CHAIN = list(AGENTS.keys())


def router(state: Dict[str, Any]) -> str:
    trigger = state.get("trigger_type", "full_run")
    agents_chain = TRIGGER_MAP.get(trigger, ALL_AGENTS_CHAIN)
    executed = state.get("executed_agents", [])
    for agent_id in agents_chain:
        if agent_id not in executed:
            state.setdefault("executed_agents", []).append(agent_id)
            return agent_id
    return END


# ---------------------------------------------------------------------------
# Build graph
# ---------------------------------------------------------------------------

def build_graph() -> Any:
    graph = StateGraph(dict)

    # Add one node per agent
    for agent_id in AGENTS:
        graph.add_node(agent_id, _make_node(agent_id))

    # Entry point via router
    graph.set_entry_point("__router__")
    graph.add_node("__router__", lambda s: s)  # pass-through
    graph.add_conditional_edges("__router__", router, {
        **{agent_id: agent_id for agent_id in AGENTS},
        END: END,
    })

    # After each agent → back to router (to pick next)
    for agent_id in AGENTS:
        graph.add_conditional_edges(agent_id, router, {
            **{aid: aid for aid in AGENTS},
            END: END,
        })

    return graph.compile()


# Compiled graph singleton
_graph = None


def get_graph():
    global _graph
    if _graph is None:
        _graph = build_graph()
    return _graph


# ---------------------------------------------------------------------------
# Public entry point
# ---------------------------------------------------------------------------

async def run_orchestrator(
    user_id: str,
    trigger_type: str = "full_run",
    extra: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """
    Load student state, run the appropriate agent(s), persist updated state.
    Returns a dict with all agent results.
    """
    student_state = await load_state(user_id)
    student_state.trigger_type = trigger_type

    initial: Dict[str, Any] = {
        "user_id": user_id,
        "trigger_type": trigger_type,
        "student_state": student_state,
        "results": {},
        "executed_agents": [],
        **(extra or {}),
    }

    graph = get_graph()
    final_state = await graph.ainvoke(initial)

    await save_state(student_state)

    return final_state.get("results", {})
