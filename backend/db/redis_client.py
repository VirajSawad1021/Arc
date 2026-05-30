"""
Redis client — async wrapper using redis-py.
"""
from __future__ import annotations

import json
from typing import Any, Optional

import redis.asyncio as aioredis

from config import get_settings

_pool: Optional[aioredis.Redis] = None


async def get_redis() -> aioredis.Redis:
    global _pool
    if _pool is None:
        s = get_settings()
        _pool = aioredis.from_url(s.redis_url, decode_responses=True)
    return _pool


async def redis_get(key: str) -> Optional[Any]:
    r = await get_redis()
    raw = await r.get(key)
    return json.loads(raw) if raw else None


async def redis_set(key: str, value: Any, ttl: Optional[int] = None) -> None:
    r = await get_redis()
    s = get_settings()
    serialized = json.dumps(value, default=str)
    await r.set(key, serialized, ex=ttl or s.redis_state_ttl)


async def redis_delete(key: str) -> None:
    r = await get_redis()
    await r.delete(key)


async def redis_publish(channel: str, message: Any) -> None:
    r = await get_redis()
    await r.publish(channel, json.dumps(message, default=str))
