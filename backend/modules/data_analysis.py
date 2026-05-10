"""
data_analysis.py — Jarvies Data & Web Search Module
Web search, data summarization, and basic analysis.
"""

import re
import json
from typing import Dict, List, Optional
from utils.logger import log


# ── Web Search ────────────────────────────────────────────────────────────────

async def web_search(query: str, num_results: int = 5) -> str:
    """
    Perform a comprehensive web search and return snippets.
    Provides Jarvies with 'every knowledge of the world' via live internet access.
    """
    clean_query = re.sub(
        r"\b(search|google|look up|find|what is|who is|tell me about)\b",
        "", query, flags=re.I
    ).strip()

    try:
        from duckduckgo_search import DDGS
        with DDGS() as ddgs:
            results = list(ddgs.text(clean_query, max_results=num_results))
        
        if not results:
            return f"I couldn't find any specific information for '{clean_query}'."

        snippets = []
        for r in results:
            title = r.get("title", "No Title")
            snippet = r.get("body", "")
            if snippet:
                snippets.append(f"[{title}] {snippet}")
        
        knowledge = "\n".join(snippets)
        log.info(f"[Search] Found {len(results)} results for: {clean_query}")
        return f"Real-time Search Results for '{clean_query}':\n\n{knowledge[:2000]}"

    except Exception as e:
        log.warning(f"[Search] Web search error: {e}")
        return f"Could not complete search for '{clean_query}': {e}"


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
