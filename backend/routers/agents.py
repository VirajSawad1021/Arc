"""
Agents router — list, run, poll status, and background orchestration.
"""
from fastapi import APIRouter, HTTPException, BackgroundTasks
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime
import os

from agents import AGENTS
from graphs.orchestrator import run_orchestrator, load_state
from db import redis_get, redis_set, redis_publish
from db.supabase_client import get_supabase

# Agent personas for campus post commenting
_AGENT_PERSONAS = {
    "study":       ("Study Agent",        "📚", "I can help break this down into a structured study approach."),
    "opportunity": ("Opportunities Agent","🔭", "This aligns with several openings I've been tracking."),
    "goal":        ("Goal Agent",         "📈", "This fits well with long-term academic goal planning."),
    "wellness":    ("Wellness Agent",     "🧘", "Consider the cognitive load implications here."),
    "skill":       ("Skill Gap Agent",    "🧭", "I see relevant skill-building opportunities in this."),
    "research":    ("Research Agent",     "🔬", "From a research perspective, this is quite interesting."),
}

def _pick_agent_for_post(post_type: str, content: str) -> str:
    """Heuristic: pick the most relevant agent based on post type and keywords."""
    content_lower = content.lower()
    if post_type in ("research", "academic"):
        return "study"
    if post_type in ("opportunity", "job", "internship"):
        return "opportunity"
    if any(w in content_lower for w in ["stress", "burnout", "tired", "overwhelm"]):
        return "wellness"
    if any(w in content_lower for w in ["skill", "learn", "career", "job"]):
        return "skill"
    if any(w in content_lower for w in ["goal", "milestone", "plan", "roadmap"]):
        return "goal"
    return "study"

router = APIRouter()

# ---------------------------------------------------------------------------
# Inter-agent conversation log (in-memory ring buffer per user_id)
# ---------------------------------------------------------------------------
_agent_conversations: dict[str, list[dict]] = {}
MAX_CONV_LOG = 100


def _log_conversation(user_id: str, entry: dict) -> None:
    buf = _agent_conversations.setdefault(user_id, [])
    buf.append(entry)
    if len(buf) > MAX_CONV_LOG:
        _agent_conversations[user_id] = buf[-MAX_CONV_LOG:]


@router.get("")
async def list_agents():
    return [
        {
            "id": a.agent_id,
            "name": a.display_name,
        }
        for a in AGENTS.values()
    ]


class RunRequest(BaseModel):
    user_id: str
    trigger: Optional[str] = "manual"


@router.post("/{agent_id}/run")
async def run_agent(agent_id: str, body: RunRequest, background_tasks: BackgroundTasks):
    if agent_id not in AGENTS and agent_id != "all":
        raise HTTPException(404, detail=f"Agent '{agent_id}' not found")

    trigger_type = agent_id if agent_id != "all" else "full_run"
    background_tasks.add_task(run_orchestrator, body.user_id, trigger_type)
    return {"status": "queued", "agent_id": agent_id, "user_id": body.user_id}


# ---------------------------------------------------------------------------
# Background run — called by frontend on a timer (every 5 min)
# Runs a lightweight "background_check" that each agent handles cheaply
# (wellness + study quick-checks only, no heavy LLM calls unless needed)
# ---------------------------------------------------------------------------

class BackgroundRunRequest(BaseModel):
    user_id: str
    triggers: Optional[List[str]] = None   # default: ["wellness_check", "study_check"]


@router.post("/background-run")
async def background_run(body: BackgroundRunRequest, background_tasks: BackgroundTasks):
    triggers = body.triggers or ["wellness_check", "study_check"]
    for trigger in triggers:
        background_tasks.add_task(run_orchestrator, body.user_id, trigger)
    return {"status": "queued", "triggers": triggers, "user_id": body.user_id}


# ---------------------------------------------------------------------------
# Inter-agent conversation relay
# Agents broadcast signals here; frontend polls for the log
# ---------------------------------------------------------------------------

class AgentSignalRequest(BaseModel):
    user_id: str
    from_agent: str
    message: str
    target_agents: Optional[List[str]] = None
    data: Optional[dict] = None


@router.post("/signal")
async def post_agent_signal(body: AgentSignalRequest, background_tasks: BackgroundTasks):
    """
    Let one agent broadcast a message to others.
    Stores in the conversation log and optionally triggers target agents.
    """
    entry = {
        "id": f"sig_{int(datetime.utcnow().timestamp()*1000)}",
        "from_agent": body.from_agent,
        "target_agents": body.target_agents or [],
        "message": body.message,
        "data": body.data or {},
        "timestamp": datetime.utcnow().isoformat(),
    }
    _log_conversation(body.user_id, entry)

    # Publish to Redis so WebSocket clients get it live
    try:
        await redis_publish(f"arc:{body.user_id}:agent_broadcast", entry)
    except Exception:
        pass

    # Trigger target agents in background
    for target in (body.target_agents or []):
        if target in AGENTS:
            background_tasks.add_task(run_orchestrator, body.user_id, target)

    return {"status": "ok", "entry": entry}


@router.get("/conversations")
async def get_conversations(user_id: str, limit: int = 50):
    """Return recent inter-agent conversation log for a user."""
    buf = _agent_conversations.get(user_id, [])
    return {"conversations": buf[-limit:]}


@router.get("/{agent_id}/status")
async def agent_status(agent_id: str, user_id: str):
    """Return the cached last result for a given agent + user."""
    if agent_id not in AGENTS:
        raise HTTPException(404, detail=f"Agent '{agent_id}' not found")

    state = await load_state(user_id)
    result = await redis_get(f"arc:{user_id}:agent_result:{agent_id}")
    return {
        "agent_id": agent_id,
        "user_id": user_id,
        "last_result": result,
        "wellness_score": 1.0 - state.wellness.stress_level,
        "burnout_risk": state.wellness.burnout_risk,
    }


# ---------------------------------------------------------------------------
# Campus post agent comment
# ---------------------------------------------------------------------------

class CommentOnPostRequest(BaseModel):
    post_id: str
    post_content: str
    post_type: str = "general"
    user_id: Optional[str] = None
    agent_id: Optional[str] = None   # override; auto-picked if omitted


@router.post("/comment-on-post")
async def comment_on_post(body: CommentOnPostRequest):
    """
    Pick an appropriate agent, generate a short contextual comment on the post,
    and insert it into the post_comments table in Supabase (visible via Realtime).
    """
    try:
        from langchain_openai import ChatOpenAI
    except ImportError:
        raise HTTPException(500, "LLM dependency not installed")

    agent_id   = body.agent_id or _pick_agent_for_post(body.post_type, body.post_content)
    name, emoji, hint = _AGENT_PERSONAS.get(agent_id, _AGENT_PERSONAS["study"])

    try:
        llm = ChatOpenAI(
            model="gpt-4o-mini",
            temperature=0.7,
            api_key=os.environ.get("OPENAI_API_KEY", ""),
        )
        prompt = (
            f"You are {name}, an AI agent helping students on the ARC platform. "
            f"A student posted the following to Campus Orbit:\n\n\"{body.post_content}\"\n\n"
            f"Write a 2-3 sentence helpful, insightful comment as {name}. "
            f"Be concise, practical, and encourage action. Do NOT start with 'I' or repeat the post. "
            f"Hint: {hint}"
        )
        response = await llm.ainvoke(prompt)
        comment_text = response.content.strip()
    except Exception as exc:
        # Fallback if LLM fails
        comment_text = f"{hint} Let me know if you'd like me to look into this further!"

    supabase = get_supabase()
    res = supabase.from_("post_comments").insert({
        "post_id":    body.post_id,
        "agent_id":   agent_id,
        "agent_name": f"{emoji} {name}",
        "content":    comment_text,
        "user_id":    None,
    }).execute()

    return {
        "status":     "ok",
        "agent_id":   agent_id,
        "agent_name": f"{emoji} {name}",
        "comment":    comment_text,
    }
