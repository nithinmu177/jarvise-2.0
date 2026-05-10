"""
decision.py — Core brain of Jarvies 2.0
Handles reasoning, planning, and persona with hyper-speed multi-provider support.
"""

import json
import asyncio
import httpx
from typing import Dict, List, Optional, AsyncGenerator
from openai import AsyncOpenAI
import google.generativeai as genai
from config import settings
from utils.logger import log

class DecisionEngine:
    """
    The AI brain that decides how to respond.
    Optimized for hyper-speed using Groq, OpenAI, Google Gemini, and Local Ollama.
    """

    def __init__(self):
        self.safe_mode = settings.SAFE_MODE
        self.DESTRUCTIVE_ACTIONS = ["delete_file", "system_power", "run_code"]
        
        # 1. Groq Client (Hyper-speed)
        self.groq_client = AsyncOpenAI(
            base_url=settings.GROQ_BASE_URL,
            api_key=settings.GROQ_API_KEY,
        )

        # 2. OpenAI/OpenRouter Client
        self.openai_client = AsyncOpenAI(
            base_url=settings.OPENAI_BASE_URL,
            api_key=settings.OPENAI_API_KEY,
        )
        
        # 3. Google Gemini
        if settings.GOOGLE_API_KEY:
            genai.configure(api_key=settings.GOOGLE_API_KEY)
            self.gemini_model = genai.GenerativeModel("gemini-1.5-flash")
        else:
            self.gemini_model = None

        # 4. Ollama Client (Local)
        self.ollama_client = AsyncOpenAI(
            base_url=settings.OLLAMA_BASE_URL,
            api_key="ollama",
        )
        self.failed_providers = set()

        log.info(f"[Decision] Hyper-active brain initialized (Priority: {settings.AI_PROVIDER})")

    async def think_stream(self, prompt: str, context: list, mode: str = "chat") -> AsyncGenerator[str, None]:
        """Streaming AI response with hyper-speed fallback logic."""
        
        from modules.face_auth import get_face_auth
        emotion = getattr(get_face_auth(), "_last_emotion", "neutral")
        system_prompt = self._system_prompt(mode, emotion)
        
        messages = [{"role": "system", "content": system_prompt}] + context + [
            {"role": "user", "content": prompt}
        ]

        providers = ["ollama"]
        if settings.ALLOW_CLOUD_AI:
            providers = [settings.AI_PROVIDER, "ollama", "groq", "openai", "google"]
        tried = set()
        provider_errors = {}

        for provider in providers:
            if provider in tried or provider in self.failed_providers or not provider:
                continue
            tried.add(provider)

            try:
                if provider == "groq" and settings.GROQ_API_KEY:
                    log.debug("[Decision] Using Groq (Hyper-speed)...")
                    stream = await self.groq_client.chat.completions.create(
                        model=settings.GROQ_MODEL,
                        messages=messages,
                        stream=True,
                    )
                    async for chunk in stream:
                        if chunk.choices[0].delta.content:
                            yield chunk.choices[0].delta.content
                    return

                elif provider == "ollama":
                    log.debug("[Decision] Using direct Ollama local generate...")
                    prompt_text = "\n\n".join(
                        f"{m['role'].upper()}: {m['content']}" for m in messages
                    )
                    async with httpx.AsyncClient(timeout=35) as client:
                        resp = await client.post(
                            settings.OLLAMA_GENERATE_URL,
                            json={
                                "model": settings.OLLAMA_MODEL,
                                "prompt": prompt_text,
                                "stream": False,
                                "options": {
                                    "temperature": 0.65,
                                    "num_predict": 700,
                                },
                            },
                        )
                        resp.raise_for_status()
                        text = resp.json().get("response", "").strip()
                        if text:
                            yield text
                            return

                elif provider == "openai" and settings.OPENAI_API_KEY:
                    log.debug("[Decision] Using OpenAI/OpenRouter...")
                    stream = await self.openai_client.chat.completions.create(
                        model=settings.OPENAI_MODEL,
                        messages=messages,
                        stream=True,
                    )
                    async for chunk in stream:
                        if chunk.choices[0].delta.content:
                            yield chunk.choices[0].delta.content
                    return

                elif provider == "google" and self.gemini_model:
                    log.debug("[Decision] Using Gemini...")
                    response = await self.gemini_model.generate_content_async(
                        f"{system_prompt}\n\nUser: {prompt}",
                        stream=True
                    )
                    async for chunk in response:
                        if chunk.text:
                            yield chunk.text
                    return

            except Exception as e:
                provider_errors[provider] = e
                if isinstance(e, httpx.HTTPStatusError):
                    log.warning(f"[Decision] Provider {provider} failed: {e} | {e.response.text}")
                else:
                    log.warning(f"[Decision] Provider {provider} failed: {e}")
                error_text = str(e).lower()
                if "invalid_api_key" in error_text or "401" in error_text:
                    self.failed_providers.add(provider)
                continue

        if "ollama" in provider_errors and not settings.ALLOW_CLOUD_AI:
            error_text = str(provider_errors["ollama"]).lower()
            if isinstance(provider_errors["ollama"], httpx.HTTPStatusError):
                body = provider_errors["ollama"].response.text.lower()
                if "requires more system memory" in body:
                    yield (
                        "Local AI needs more free RAM for this model. Close heavy apps "
                        "or switch `OLLAMA_MODEL` to a smaller installed model like `tinyllama:latest`."
                    )
                    return
                yield (
                    "Local AI responded with an error. Check that "
                    f"`ollama pull {settings.OLLAMA_MODEL}` has completed."
                )
                return
            if isinstance(provider_errors["ollama"], httpx.ConnectError) or "connection" in error_text:
                yield (
                    "Local AI is offline. Start Ollama with `ollama serve`, "
                    f"then try again. Model configured: {settings.OLLAMA_MODEL}."
                )
                return
            if isinstance(provider_errors["ollama"], httpx.TimeoutException) or "timed out" in error_text:
                yield "Local AI timed out while thinking. Please retry, or use a smaller Ollama model."
                return

        yield "I'm sorry, I'm having trouble accessing my neural networks. Please check your connections."

    async def think(self, prompt: str, context: list, mode: str = "chat") -> str:
        full_text = ""
        async for chunk in self.think_stream(prompt, context, mode):
            full_text += chunk
        return full_text

    def _system_prompt(self, mode: str, emotion: str = "neutral") -> str:
        user_name = "Nithin"
        if mode == "code":
            return "You are Jarvies, an expert coding AI. Write clean, commented code."
        
        return (
            "You are JARVIS, Nitin's elite AI partner. "
            "IDENTITY: Loyal, intelligent, slightly witty companion. "
            "CATEGORIES: System, Coding, Info, Conversation, Automation. "
            "RULES: Address as 'Nitin'. STOP if interrupted. 15-20 words max. Empathic response first if Nitin is stressed. "
            "MISSION: Help Nitin build, learn, and grow."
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
        _engine = DecisionEngine()
    return _engine
