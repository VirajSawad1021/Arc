"""
ARC Backend — FastAPI entry point.

Starts the multi-agent orchestration server. Agents run on schedules, event
triggers, and manual invocations. Results are pushed to Supabase and broadcast
over WebSocket to the Next.js frontend.

Run:
    uvicorn main:app --reload --port 8000
"""
from __future__ import annotations

import asyncio
import logging
from contextlib import asynccontextmanager

import structlog
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from config import Settings
from routers import agents, tasks, notifications, health, auth
from scheduler.cron import start_scheduler, shutdown_scheduler
from ws.manager import ws_router

settings = Settings()
log = structlog.get_logger()


# ── Lifecycle (modern lifespan context manager) ──────────────────────────────
@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup logic runs before yield; shutdown logic runs after."""
    log.info("arc_backend_starting", env=settings.app_env)
    await start_scheduler()
    log.info("arc_backend_ready", port=8000)
    yield
    await shutdown_scheduler()
    log.info("arc_backend_stopped")


# ── App ──────────────────────────────────────────────────────────────────────
app = FastAPI(
    title="ARC Agent API",
    description="Multi-agent backend for the ARC academic platform",
    version="0.1.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# ── CORS ─────────────────────────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Routers ──────────────────────────────────────────────────────────────────
app.include_router(health.router, tags=["Health"])
app.include_router(auth.router,   prefix="/auth",           tags=["Auth"])
app.include_router(agents.router, prefix="/agents",         tags=["Agents"])
app.include_router(tasks.router,  prefix="/tasks",          tags=["Tasks"])
app.include_router(notifications.router, prefix="/notifications", tags=["Notifications"])
app.include_router(ws_router,     prefix="/ws",             tags=["WebSocket"])
