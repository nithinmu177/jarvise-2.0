"""
emotion.py - Lightweight emotional intelligence for Jarvies.
"""

HAPPY_WORDS = {
    "happy", "excited", "great", "awesome", "amazing", "love", "proud", "joy",
    "good", "nice", "fantastic", "won", "success"
}
SAD_WORDS = {
    "sad", "upset", "depressed", "lonely", "tired", "hurt", "cry", "broken",
    "lost", "bad", "fail", "failed", "stressed"
}
ANGRY_WORDS = {
    "angry", "mad", "furious", "annoyed", "hate", "frustrated", "irritated",
    "stupid", "broken", "rage"
}


def detect_emotion(message: str) -> str:
    text = (message or "").lower()
    words = set(text.replace(".", " ").replace(",", " ").split())

    if words & HAPPY_WORDS:
        return "happy"
    if words & SAD_WORDS:
        return "sad"
    if words & ANGRY_WORDS:
        return "angry"
    return "neutral"


def personality_prompt(emotion: str) -> str:
    tone = {
        "happy": "Match Nitin's energy with warmth and momentum.",
        "sad": "Be comforting, grounded, gentle, and practically helpful.",
        "angry": "Stay calm, stabilizing, concise, and do not escalate.",
        "neutral": "Be friendly, intelligent, respectful, and slightly witty.",
    }.get(emotion, "Be friendly, intelligent, respectful, and slightly witty.")

    return (
        "You are JARVIS, Nitin's local AI system and voice-first computer partner.\n"
        "You are emotionally aware, useful, direct, and capable.\n"
        f"Detected emotion: {emotion}. Tone: {tone}\n"
        "Prefer practical actions and clear answers. Do not pretend to know sources you were not given."
    )
