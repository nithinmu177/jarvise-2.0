"""
routes.py — All REST and WebSocket endpoints for Jarvies 2.0 API.
"""

import os
from pathlib import Path
import asyncio
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, HTTPException, File, UploadFile, Depends
from fastapi.responses import FileResponse, JSONResponse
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
from modules.api_keys import require_api_key, create_api_key, list_api_keys, revoke_api_key, ApiKeyRecord
from modules.emotion import detect_emotion
from modules.knowledge import should_search, search_web, extract_pages, build_rag_prompt
from config import settings
from utils.logger import log

router = APIRouter()
planner = TaskPlanner()

access_settings = {
    "face_recognition": False,
    "voice_recognition": True,
    "trusted_user_only": False,
    "data_privacy": True,
}

FACE_ENROLL_PASSWORD = "26012811"


def is_owner_authorized() -> bool:
    if not settings.FACE_AUTH_ENABLED:
        return True
    if not access_settings["trusted_user_only"] or not access_settings["face_recognition"]:
        return True
    auth = get_face_auth()
    return auth.is_enrolled and auth._authorized


def quick_system_command(text: str) -> Optional[str]:
    q = text.lower().strip()
    from modules.system_control import get_time

    if "time" in q:
        return get_time()
    return None


# ── Request / Response Models ──────────────────────────────────────────────────

class CommandRequest(BaseModel):
    text: str
    source: str = "text"   # 'text' | 'voice'

class CommandResponse(BaseModel):
    status: str
    response: str
    emotion: str = "neutral"
    plan: Optional[dict] = None

class SystemActionRequest(BaseModel):
    action: str

class JarvisRequest(BaseModel):
    message: str
    model: Optional[str] = None
    search: bool = True

class KeyCreateRequest(BaseModel):
    label: str = "unnamed"
    role: str = "guest"
    expires_in_days: Optional[int] = None


# ── Health Check ───────────────────────────────────────────────────────────────

@router.get("/health")
async def health():
    return {
        "status": "online",
        "version": "2.0.0",
        "name": "Jarvies",
        "ai_provider": settings.AI_PROVIDER,
        "local_ai": "ollama",
        "cloud_ai_enabled": settings.ALLOW_CLOUD_AI,
        "face_auth": settings.FACE_AUTH_ENABLED,
        "secure_api": True,
    }

@router.post("/keys")
async def create_key(req: KeyCreateRequest, api_key: ApiKeyRecord = Depends(require_api_key)):
    if api_key.role != "master":
        raise HTTPException(status_code=403, detail="Master role required.")
    raw_key, record = create_api_key(req.label, req.role, req.expires_in_days)
    return {
        "api_key": raw_key,
        "record": {
            "id": record.id,
            "label": record.label,
            "role": record.role,
            "created_at": record.created_at,
            "expires_at": record.expires_at,
            "revoked": record.revoked,
        },
    }

@router.get("/keys")
async def get_keys(api_key: ApiKeyRecord = Depends(require_api_key)):
    if api_key.role != "master":
        raise HTTPException(status_code=403, detail="Master role required.")
    return {"keys": list_api_keys()}

@router.delete("/keys/{key_id}")
async def delete_key(key_id: str, api_key: ApiKeyRecord = Depends(require_api_key)):
    if api_key.role != "master":
        raise HTTPException(status_code=403, detail="Master role required.")
    if not revoke_api_key(key_id):
        raise HTTPException(status_code=404, detail="API key not found.")
    return {"revoked": key_id}

@router.post("/jarvis")
async def jarvis_secure(req: JarvisRequest, api_key: ApiKeyRecord = Depends(require_api_key)):
    message = req.message.strip()
    if not message:
        raise HTTPException(status_code=400, detail="Message is required.")
    if len(message) > 4000:
        raise HTTPException(status_code=413, detail="Message too long.")

    command_reply = quick_system_command(message)
    if command_reply and api_key.role in {"master", "device"}:
        return {
            "ok": True,
            "type": "command",
            "response": command_reply,
            "role": api_key.role,
        }

    emotion = detect_emotion(message)
    memory = get_memory()
    context = memory.get_messages_for_llm()

    sources = []
    pages = []
    if req.search and should_search(message):
        sources = await search_web(message)
        pages = await extract_pages(sources)

    prompt = build_rag_prompt(message, emotion, context, pages)
    engine = get_decision_engine()
    response = await engine.think(prompt, [], mode="chat")

    memory.add_message("user", message)
    memory.add_message("assistant", response)

    return {
        "ok": True,
        "type": "response",
        "emotion": emotion,
        "response": response,
        "sources": [{"title": s.get("title"), "link": s.get("link"), "snippet": s.get("snippet")} for s in sources],
        "role": api_key.role,
        "model": req.model or settings.OLLAMA_MODEL,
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
    emotion = detect_emotion(req.text)

    log.info(f"[API] Command ({req.source}): {req.text}")
    await manager.broadcast({
        "type": "system_update",
        "emotion": emotion,
        "access": access_settings,
    })

    memory = get_memory()
    memory.add_message("user", req.text)
    context = memory.get_messages_for_llm()
    plan = planner.plan(req.text, context)

    await manager.broadcast({
        "type": "plan_start",
        "goal": plan.goal,
        "steps": [s.to_dict() for s in plan.steps],
    })

    executor = get_executor()
    result = await executor.execute(plan)
    response_text = result.get("result", "Done.")

    memory.add_message("assistant", response_text)
    await manager.broadcast({
        "type": "plan_complete",
        "goal": plan.goal,
        "result": response_text,
    })

    return CommandResponse(
        status="success",
        response=response_text,
        emotion=emotion,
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

def run_system_action(action: str) -> str:
    from modules.system_control import open_app, take_screenshot, get_time

    if action == "open_files": return open_app("open explorer")
    if action == "open_terminal": return open_app("open cmd")
    if action == "open_browser": return open_app("open chrome")
    if action == "open_notes": return open_app("open notepad")
    if action == "open_media": return open_app("open spotify")
    if action == "open_settings": return open_app("open settings")
    if action == "open_camera": return open_app("open camera")
    if action == "open_calendar": return open_app("open calendar")
    if action == "open_vscode": return open_app("open vscode")
    if action == "open_calculator": return open_app("open calculator")
    if action == "screenshot": return take_screenshot()
    if action == "time": return get_time()
    return ""

@router.post("/system/action")
async def system_action(req: SystemActionRequest):
    resp = run_system_action(req.action)
    if not resp:
        raise HTTPException(status_code=400, detail="Unknown system action.")
    return {"status": "success", "response": resp}

@router.get("/settings/access")
async def get_access_settings():
    return access_settings

@router.post("/settings/access")
async def update_access_settings(payload: dict):
    for key in access_settings:
        if key in payload:
            access_settings[key] = bool(payload[key])
    return access_settings


# ── Face Auth Endpoints ────────────────────────────────────────────────────────

@router.post("/face/enroll")
async def enroll_face():
    if not settings.FACE_AUTH_ENABLED:
        return {"status": "disabled"}
    auth = get_face_auth()
    success = auth.enroll()
    return {"status": "enrolled" if success else "failed"}

@router.post("/face/enroll-image")
async def enroll_face_image(
    file: UploadFile = File(...),
    password: str = "",
    user_name: str = "Nitin",
):
    if not settings.FACE_AUTH_ENABLED:
        return {"status": "disabled"}

    if password != FACE_ENROLL_PASSWORD:
        raise HTTPException(status_code=403, detail="Invalid face enrollment password.")

    suffix = Path(file.filename or "owner.jpg").suffix.lower()
    if suffix not in {".jpg", ".jpeg", ".png", ".webp"}:
        raise HTTPException(status_code=400, detail="Upload a JPG, PNG, or WEBP face image.")

    import shutil
    import tempfile

    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        shutil.copyfileobj(file.file, tmp)
        tmp_path = Path(tmp.name)

    try:
        auth = get_face_auth()
        success = auth.enroll_from_upload(
            tmp_path,
            trusted_user=user_name,
            authorize=True,
        )
        return {
            "status": "enrolled" if success else "failed",
            "enrolled": success,
            "user": auth.trusted_user,
            "authorized": auth._authorized,
            "message": f"Face handover complete. {auth.trusted_user} now has Jarvis access.",
        }
    finally:
        tmp_path.unlink(missing_ok=True)

@router.post("/face/verify")
async def verify_face():
    if not settings.FACE_AUTH_ENABLED:
        return {"authorized": True, "message": "Face auth disabled."}
    auth = get_face_auth()
    authorized, message = auth.verify()
    return {"authorized": authorized, "message": message}

@router.post("/face/password-unlock")
async def password_unlock(payload: dict):
    if str(payload.get("password", "")) != FACE_ENROLL_PASSWORD:
        raise HTTPException(status_code=403, detail="Invalid password.")
    auth = get_face_auth()
    auth._authorized = True
    return {
        "authorized": True,
        "user": auth.trusted_user,
        "message": f"Password accepted. Jarvis system access granted to {auth.trusted_user}.",
    }

@router.get("/face/status")
async def face_status():
    auth = get_face_auth()
    return {
        "enabled": settings.FACE_AUTH_ENABLED,
        "enrolled": auth.is_enrolled,
        "authorized": auth._authorized,
        "user": auth.trusted_user,
    }

@router.get("/face/owner-image")
async def face_owner_image():
    auth = get_face_auth()
    path = auth.owner_image_path
    if not path or not path.exists():
        raise HTTPException(status_code=404, detail="No owner face enrolled.")
    return FileResponse(path)


# ── Voice STT (High Accuracy Whisper) ──────────────────────────────────────────

@router.post("/stt")
async def transcribe_audio(file: UploadFile = File(...)):
    """Transcribe uploaded audio file using local Whisper model."""
    from modules.voice_input import get_stt
    import shutil
    import tempfile
    
    # Save to temp file
    suffix = Path(file.filename).suffix or ".wav"
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        shutil.copyfileobj(file.file, tmp)
        tmp_path = tmp.name
    
    try:
        text = get_stt().transcribe(tmp_path)
        return {"text": text}
    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)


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
            "auth": "verified",
            "access": access_settings,
        })

        # Background Task: Periodic System & Emotion Updates
        async def background_updates():
            from modules.face_auth import get_face_auth
            last_auth = None
            last_verify_at = 0
            while True:
                try:
                    await asyncio.sleep(5)
                    face_auth = get_face_auth()
                    is_verified = face_auth._authorized
                    emotion = face_auth.analyze_emotion()
                    sys_info = get_system_info()

                    # Vocal welcome on first recognition
                    if is_verified and last_auth != True:
                        welcome_msg = "Identity verified. Welcome back, Nitin."
                        await manager.send_to(ws, {
                            "type": "response_start",
                            "text": ""
                        })
                        await manager.send_to(ws, {
                            "type": "response_chunk",
                            "text": welcome_msg
                        })
                        await manager.send_to(ws, {
                            "type": "response_end",
                            "text": welcome_msg
                        })

                    last_auth = is_verified

                    await manager.send_to(ws, {
                        "type": "system_update",
                        "system": sys_info,
                        "emotion": emotion,
                        "auth": "verified",
                        "access": access_settings,
                    })
                except Exception as e:
                    log.error(f"[WS] Update Task Error: {e}")
                    break

        update_task = asyncio.create_task(background_updates())

        while True:
            data = await ws.receive_json()
            msg_type = data.get("type", "command")

            if msg_type == "command":
                text = data.get("text", "").strip()
                if not text:
                    continue

                # Process through the same planning/execution path as REST.
                memory = get_memory()
                memory.add_message("user", text)
                context = memory.get_messages_for_llm()
                emotion = detect_emotion(text)
                await manager.send_to(ws, {
                    "type": "system_update",
                    "emotion": emotion,
                    "access": access_settings,
                })

                plan = planner.plan(text, context)
                await manager.send_to(ws, {
                    "type": "plan_start",
                    "goal": plan.goal,
                    "steps": [s.to_dict() for s in plan.steps],
                })

                executor = get_executor()
                result = await executor.execute(plan)
                full_reply = result.get("result", "Done.")
                memory.add_message("assistant", full_reply)

                await manager.send_to(ws, {
                    "type": "response_start",
                    "text": ""
                })
                await manager.send_to(ws, {
                    "type": "response_chunk",
                    "text": full_reply
                })
                await manager.send_to(ws, {
                    "type": "response_end",
                    "text": full_reply,
                    "emotion": emotion
                })
                await manager.send_to(ws, {
                    "type": "plan_complete",
                    "goal": plan.goal,
                    "result": full_reply,
                })

            elif msg_type == "system_action":
                action = data.get("action", "")
                resp = run_system_action(action)
                if resp:
                    await manager.send_to(ws, {"type": "response_start", "text": ""})
                    await manager.send_to(ws, {"type": "response_chunk", "text": resp})
                    await manager.send_to(ws, {"type": "response_end", "text": resp})

            elif msg_type == "ping":
                await manager.send_to(ws, {"type": "pong"})

    except WebSocketDisconnect:
        manager.disconnect(ws)
    except Exception as e:
        log.error(f"[WS] Error: {e}")
        manager.disconnect(ws)
    finally:
        if 'update_task' in locals():
            update_task.cancel()
