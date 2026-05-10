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
    AI_PROVIDER: str = os.getenv("AI_PROVIDER", "ollama")
    ALLOW_CLOUD_AI: bool = os.getenv("ALLOW_CLOUD_AI", "false").lower() == "true"
    OPENAI_API_KEY: str = os.getenv("OPENAI_API_KEY", "")
    GOOGLE_API_KEY: str = os.getenv("GOOGLE_API_KEY", "")
    GROQ_API_KEY: str = os.getenv("GROQ_API_KEY", "")
    BLACKBOX_API_KEY: str = os.getenv("BLACKBOX_API_KEY", "")
    
    OPENAI_BASE_URL: str = os.getenv("OPENAI_BASE_URL", "https://api.openai.com/v1")
    OPENAI_MODEL: str = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
    
    GROQ_BASE_URL: str = os.getenv("GROQ_BASE_URL", "https://api.groq.com/openai/v1")
    GROQ_MODEL: str = os.getenv("GROQ_MODEL", "llama-3.1-70b-versatile")
    
    OLLAMA_BASE_URL: str = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434/v1")
    OLLAMA_MODEL: str = os.getenv("OLLAMA_MODEL", "phi3")
    OLLAMA_GENERATE_URL: str = os.getenv("OLLAMA_GENERATE_URL", "http://localhost:11434/api/generate")

    # Web knowledge. Uses APIs only; Google is not scraped directly.
    SERPER_API_KEY: str = os.getenv("SERPER_API_KEY", "")
    SERPAPI_API_KEY: str = os.getenv("SERPAPI_API_KEY", "")
    SEARCH_RESULT_LIMIT: int = int(os.getenv("SEARCH_RESULT_LIMIT", "5"))
    SCRAPE_CHAR_LIMIT: int = int(os.getenv("SCRAPE_CHAR_LIMIT", "12000"))

    # Custom API key system for secure integrations.
    MASTER_BOOTSTRAP_KEY: str = os.getenv("MASTER_BOOTSTRAP_KEY", "jarvis_local_master_26012811")
    API_RATE_LIMIT_WINDOW_SECONDS: int = int(os.getenv("API_RATE_LIMIT_WINDOW_SECONDS", "60"))
    API_RATE_LIMIT_MASTER: int = int(os.getenv("API_RATE_LIMIT_MASTER", "120"))
    API_RATE_LIMIT_DEVICE: int = int(os.getenv("API_RATE_LIMIT_DEVICE", "60"))
    API_RATE_LIMIT_GUEST: int = int(os.getenv("API_RATE_LIMIT_GUEST", "20"))

    # ── Voice ─────────────────────────────────────────────────────────────────
    VOICE_LANGUAGE: str = os.getenv("VOICE_LANGUAGE", "en")
    WHISPER_MODEL: str = os.getenv("WHISPER_MODEL", "base")
    TTS_ENGINE: str = os.getenv("TTS_ENGINE", "pyttsx3")
    TTS_ENABLED: bool = os.getenv("TTS_ENABLED", "false").lower() == "true"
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
