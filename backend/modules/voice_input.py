"""
voice_input.py — Jarvies Voice Recognition (STT)
Uses faster-whisper for near-perfect accuracy locally.
"""

import os
from pathlib import Path
from typing import Optional
from utils.logger import log

class VoiceInput:
    def __init__(self, model_size: str = "tiny"):
        self.model_size = model_size
        self._model = None
        self._load_model()

    def _load_model(self):
        try:
            from faster_whisper import WhisperModel
            log.info(f"[STT] Loading Whisper model: {self.model_size}...")
            # Run on CPU by default (int8 for speed/low memory)
            self._model = WhisperModel(self.model_size, device="cpu", compute_type="int8")
            log.success(f"[STT] Whisper model '{self.model_size}' ready.")
        except Exception as e:
            log.error(f"[STT] Failed to load Whisper: {e}")

    def transcribe(self, audio_path: str) -> str:
        if not self._model:
            return ""
        
        try:
            segments, info = self._model.transcribe(audio_path, beam_size=5)
            text = " ".join([segment.text for segment in segments]).strip()
            return text
        except Exception as e:
            log.error(f"[STT] Transcription error: {e}")
            return ""

# Singleton
_stt: Optional[VoiceInput] = None

def get_stt() -> VoiceInput:
    global _stt
    if _stt is None:
        _stt = VoiceInput()
    return _stt

# Compatibility placeholders for old loop
def listen_once(): pass
def start_listening(): pass
def stop_listening(): pass
