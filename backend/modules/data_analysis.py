"""
data_analysis.py — Jarvies Data & Web Search Module
Web search, data summarization, and basic analysis.
"""

import re
import json
from typing import Dict, List, Optional
from utils.logger import log


# ── Web Search ────────────────────────────────────────────────────────────────

async def web_search(query: str, num_results: int = 3) -> str:
    """
    Perform a web search and return a brief summary.
    Uses DuckDuckGo Instant Answer API (no API key required).
    Falls back to a search URL if no good result found.
    """
    clean_query = re.sub(
        r"\b(search|google|look up|find|what is|who is|tell me about)\b",
        "", query, flags=re.I
    ).strip()

    try:
        import httpx
        async with httpx.AsyncClient(timeout=10) as client:
            # DuckDuckGo Instant Answer API (free, no key)
            resp = await client.get(
                "https://api.duckduckgo.com/",
                params={
                    "q": clean_query,
                    "format": "json",
                    "no_html": "1",
                    "skip_disambig": "1",
                }
            )
            data = resp.json()

        # Try abstract text first
        abstract = data.get("AbstractText", "").strip()
        if abstract:
            source = data.get("AbstractSource", "")
            log.info(f"[Search] Got abstract for: {clean_query}")
            return f"{abstract[:400]} (Source: {source})"

        # Try related topics
        topics = data.get("RelatedTopics", [])
        if topics:
            summaries = []
            for t in topics[:3]:
                if isinstance(t, dict) and t.get("Text"):
                    summaries.append(t["Text"][:150])
            if summaries:
                return " | ".join(summaries)

        # Fallback message
        return (
            f"I found results for '{clean_query}'. "
            f"Search URL: https://duckduckgo.com/?q={clean_query.replace(' ', '+')}"
        )

    except Exception as e:
        log.warning(f"[Search] Web search error: {e}")
        return f"Could not complete search: {e}"


# ── File Analysis ──────────────────────────────────────────────────────────────

def analyze_text_file(path: str) -> str:
    """Read a text/CSV file and return a statistical summary."""
    from pathlib import Path
    p = Path(path)
    if not p.exists():
        return f"File not found: {path}"

    try:
        suffix = p.suffix.lower()
        if suffix == ".csv":
            return _analyze_csv(str(p))
        else:
            content = p.read_text(encoding="utf-8", errors="replace")
            return _analyze_text(content, p.name)
    except Exception as e:
        return f"Analysis failed: {e}"


def _analyze_text(content: str, name: str) -> str:
    words = content.split()
    lines = content.splitlines()
    unique_words = len(set(w.lower() for w in words))
    return (
        f"File: {name} | "
        f"Lines: {len(lines)} | "
        f"Words: {len(words)} | "
        f"Unique words: {unique_words} | "
        f"Characters: {len(content)}"
    )


def _analyze_csv(path: str) -> str:
    try:
        import pandas as pd
        df = pd.read_csv(path)
        summary = (
            f"Rows: {len(df)} | "
            f"Columns: {len(df.columns)} ({', '.join(df.columns[:5].tolist())}) | "
        )
        # Numeric summary
        numeric = df.select_dtypes(include="number")
        if not numeric.empty:
            summary += f"Numeric stats: {numeric.describe().to_string()[:200]}"
        return summary
    except ImportError:
        return "pandas not installed — cannot analyze CSV."
    except Exception as e:
        return f"CSV analysis error: {e}"


# ── Quick Summarizer ───────────────────────────────────────────────────────────

async def summarize(text: str, max_length: int = 200) -> str:
    """Summarize long text using the AI decision engine."""
    if len(text) <= max_length:
        return text
    try:
        from brain.decision import get_decision_engine
        engine = get_decision_engine()
        prompt = f"Summarize this in 2-3 sentences:\n\n{text[:3000]}"
        return await engine.think(prompt, [], mode="chat")
    except Exception as e:
        # Fallback: truncate + ellipsis
        return text[:max_length] + "..."
