"""
APScheduler cron jobs.

Jobs:
  - Nightly study plan    23:00 UTC  — study_agent for all active users
  - Hourly wellness       */1h       — wellness_agent for all active users
  - Weekly opportunities  Mon 06:00  — opportunity_agent for all active users
  - Weekly research       Sun 07:00  — research_agent for all active users
"""
from __future__ import annotations

import structlog
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger

from db import get_supabase
from graphs.orchestrator import run_orchestrator

log = structlog.get_logger()
_scheduler: AsyncIOScheduler | None = None


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

async def _active_user_ids() -> list[str]:
    """Return IDs of all users whose `active` flag is true."""
    try:
        supabase = get_supabase()
        resp = supabase.table("profiles").select("id").eq("active", True).execute()
        return [row["id"] for row in (resp.data or [])]
    except Exception as exc:
        log.warning("scheduler.fetch_users_error", error=str(exc))
        return []


async def _run_for_all(trigger_type: str) -> None:
    user_ids = await _active_user_ids()
    log.info("scheduler.job_start", trigger=trigger_type, users=len(user_ids))
    for uid in user_ids:
        try:
            await run_orchestrator(uid, trigger_type)
        except Exception as exc:
            log.error("scheduler.job_error", user_id=uid, trigger=trigger_type, error=str(exc))


# ---------------------------------------------------------------------------
# Scheduled tasks
# ---------------------------------------------------------------------------

async def job_nightly_study() -> None:
    await _run_for_all("study_check")


async def job_hourly_wellness() -> None:
    await _run_for_all("wellness_check")


async def job_weekly_opportunities() -> None:
    await _run_for_all("opportunity")


async def job_weekly_research() -> None:
    await _run_for_all("research")


# ---------------------------------------------------------------------------
# Lifecycle
# ---------------------------------------------------------------------------

async def start_scheduler() -> None:
    global _scheduler
    _scheduler = AsyncIOScheduler()

    _scheduler.add_job(
        job_nightly_study,
        CronTrigger(hour=23, minute=0),
        id="nightly_study",
        replace_existing=True,
    )
    _scheduler.add_job(
        job_hourly_wellness,
        CronTrigger(minute=0),   # every hour at :00
        id="hourly_wellness",
        replace_existing=True,
    )
    _scheduler.add_job(
        job_weekly_opportunities,
        CronTrigger(day_of_week="mon", hour=6, minute=0),
        id="weekly_opportunities",
        replace_existing=True,
    )
    _scheduler.add_job(
        job_weekly_research,
        CronTrigger(day_of_week="sun", hour=7, minute=0),
        id="weekly_research",
        replace_existing=True,
    )

    _scheduler.start()
    log.info("scheduler.started", jobs=len(_scheduler.get_jobs()))


async def shutdown_scheduler() -> None:
    global _scheduler
    if _scheduler and _scheduler.running:
        _scheduler.shutdown(wait=False)
        log.info("scheduler.stopped")
