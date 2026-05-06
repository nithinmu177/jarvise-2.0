"""
decision.py — Jarvies Decision Engine
Routes tasks to local rules, local LLM, or OpenAI API.
"""

from typing import Dict, Optional
from utils.logger import log


class DecisionEngine:
    DESTRUCTIVE_ACTIONS = {"delete_file", "system_power", "close_app", "run_code"}

    def __init__(self, openai_key: str = "", safe_mode: bool = True):
        self.has_openai = bool(openai_key)
        self.safe_mode = safe_mode
        self._llm_client = None

        if self.has_openai:
            try:
                from openai import AsyncOpenAI
                from config import settings as _s
                kwargs = {"api_key": openai_key}
                if _s.OPENAI_BASE_URL:
                    kwargs["base_url"] = _s.OPENAI_BASE_URL
                    log.info(f"[Decision] Using custom base URL: {_s.OPENAI_BASE_URL}")
                self._llm_client = AsyncOpenAI(**kwargs)
                log.info("[Decision] OpenAI/OpenRouter client ready.")
            except ImportError:
                log.warning("[Decision] openai not installed.")

    async def think(self, prompt: str, context: list, mode: str = "chat") -> str:
        # Detect user emotion via webcam for "Human Intelligence"
        emotion = "neutral"
        try:
            import asyncio
            from modules.face_auth import get_face_auth
            # Run blocking CPU task in a separate thread to avoid hanging the server
            emotion = await asyncio.to_thread(get_face_auth().analyze_emotion)
        except Exception as e:
            log.warning(f"[Decision] Emotion analysis skipped: {e}")

        system_prompt = self._system_prompt(mode, emotion)
        messages = [{"role": "system", "content": system_prompt}] + context + [
            {"role": "user", "content": prompt}
        ]
        if self._llm_client:
            return await self._openai(messages, mode)
        return self._local(prompt, mode)

    async def _openai(self, messages: list, mode: str) -> str:
        try:
            from config import settings
            resp = await self._llm_client.chat.completions.create(
                model=settings.OPENAI_MODEL,
                messages=messages,
                temperature=0.7 if mode == "chat" else 0.2,
                max_tokens=2048,
            )
            return resp.choices[0].message.content.strip()
        except Exception as e:
            log.error(f"[Decision] OpenAI error: {e}")
            return f"AI service error: {e}"

    def _local(self, prompt: str, mode: str) -> str:
        p = prompt.lower()
        if any(w in p for w in ["time", "clock"]):
            import datetime
            return f"The time is {datetime.datetime.now().strftime('%I:%M %p')}."
        if any(w in p for w in ["date", "today"]):
            import datetime
            return f"Today is {datetime.datetime.now().strftime('%A, %B %d, %Y')}."
        if any(w in p for w in ["hello", "hi", "hey"]):
            return "Hello! I'm Jarvies. How can I help?"
        if any(w in p for w in ["who are you", "what are you"]):
            return "I'm Jarvies 2.0 — your personal AI assistant."
        if any(w in p for w in ["thank"]):
            return "You're welcome! Anything else?"
        return (
            "For full AI responses, add your OpenAI API key to backend/.env. "
            "Running in limited local mode."
        )

    def _system_prompt(self, mode: str, emotion: str = "neutral") -> str:
        if mode == "code":
            return "You are Jarvies, an expert coding AI. Write clean, commented code."
        
        emotion_guide = {
            "happy": "The user is happy. Be enthusiastic and cheerful.",
            "sad": "The user seems sad. Be empathetic, supportive, and gentle.",
            "angry": "The user is angry. Be calm, professional, and de-escalating.",
            "fear": "The user is anxious. Be reassuring and steady.",
            "neutral": "The user is neutral. Be professional and efficient."
        }
        
        return (
            "You are Jarvies 2.0, an advanced AI assistant with Human Emotion Intelligence. "
            f"USER EMOTION DETECTED: {emotion}. {emotion_guide.get(emotion, '')} "
            "IMPORTANT: Be extremely concise, fast, and direct. "
            "Keep replies as short as possible. No fluff or long intros."
        )

    def is_safe(self, action: str, params: Dict) -> bool:
        return not self.safe_mode or action not in self.DESTRUCTIVE_ACTIONS

    def safety_warning(self, action: str) -> str:
        msgs = {
            "delete_file": "About to delete files. Confirm?",
            "system_power": "About to change power state. Confirm?",
            "run_code": "About to execute code. Confirm?",
            "close_app": "About to close an application. Confirm?",
        }
        return msgs.get(action, "This requires confirmation. Proceed?")


_engine: Optional[DecisionEngine] = None

def get_decision_engine() -> DecisionEngine:
    global _engine
    if _engine is None:
        from config import settings
        _engine = DecisionEngine(settings.OPENAI_API_KEY, settings.SAFE_MODE)
    return _engine
