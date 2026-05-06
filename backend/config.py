"""
config.py — Central configuration for Jarvies 2.0
Loads from .env file and provides typed settings throughout the app.
"""

import os
from pathlib import Path
from dotenv import load_dotenv

# Load .env from backend directory
BASE_DIR = Path(__file__).parent
load_dotenv(BASE_DIR / ".env")

class Settings:
    # ── Server ────────────────────────────────────────────────────────────────
    HOST: str = os.getenv("HOST", "localhost")
    PORT: int = int(os.getenv("PORT", 8000))
    CORS_ORIGIN: str = os.getenv("CORS_ORIGIN", "http://localhost:5173")

    # ── AI / LLM ──────────────────────────────────────────────────────────────
    OPENAI_API_KEY: str = os.getenv("OPENAI_API_KEY", "")
    OPENAI_BASE_URL: str = os.getenv("OPENAI_BASE_URL", "")  # OpenRouter: https://openrouter.ai/api/v1
    OPENAI_MODEL: str = os.getenv("OPENAI_MODEL", "gpt-4o")
    USE_LOCAL_LLM: bool = os.getenv("OPENAI_API_KEY", "") == ""

    # ── Voice ─────────────────────────────────────────────────────────────────
    VOICE_LANGUAGE: str = os.getenv("VOICE_LANGUAGE", "en")
    WHISPER_MODEL: str = os.getenv("WHISPER_MODEL", "base")
    TTS_ENGINE: str = os.getenv("TTS_ENGINE", "pyttsx3")
    TTS_VOICE_RATE: int = int(os.getenv("TTS_VOICE_RATE", 185))
    TTS_VOICE_VOLUME: float = float(os.getenv("TTS_VOICE_VOLUME", 1.0))

    # ── Face Auth ─────────────────────────────────────────────────────────────
    FACE_AUTH_ENABLED: bool = os.getenv("FACE_AUTH_ENABLED", "true").lower() == "true"
    FACE_DATA_PATH: Path = BASE_DIR / os.getenv("FACE_DATA_PATH", "data/faces")

    # ── Memory ────────────────────────────────────────────────────────────────
    CHROMA_DB_PATH: Path = BASE_DIR / os.getenv("CHROMA_DB_PATH", "data/memory")

    # ── Logging ───────────────────────────────────────────────────────────────
    LOG_LEVEL: str = os.getenv("LOG_LEVEL", "INFO")
    LOG_PATH: Path = BASE_DIR / os.getenv("LOG_PATH", "logs/jarvies.log")

    # ── Safety ────────────────────────────────────────────────────────────────
    SAFE_MODE: bool = os.getenv("SAFE_MODE", "true").lower() == "true"

    def __init__(self):
        # Ensure required directories exist
        self.FACE_DATA_PATH.mkdir(parents=True, exist_ok=True)
        self.CHROMA_DB_PATH.mkdir(parents=True, exist_ok=True)
        self.LOG_PATH.parent.mkdir(parents=True, exist_ok=True)
        (BASE_DIR / "data").mkdir(parents=True, exist_ok=True)


settings = Settings()
