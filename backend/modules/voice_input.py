"""
voice_input.py — Jarvies Speech Recognition Module
Uses SpeechRecognition (Google API online) or Whisper (offline).
Falls back gracefully if microphone not available.
"""

import asyncio
import threading
import queue
from typing import Optional, Callable
from utils.logger import log

_listen_queue: queue.Queue = queue.Queue()
_listening = False
_callback: Optional[Callable] = None


# ── Whisper (Offline) ──────────────────────────────────────────────────────────

def _load_whisper(model_size: str = "base"):
    try:
        import whisper
        model = whisper.load_model(model_size)
        log.info(f"[STT] Whisper '{model_size}' model loaded.")
        return model
    except Exception as e:
        log.warning(f"[STT] Whisper unavailable: {e}")
        return None


def transcribe_whisper(audio_path: str, model) -> str:
    try:
        result = model.transcribe(audio_path)
        return result.get("text", "").strip()
    except Exception as e:
        log.error(f"[STT] Whisper transcription error: {e}")
        return ""


# ── SpeechRecognition (Online fallback) ───────────────────────────────────────

def listen_once(timeout: int = 5, phrase_time_limit: int = 15) -> Optional[str]:
    """
    Listen for one voice command and return transcription.
    Uses Google Speech Recognition as primary (requires internet),
    with Whisper as offline alternative.
    """
    try:
        import speech_recognition as sr
        recognizer = sr.Recognizer()
        recognizer.energy_threshold = 300
        recognizer.dynamic_energy_threshold = True

        with sr.Microphone() as source:
            log.info("[STT] Adjusting for ambient noise...")
            recognizer.adjust_for_ambient_noise(source, duration=0.5)
            log.info("[STT] Listening...")
            audio = recognizer.listen(source, timeout=timeout, phrase_time_limit=phrase_time_limit)

        # Try Google first (best accuracy online)
        try:
            text = recognizer.recognize_google(audio)
            log.info(f"[STT] Heard (Google): {text}")
            return text
        except Exception:
            pass

        # Try Whisper offline
        try:
            import tempfile, os
            with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as f:
                f.write(audio.get_wav_data())
                tmp_path = f.name
            from config import settings
            model = _load_whisper(settings.WHISPER_MODEL)
            if model:
                text = transcribe_whisper(tmp_path, model)
                os.unlink(tmp_path)
                if text:
                    log.info(f"[STT] Heard (Whisper): {text}")
                    return text
        except Exception as e:
            log.warning(f"[STT] Whisper fallback failed: {e}")

    except ImportError:
        log.warning("[STT] speech_recognition not installed.")
    except Exception as e:
        log.warning(f"[STT] Listen error: {e}")
    return None


# ── Continuous Listening Loop ──────────────────────────────────────────────────

def _listen_loop(callback: Callable, stop_event: threading.Event):
    """Background thread: continuously listens and fires callback on speech."""
    log.info("[STT] Continuous listening started.")
    while not stop_event.is_set():
        text = listen_once(timeout=5, phrase_time_limit=15)
        if text:
            try:
                asyncio.run(callback(text))
            except RuntimeError:
                # Event loop already running — schedule coroutine
                import concurrent.futures
                with concurrent.futures.ThreadPoolExecutor() as pool:
                    pool.submit(lambda: asyncio.run(callback(text)))


_stop_event = threading.Event()
_listen_thread: Optional[threading.Thread] = None


def start_listening(callback: Callable):
    """Start continuous voice listening in a background thread."""
    global _listen_thread, _stop_event
    _stop_event.clear()
    _listen_thread = threading.Thread(
        target=_listen_loop,
        args=(callback, _stop_event),
        daemon=True,
    )
    _listen_thread.start()
    log.info("[STT] Listener thread started.")


def stop_listening():
    """Stop the continuous listening loop."""
    _stop_event.set()
    log.info("[STT] Listener stopped.")
