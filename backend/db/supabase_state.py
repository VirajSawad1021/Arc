"""
Supabase-backed key/value state store — drop-in replacement for redis_client.py.

All ARC agents call redis_get / redis_set / redis_delete / redis_publish.
This module satisfies those call-sites while persisting data in the
`agent_state` table in Supabase instead of Redis.

Table DDL (also in 005_agent_state.sql):
  CREATE TABLE public.agent_state (
    key        TEXT PRIMARY KEY,
    value      JSONB NOT NULL DEFAULT '{}',
    expires_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );

Signatures are intentionally identical to redis_client.py so no
call-sites need to change.
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any, Optional

import structlog

from .supabase_client import get_supabase

log = structlog.get_logger()


# ---------------------------------------------------------------------------
# Compatibility stub
# ---------------------------------------------------------------------------

async def get_redis() -> None:  # noqa: D401
    """Stub kept for import compatibility — Redis is no longer used."""
    log.debug("supabase_state.get_redis_stub_called")
    return None


# ---------------------------------------------------------------------------
# Core KV operations
# ---------------------------------------------------------------------------

async def redis_get(key: str) -> Optional[Any]:
    """Return the stored value for *key*, or None if missing / expired."""
    try:
        supabase = get_supabase()
        resp = (
            supabase.table("agent_state")
            .select("value, expires_at")
            .eq("key", key)
            .maybe_single()
            .execute()
        )
        if not resp.data:
            return None

        row = resp.data
        if row.get("expires_at"):
            expires = datetime.fromisoformat(row["expires_at"].replace("Z", "+00:00"))
            if datetime.now(timezone.utc) > expires:
                # Lazy-delete expired entry
                supabase.table("agent_state").delete().eq("key", key).execute()
                return None

        return row["value"]
    except Exception as exc:
        log.warning("supabase_state.get_error", key=key, error=str(exc))
        return None


async def redis_set(key: str, value: Any, ttl: Optional[int] = None) -> None:
    """Upsert *value* into `agent_state`.  Optional *ttl* in seconds."""
    try:
        supabase = get_supabase()
        expires_at: Optional[str] = None
        if ttl:
            expires_at = (
                datetime.now(timezone.utc) + timedelta(seconds=ttl)
            ).isoformat()

        supabase.table("agent_state").upsert(
            {
                "key": key,
                "value": value,
                "expires_at": expires_at,
                "updated_at": datetime.now(timezone.utc).isoformat(),
            },
            on_conflict="key",
        ).execute()
    except Exception as exc:
        log.warning("supabase_state.set_error", key=key, error=str(exc))


async def redis_delete(key: str) -> None:
    """Remove *key* from `agent_state`."""
    try:
        supabase = get_supabase()
        supabase.table("agent_state").delete().eq("key", key).execute()
    except Exception as exc:
        log.warning("supabase_state.delete_error", key=key, error=str(exc))


async def redis_publish(channel: str, message: Any) -> None:  # noqa: D401
    """
    No-op — kept for interface compatibility.

    Notifications are already written to Supabase by BaseAgent.notify(),
    and Supabase Realtime on the `notifications` table broadcasts them
    to connected browser clients without needing Redis pub/sub.
    """
    log.debug("supabase_state.publish_noop", channel=channel)
