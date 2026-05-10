"""
voice_output.py — Jarvies Text-to-Speech Module
Uses pyttsx3 (offline) with optional Coqui TTS for neural voice.
"""

import threading
import queue
from typing import Optional
from utils.logger import log

# TTS engine (initialized lazily)
_engine = None
_speak_queue: queue.Queue = queue.Queue()
_worker_thread: Optional[threading.Thread] = None
_running = False


def _init_engine():
    global _engine
    try:
        import pyttsx3
        _engine = pyttsx3.init()
        from config import settings
        _engine.setProperty("rate", settings.TTS_VOICE_RATE)
        _engine.setProperty("volume", settings.TTS_VOICE_VOLUME)

        # Try to pick a good voice (prefer female/natural)
        voices = _engine.getProperty("voices")
        if voices:
            # Prefer a voice with "Zira" or "David" on Windows
            preferred = next(
                (v for v in voices if "zira" in v.name.lower() or "natural" in v.name.lower()),
                voices[0],
            )
            _engine.setProperty("voice", preferred.id)
            log.info(f"[TTS] Voice: {preferred.name}")
        log.info("[TTS] pyttsx3 engine initialized.")
    except Exception as e:
        log.error(f"[TTS] pyttsx3 init failed: {e}")
        _engine = None


def _worker():
    """Background thread that processes speak requests serially."""
    global _running
    _running = True
    while _running:
        try:
            text = _speak_queue.get(timeout=1)
            if text is None:
                break
            if _engine:
                try:
                    _engine.say(text)
                    _engine.runAndWait()
                except Exception as e:
                    log.warning(f"[TTS] speak error: {e}")
            else:
                log.warning(f"[TTS] No engine — would say: {text}")
            _speak_queue.task_done()
        except queue.Empty:
            continue


def start_tts():
    """Start the TTS background worker."""
    global _worker_thread
    from config import settings
    if not settings.TTS_ENABLED:
        log.info("[TTS] Disabled. Set TTS_ENABLED=true to enable spoken replies.")
        return
    _init_engine()
    _worker_thread = threading.Thread(target=_worker, daemon=True)
    _worker_thread.start()
    log.info("[TTS] Worker started.")


def speak(text: str):
    """Queue text for speech output (non-blocking)."""
    from config import settings
    if not settings.TTS_ENABLED:
        return
    if not text or not text.strip():
        return
    # Clean markdown artifacts from spoken text
    import re
    clean = re.sub(r"[*_`#>\[\]()]", "", text)
    clean = re.sub(r"\s+", " ", clean).strip()
    log.info(f"[TTS] Speaking: {clean[:80]}...")
    _speak_queue.put(clean)


def stop_tts():
    """Gracefully stop the TTS worker."""
    global _running
    _running = False
    _speak_queue.put(None)
    if _engine:
        try:
            _engine.stop()
        except Exception:
            pass
    log.info("[TTS] Stopped.")
