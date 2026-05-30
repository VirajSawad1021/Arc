from fastapi import APIRouter
import time, psutil

router = APIRouter()
_start = time.time()


@router.get("/health")
async def health():
    return {"status": "ok", "uptime_seconds": round(time.time() - _start)}


@router.get("/metrics")
async def metrics():
    proc = psutil.Process()
    mem = proc.memory_info()
    return {
        "uptime_seconds": round(time.time() - _start),
        "memory_rss_mb": round(mem.rss / 1024 / 1024, 2),
        "cpu_percent": psutil.cpu_percent(interval=0.1),
    }
