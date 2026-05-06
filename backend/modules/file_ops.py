"""
file_ops.py — Jarvies File Operations Module
Create, delete, search, and open files/folders safely.
"""

import os
import re
import shutil
import subprocess
from pathlib import Path
from typing import Optional
from utils.logger import log


def _parse_path(query: str) -> Optional[Path]:
    """Extract a file/folder path from a natural language query."""
    # Try to find a quoted path
    match = re.search(r'["\']([^"\']+)["\']', query)
    if match:
        return Path(match.group(1))
    # Try to find a path-like token (contains / or \)
    tokens = query.split()
    for token in tokens:
        if "/" in token or "\\" in token or token.endswith((".txt", ".py", ".json", ".csv")):
            return Path(token)
    return None


def create_file(query: str) -> str:
    """Create a file or folder based on query."""
    path = _parse_path(query)
    if not path:
        # Default location
        name = re.sub(r"\b(create|make|new|file|folder|directory)\b", "", query, flags=re.I).strip()
        name = name.strip() or "new_file.txt"
        path = Path.home() / "Desktop" / name

    try:
        if path.suffix:  # It's a file
            path.parent.mkdir(parents=True, exist_ok=True)
            path.touch()
            log.info(f"[Files] Created file: {path}")
            return f"File created: {path}"
        else:  # It's a folder
            path.mkdir(parents=True, exist_ok=True)
            log.info(f"[Files] Created folder: {path}")
            return f"Folder created: {path}"
    except Exception as e:
        return f"Could not create: {e}"


def delete_file(query: str) -> str:
    """Delete a file or folder (moves to recycle bin on Windows)."""
    path = _parse_path(query)
    if not path or not path.exists():
        return f"File or folder not found: {query}"
    try:
        # Use Windows recycle bin (safer than permanent delete)
        import send2trash
        send2trash.send2trash(str(path))
        log.info(f"[Files] Sent to trash: {path}")
        return f"Moved to recycle bin: {path}"
    except ImportError:
        # Fallback: permanent delete
        if path.is_file():
            path.unlink()
        else:
            shutil.rmtree(path)
        log.info(f"[Files] Permanently deleted: {path}")
        return f"Deleted: {path}"
    except Exception as e:
        return f"Delete failed: {e}"


def search_files(query: str) -> str:
    """Search for files matching a pattern in common locations."""
    # Extract search term
    term = re.sub(r"\b(find|search|locate|look for|where is)\b", "", query, flags=re.I).strip()
    term = term.strip("'\"").strip()

    if not term:
        return "Please specify a file or folder name to search for."

    search_dirs = [
        Path.home() / "Desktop",
        Path.home() / "Documents",
        Path.home() / "Downloads",
        Path.home(),
    ]

    found = []
    for base in search_dirs:
        try:
            for p in base.rglob(f"*{term}*"):
                found.append(str(p))
                if len(found) >= 5:
                    break
        except PermissionError:
            pass
        if len(found) >= 5:
            break

    if found:
        log.info(f"[Files] Found {len(found)} results for '{term}'")
        return f"Found {len(found)} matches: " + " | ".join(found[:3])
    return f"No files found matching '{term}'."


def open_file(query: str) -> str:
    """Open a file using the system default application."""
    path = _parse_path(query)
    if not path:
        # Search for it first
        result = search_files(query)
        if "Found" in result:
            path_str = result.split(": ")[1].split(" | ")[0]
            path = Path(path_str)
        else:
            return result

    if path and path.exists():
        try:
            os.startfile(str(path))
            log.info(f"[Files] Opened: {path}")
            return f"Opened: {path.name}"
        except Exception as e:
            return f"Could not open {path}: {e}"
    return f"File not found: {path}"


def read_file_content(path: str) -> str:
    """Read and return text content from a file."""
    p = Path(path)
    if not p.exists():
        return f"File not found: {path}"
    try:
        return p.read_text(encoding="utf-8", errors="replace")
    except Exception as e:
        return f"Could not read file: {e}"


def list_directory(path: str = None) -> str:
    """List contents of a directory."""
    dir_path = Path(path) if path else Path.home() / "Desktop"
    if not dir_path.exists():
        return f"Directory not found: {dir_path}"
    try:
        items = list(dir_path.iterdir())
        files = [f"📄 {i.name}" for i in items if i.is_file()][:10]
        folders = [f"📁 {i.name}" for i in items if i.is_dir()][:5]
        return f"In {dir_path.name}: {', '.join(folders + files)}"
    except Exception as e:
        return f"Could not list directory: {e}"
