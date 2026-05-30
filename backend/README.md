# ARC Backend

FastAPI + LangGraph multi-agent orchestration server for the ARC academic platform.

## Quick Start

```bash
cd backend

# 1. Create and activate a virtual environment
python -m venv .venv
# Windows
.venv\Scripts\activate
# macOS / Linux
source .venv/bin/activate

# 2. Install dependencies
pip install -r requirements.txt

# 3. Copy env file and fill in secrets
cp .env.example .env

# 4. Run the server (hot-reload)
uvicorn main:app --reload --port 8000
```

API docs available at **http://localhost:8000/docs**

---

## Architecture

```
backend/
├── main.py                  FastAPI app entry point
├── config.py                Pydantic Settings (reads .env)
│
├── db/
│   ├── supabase_client.py   Service-role Supabase client
│   └── redis_client.py      Async Redis helpers
│
├── state/
│   └── student_state.py     StudentState Pydantic model (stored in Redis)
│
├── agents/
│   ├── base.py              BaseAgent + AgentResult
│   ├── study_agent.py       SM-2 spaced-repetition & session planning
│   ├── flow_agent.py        Daily planner / time-block writer
│   ├── wellness_agent.py    Cognitive load monitor & burnout detector
│   ├── opportunity_agent.py Firecrawl scraper + opportunity matcher
│   ├── research_agent.py    OpenAlex paper discovery
│   ├── skill_agent.py       Skill-gap detection vs career goal
│   ├── match_agent.py       Open Orbit talent card broadcaster
│   └── goal_agent.py        Milestone tracker & nudge generator
│
├── graphs/
│   └── orchestrator.py      LangGraph StateGraph with conditional routing
│
├── routers/
│   ├── health.py            GET /health, GET /metrics
│   ├── auth.py              POST /auth/verify, GET /auth/me
│   ├── agents.py            GET /agents, POST /agents/{id}/run
│   ├── tasks.py             CRUD /tasks
│   └── notifications.py     POST /notifications/push, GET /notifications
│
├── scheduler/
│   └── cron.py              APScheduler jobs (nightly, hourly, weekly)
│
└── ws/
    └── manager.py           WebSocket endpoint + Redis pub-sub bridge
```

## Agent Triggers

| Trigger | Agents |
|---|---|
| `study_check` | StudyAgent |
| `wellness_check` | WellnessAgent |
| `planner` | FlowAgent |
| `opportunity` | OpportunityAgent |
| `research` | ResearchAgent |
| `skill_check` | SkillAgent |
| `match` | MatchAgent |
| `goal_check` | GoalAgent |
| `full_run` | All agents sequentially |

## Cron Schedule (UTC)

| Job | Schedule |
|---|---|
| Nightly study plan | Every day at 23:00 |
| Hourly wellness check | Every hour at :00 |
| Weekly opportunities | Monday 06:00 |
| Weekly research | Sunday 07:00 |

## WebSocket

Connect at `ws://localhost:8000/ws/{user_id}` to receive real-time agent
notifications.  Send `ping`, receive `pong` to keep the connection alive.

## Required Supabase Tables

| Table | Key columns |
|---|---|
| `profiles` | `id`, `skills`, `career_goal`, `active` |
| `tasks` | `id`, `user_id`, `title`, `status`, `due_date`, `priority`, `category` |
| `notifications` | `id`, `user_id`, `title`, `message`, `read` |
| `goals` | `id`, `user_id`, `title`, `deadline`, `progress_pct`, `status` |
| `orbit_profiles` | `user_id`, `headline`, `bio`, `skills_highlight`, `availability` |
| `orbit_matches` | `id`, `initiator_user_id`, `target_user_id`, `status` |
