"""
main.py — Jarvies 2.0 FastAPI Application Entry Point
Starts the AI brain, voice engine, and HTTP/WebSocket server.
"""

import asyncio
import sys
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from config import settings
from utils.logger import log
from api.routes import router
from api.websocket_manager import manager
from brain.executor import get_executor
from modules.voice_output import start_tts, stop_tts, speak


# ── Startup / Shutdown ─────────────────────────────────────────────────────────

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup and shutdown lifecycle."""
    log.info("=" * 60)
    log.info("  [BOT]  JARVIES 2.0 -- AI ASSISTANT STARTING")
    log.info("=" * 60)

    # Start TTS engine
    start_tts()
    log.info("[Boot] TTS engine started.")

    # Wire executor broadcast to WebSocket manager
    executor = get_executor()
    executor.set_broadcast(manager.broadcast)
    log.info("[Boot] Executor wired to WebSocket manager.")

    from modules.api_keys import init_api_keys
    init_api_keys()
    log.info("[Boot] Custom API key system initialized.")

    # Optional: Face auth check on startup
    if settings.FACE_AUTH_ENABLED:
        from modules.face_auth import get_face_auth
        auth = get_face_auth()
        if not auth.is_enrolled:
            log.warning("[Boot] No face enrolled. Run /face/enroll to register owner.")
        else:
            log.info("[Boot] Face auth enabled and owner enrolled.")

    # Stay silent until the owner is verified when face auth is enabled.
    if not settings.FACE_AUTH_ENABLED:
        speak("Jarvies 2.0 online. All systems operational.")
    log.info("[Boot] >> Server ready.")

    yield

    # Shutdown
    log.info("[Shutdown] Stopping services...")
    stop_tts()
    from modules.voice_input import stop_listening
    stop_listening()
    log.info("[Shutdown] Jarvies offline.")


# ── FastAPI App ────────────────────────────────────────────────────────────────

app = FastAPI(
    title="Jarvies 2.0 AI Assistant",
    description="Advanced AI assistant with voice, system control, and autonomous capabilities.",
    version="2.0.0",
    lifespan=lifespan,
)

# CORS — allow React frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.CORS_ORIGIN, "http://localhost:3000", "http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# API routes (prefixed)
app.include_router(router, prefix="/api")

# Serve built frontend if exists
frontend_dist = Path(__file__).parent.parent / "frontend" / "dist"
if frontend_dist.exists():
    app.mount("/", StaticFiles(directory=str(frontend_dist), html=True), name="static")
    log.info(f"[Server] Serving frontend from {frontend_dist}")


# ── Entry Point ────────────────────────────────────────────────────────────────

if __name__ == "__main__":
    import uvicorn

    log.info(f"[Server] Starting on http://{settings.HOST}:{settings.PORT}")
    uvicorn.run(
        "main:app",
        host=settings.HOST,
        port=settings.PORT,
        reload=False,
        log_level=settings.LOG_LEVEL.lower(),
        ws_ping_interval=30,
        ws_ping_timeout=60,
    )
