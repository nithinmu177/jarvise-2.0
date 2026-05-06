"""
routes.py — All REST and WebSocket endpoints for Jarvies 2.0 API.
"""

import asyncio
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, HTTPException
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from typing import Optional

from api.websocket_manager import manager
from brain.planner import TaskPlanner
from brain.memory import get_memory
from brain.decision import get_decision_engine
from brain.executor import get_executor
from modules.voice_output import speak
from modules.system_control import get_system_info, get_time
from modules.face_auth import get_face_auth
from config import settings
from utils.logger import log

router = APIRouter()
planner = TaskPlanner()


# ── Request / Response Models ──────────────────────────────────────────────────

class CommandRequest(BaseModel):
    text: str
    source: str = "text"   # 'text' | 'voice'

class CommandResponse(BaseModel):
    status: str
    response: str
    plan: Optional[dict] = None


# ── Health Check ───────────────────────────────────────────────────────────────

@router.get("/health")
async def health():
    return {
        "status": "online",
        "version": "2.0.0",
        "name": "Jarvies",
        "openai": settings.OPENAI_API_KEY != "",
        "face_auth": settings.FACE_AUTH_ENABLED,
    }


# ── Main Command Endpoint ──────────────────────────────────────────────────────

@router.post("/command", response_model=CommandResponse)
async def handle_command(req: CommandRequest):
    """
    Process a text/voice command through the full AI pipeline:
    Memory → Planner → Decision → Executor
    """
    if not req.text.strip():
        raise HTTPException(status_code=400, detail="Empty command.")

    log.info(f"[API] Command ({req.source}): {req.text}")

    # Store in memory
    memory = get_memory()
    memory.add_message("user", req.text)

    # Plan the task
    context = memory.get_messages_for_llm()
    plan = planner.plan(req.text, context)

    # Broadcast plan start to UI
    await manager.broadcast({
        "type": "plan_start",
        "goal": plan.goal,
        "steps": [s.to_dict() for s in plan.steps],
    })

    # Execute plan
    executor = get_executor()
    result = await executor.execute(plan)

    # Store assistant response in memory
    response_text = result.get("result", "Task completed.")
    if response_text:
        memory.add_message("assistant", response_text)

    # Broadcast completion
    await manager.broadcast({
        "type": "plan_complete",
        "goal": plan.goal,
        "result": response_text,
    })

    return CommandResponse(
        status="success",
        response=response_text,
        plan=result,
    )


# ── Memory Endpoints ───────────────────────────────────────────────────────────

@router.get("/memory")
async def get_memory_summary():
    memory = get_memory()
    return memory.get_summary()

@router.delete("/memory")
async def clear_memory():
    get_memory().clear_short_term()
    return {"status": "cleared"}

@router.get("/memory/history")
async def get_history(n: int = 20):
    return {"messages": get_memory().get_recent(n)}


# ── System Info ────────────────────────────────────────────────────────────────

@router.get("/system")
async def system_status():
    return {
        "info": get_system_info(),
        "time": get_time(),
        "safe_mode": settings.SAFE_MODE,
    }


# ── Face Auth Endpoints ────────────────────────────────────────────────────────

@router.post("/face/enroll")
async def enroll_face():
    if not settings.FACE_AUTH_ENABLED:
        return {"status": "disabled"}
    auth = get_face_auth()
    success = auth.enroll()
    return {"status": "enrolled" if success else "failed"}

@router.post("/face/verify")
async def verify_face():
    if not settings.FACE_AUTH_ENABLED:
        return {"authorized": True, "message": "Face auth disabled."}
    auth = get_face_auth()
    authorized, message = auth.verify()
    return {"authorized": authorized, "message": message}

@router.get("/face/status")
async def face_status():
    auth = get_face_auth()
    return {
        "enabled": settings.FACE_AUTH_ENABLED,
        "enrolled": auth.is_enrolled,
    }


# ── WebSocket Endpoint ─────────────────────────────────────────────────────────

@router.websocket("/ws")
async def websocket_endpoint(ws: WebSocket):
    """
    Real-time bidirectional channel for the UI.
    Receives voice/text commands, sends back live updates.
    """
    await manager.connect(ws)
    try:
        # Send initial state
        await manager.send_to(ws, {
            "type": "connected",
            "message": "Jarvies 2.0 online. How can I help?",
            "system": get_system_info(),
        })

        while True:
            data = await ws.receive_json()
            msg_type = data.get("type", "command")

            if msg_type == "command":
                text = data.get("text", "").strip()
                if not text:
                    continue

                # Process via the same pipeline as REST
                memory = get_memory()
                memory.add_message("user", text)
                context = memory.get_messages_for_llm()
                plan = planner.plan(text, context)

                await manager.send_to(ws, {
                    "type": "plan_start",
                    "goal": plan.goal,
                    "steps": [s.to_dict() for s in plan.steps],
                })

                executor = get_executor()
                result = await executor.execute(plan)
                response_text = result.get("result", "Done.")
                memory.add_message("assistant", response_text)

                await manager.send_to(ws, {
                    "type": "response",
                    "text": response_text,
                    "plan": result,
                })

            elif msg_type == "ping":
                await manager.send_to(ws, {"type": "pong"})

    except WebSocketDisconnect:
        manager.disconnect(ws)
    except Exception as e:
        log.error(f"[WS] Error: {e}")
        manager.disconnect(ws)
