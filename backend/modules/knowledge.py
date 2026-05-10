"""
knowledge.py - Web search, extraction, and RAG prompt composition.
Uses Serper.dev or SerpAPI. It never scrapes Google directly.
"""

import re
from html.parser import HTMLParser
from typing import Any

import httpx

from config import settings
from modules.emotion import personality_prompt
from utils.logger import log


class ParagraphExtractor(HTMLParser):
    def __init__(self):
        super().__init__()
        self.in_p = False
        self.parts: list[str] = []
        self.paragraphs: list[str] = []

    def handle_starttag(self, tag, attrs):
        if tag == "p":
            self.in_p = True
            self.parts = []

    def handle_endtag(self, tag):
        if tag == "p" and self.in_p:
            text = re.sub(r"\s+", " ", "".join(self.parts)).strip()
            if len(text) > 60:
                self.paragraphs.append(text)
            self.in_p = False

    def handle_data(self, data):
        if self.in_p:
            self.parts.append(data)


def should_search(message: str) -> bool:
    text = message.lower()
    triggers = [
        "search", "google", "web", "internet", "latest", "today", "news",
        "who is", "what is", "find", "look up", "research"
    ]
    return any(trigger in text for trigger in triggers)


async def search_web(query: str) -> list[dict[str, str]]:
    limit = max(1, min(settings.SEARCH_RESULT_LIMIT, 5))

    try:
        async with httpx.AsyncClient(timeout=12) as client:
            if settings.SERPER_API_KEY:
                res = await client.post(
                    "https://google.serper.dev/search",
                    headers={"X-API-KEY": settings.SERPER_API_KEY},
                    json={"q": query, "num": limit},
                )
                res.raise_for_status()
                data = res.json()
                return [
                    {"title": item.get("title", ""), "link": item.get("link", ""), "snippet": item.get("snippet", "")}
                    for item in data.get("organic", [])[:limit]
                    if item.get("link")
                ]

            if settings.SERPAPI_API_KEY:
                res = await client.get(
                    "https://serpapi.com/search.json",
                    params={"engine": "google", "q": query, "api_key": settings.SERPAPI_API_KEY, "num": limit},
                )
                res.raise_for_status()
                data = res.json()
                return [
                    {"title": item.get("title", ""), "link": item.get("link", ""), "snippet": item.get("snippet", "")}
                    for item in data.get("organic_results", [])[:limit]
                    if item.get("link")
                ]
    except Exception as exc:
        log.warning(f"[Knowledge] Search failed: {exc}")

    return []


async def extract_pages(results: list[dict[str, str]]) -> list[dict[str, str]]:
    extracted = []
    async with httpx.AsyncClient(timeout=10, follow_redirects=True) as client:
        for result in results[:5]:
            content = result.get("snippet", "")
            try:
                res = await client.get(result["link"], headers={"User-Agent": "Jarvis local research assistant"})
                parser = ParagraphExtractor()
                parser.feed(res.text[:1_000_000])
                content = "\n".join(parser.paragraphs)[: settings.SCRAPE_CHAR_LIMIT] or content
            except Exception as exc:
                log.warning(f"[Knowledge] Extraction failed for {result.get('link')}: {exc}")
            extracted.append({**result, "content": content})
    return extracted


def build_rag_prompt(message: str, emotion: str, memory_items: list[Any], pages: list[dict[str, str]]) -> str:
    memory_text = "No memory yet."
    if memory_items:
        memory_text = "\n".join(str(item) for item in memory_items[-8:])

    source_text = "No live web context."
    if pages:
        source_text = "\n\n".join(
            f"SOURCE: {page.get('title')}\nURL: {page.get('link')}\nCONTENT: {page.get('content', '')[:settings.SCRAPE_CHAR_LIMIT]}"
            for page in pages
        )

    return (
        f"{personality_prompt(emotion)}\n\n"
        f"USER MESSAGE:\n{message}\n\n"
        f"MEMORY:\n{memory_text}\n\n"
        f"WEB CONTEXT:\n{source_text}\n\n"
        "Respond as JARVIS. Be clear, human-like, emotionally intelligent, and useful."
    )
