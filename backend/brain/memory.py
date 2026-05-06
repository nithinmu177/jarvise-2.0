"""
memory.py — Jarvies Memory Module
Stores conversation history and semantic memories using ChromaDB (local vector DB).
Falls back to in-memory list if ChromaDB is unavailable.
"""

import json
import time
from typing import List, Dict, Optional
from pathlib import Path
from utils.logger import log

# Try importing chromadb for persistent memory (requires numpy < 2.0)
try:
    import chromadb
    from chromadb.config import Settings as ChromaSettings
    CHROMA_AVAILABLE = True
except Exception:
    CHROMA_AVAILABLE = False
    log.warning("ChromaDB not available — using in-memory storage only.")


class MemoryModule:
    """
    Dual-layer memory:
    - Short-term: Last N conversation turns (fast, in-memory list)
    - Long-term: Semantic vector store via ChromaDB (persistent)
    """

    def __init__(self, db_path: Path, short_term_limit: int = 20):
        self.short_term: List[Dict] = []
        self.short_term_limit = short_term_limit
        self.db_path = db_path
        self._collection = None

        if CHROMA_AVAILABLE:
            try:
                self._client = chromadb.PersistentClient(
                    path=str(db_path),
                    settings=ChromaSettings(anonymized_telemetry=False),
                )
                self._collection = self._client.get_or_create_collection(
                    name="jarvies_memory",
                    metadata={"hnsw:space": "cosine"},
                )
                log.info(f"ChromaDB memory loaded from {db_path}")
            except Exception as e:
                log.warning(f"ChromaDB init failed: {e} — using in-memory only.")

    # ── Short-term Memory ──────────────────────────────────────────────────────

    def add_message(self, role: str, content: str):
        """Add a message to short-term memory."""
        entry = {
            "role": role,          # 'user' | 'assistant' | 'system'
            "content": content,
            "timestamp": time.time(),
        }
        self.short_term.append(entry)

        # Trim to limit
        if len(self.short_term) > self.short_term_limit:
            self.short_term = self.short_term[-self.short_term_limit:]

        # Also store in long-term memory
        self._store_long_term(entry)

    def get_recent(self, n: int = 10) -> List[Dict]:
        """Return last N conversation turns for LLM context."""
        return self.short_term[-n:]

    def get_messages_for_llm(self) -> List[Dict]:
        """Return formatted messages ready for OpenAI/LangChain."""
        return [{"role": m["role"], "content": m["content"]} for m in self.short_term]

    def clear_short_term(self):
        """Clear short-term memory (new session)."""
        self.short_term = []
        log.info("Short-term memory cleared.")

    # ── Long-term / Semantic Memory ────────────────────────────────────────────

    def _store_long_term(self, entry: Dict):
        """Persist a memory entry to ChromaDB."""
        if not self._collection:
            return
        try:
            doc_id = f"{entry['role']}_{int(entry['timestamp'] * 1000)}"
            self._collection.add(
                documents=[entry["content"]],
                metadatas=[{"role": entry["role"], "timestamp": entry["timestamp"]}],
                ids=[doc_id],
            )
        except Exception as e:
            log.debug(f"Long-term memory store error: {e}")

    def search_long_term(self, query: str, n_results: int = 5) -> List[Dict]:
        """Semantic search through long-term memory."""
        if not self._collection:
            return []
        try:
            results = self._collection.query(
                query_texts=[query],
                n_results=min(n_results, self._collection.count()),
            )
            docs = results.get("documents", [[]])[0]
            metas = results.get("metadatas", [[]])[0]
            return [
                {"content": doc, "metadata": meta}
                for doc, meta in zip(docs, metas)
            ]
        except Exception as e:
            log.debug(f"Long-term memory search error: {e}")
            return []

    def get_summary(self) -> Dict:
        return {
            "short_term_count": len(self.short_term),
            "long_term_available": self._collection is not None,
            "long_term_count": self._collection.count() if self._collection else 0,
        }


# Singleton instance
_memory: Optional[MemoryModule] = None

def get_memory() -> MemoryModule:
    global _memory
    if _memory is None:
        from config import settings
        _memory = MemoryModule(db_path=settings.CHROMA_DB_PATH)
    return _memory
