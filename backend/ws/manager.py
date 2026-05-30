"""
WebSocket manager — per-user connection map + Redis pub-sub bridge.

The FastAPI WebSocket endpoint lives at `/ws/{user_id}`.
When a client connects:
  1. Its WebSocket is registered in the in-memory `ConnectionManager`.
  2. A Redis subscriber for channel `arc:{user_id}:notifications` is started.
  3. Any message published to that channel is forwarded to the WebSocket.
"""
from __future__ import annotations

import asyncio
import json
from typing import Dict, List

import structlog
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from starlette.websockets import WebSocketState

from config import get_settings
from db import get_redis

log = structlog.get_logger()
settings = get_settings()


class ConnectionManager:
    """Thread-safe in-memory registry of live WebSocket connections."""

    def __init__(self) -> None:
        self._sockets: Dict[str, List[WebSocket]] = {}

    def register(self, user_id: str, ws: WebSocket) -> None:
        self._sockets.setdefault(user_id, []).append(ws)
        log.info("ws.connected", user_id=user_id, total=len(self._sockets[user_id]))

    def deregister(self, user_id: str, ws: WebSocket) -> None:
        sockets = self._sockets.get(user_id, [])
        if ws in sockets:
            sockets.remove(ws)
        if not sockets:
            self._sockets.pop(user_id, None)
        log.info("ws.disconnected", user_id=user_id)

    async def broadcast(self, user_id: str, payload: dict) -> None:
        """Send `payload` to all open sockets for a user."""
        sockets = self._sockets.get(user_id, [])
        dead: List[WebSocket] = []
        for ws in sockets:
            try:
                if ws.client_state == WebSocketState.CONNECTED:
                    await ws.send_json(payload)
            except Exception as exc:
                log.warning("ws.broadcast_error", user_id=user_id, error=str(exc))
                dead.append(ws)
        for ws in dead:
            self.deregister(user_id, ws)


# Singleton
manager = ConnectionManager()


# ---------------------------------------------------------------------------
# Redis subscriber coroutine
# ---------------------------------------------------------------------------

async def _redis_listener(user_id: str) -> None:
    """
    Subscribe to `arc:{user_id}:notifications` and forward messages.

    No-op when Redis is unavailable (replaced by Supabase Realtime).
    Notifications written to the `notifications` table are broadcast
    to browser clients via Supabase Realtime table subscriptions instead.
    """
    channel = f"arc:{user_id}:notifications"
    redis_client = await get_redis()
    if redis_client is None:
        log.debug(
            "ws.redis_listener_skipped",
            user_id=user_id,
            reason="Redis replaced by Supabase — notifications via Realtime",
        )
        return

    pubsub = redis_client.pubsub()
    await pubsub.subscribe(channel)
    log.info("ws.redis_listener_started", user_id=user_id, channel=channel)

    try:
        async for msg in pubsub.listen():
            if msg["type"] != "message":
                continue
            try:
                data = json.loads(msg["data"])
            except (json.JSONDecodeError, TypeError):
                data = {"raw": str(msg["data"])}
            await manager.broadcast(user_id, data)
    except asyncio.CancelledError:
        pass
    finally:
        await pubsub.unsubscribe(channel)
        log.info("ws.redis_listener_stopped", user_id=user_id)


# ---------------------------------------------------------------------------
# WebSocket route handler
# ---------------------------------------------------------------------------

async def websocket_endpoint(websocket: WebSocket, user_id: str) -> None:
    """
    Attach this to the FastAPI router:

        router.add_api_websocket_route("/ws/{user_id}", websocket_endpoint)
    """
    await websocket.accept()
    manager.register(user_id, websocket)

    # Start Redis subscriber as a background task
    listener_task = asyncio.create_task(_redis_listener(user_id))

    # Send an immediate "connected" ack
    await websocket.send_json({"type": "connected", "user_id": user_id})

    try:
        while True:
            # Keep connection alive; accept ping frames from client
            data = await websocket.receive_text()
            if data == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        pass
    finally:
        listener_task.cancel()
        manager.deregister(user_id, websocket)


# ---------------------------------------------------------------------------
# FastAPI router (imported by main.py)
# ---------------------------------------------------------------------------

ws_router = APIRouter()


@ws_router.websocket("/{user_id}")
async def ws_route(websocket: WebSocket, user_id: str) -> None:
    await websocket_endpoint(websocket, user_id)
