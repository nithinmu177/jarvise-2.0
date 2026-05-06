"""
code_engine.py — Jarvies Code Generation & Execution Module
Generates code via LLM and safely executes Python snippets in a sandbox.
"""

import subprocess
import tempfile
import os
import re
import sys
from pathlib import Path
from typing import Tuple
from utils.logger import log


# ── Code Generation ────────────────────────────────────────────────────────────

async def generate_code(prompt: str) -> str:
    """
    Generate code using the AI decision engine.
    Returns the LLM response which includes explanation + code block.
    """
    try:
        from brain.decision import get_decision_engine
        engine = get_decision_engine()
        enhanced = (
            f"{prompt}\n\n"
            "Please provide the complete, runnable code with comments. "
            "Use Python unless another language is specified."
        )
        result = await engine.think(enhanced, [], mode="code")
        log.info(f"[Code] Generated code for: {prompt[:60]}")
        return result
    except Exception as e:
        log.error(f"[Code] Generation error: {e}")
        return f"Code generation failed: {e}"


# ── Code Extraction ────────────────────────────────────────────────────────────

def extract_code_blocks(text: str) -> list:
    """Extract all fenced code blocks from LLM response."""
    pattern = r"```(?:\w+)?\n(.*?)```"
    return re.findall(pattern, text, re.DOTALL)


# ── Safe Code Execution ────────────────────────────────────────────────────────

def run_code_snippet(query: str, timeout: int = 15) -> str:
    """
    Execute a Python code snippet safely in a subprocess.
    Only runs if explicitly requested and safe mode allows it.
    """
    # Extract code from query or treat entire query as code
    code_blocks = extract_code_blocks(query)
    code = code_blocks[0] if code_blocks else query

    # Basic safety checks — block dangerous patterns
    forbidden = [
        r"\bos\.system\b", r"\bsubprocess\b", r"\beval\b", r"\bexec\b",
        r"\bopen\b.*[\"']w[\"']", r"shutil\.rmtree", r"__import__",
        r"import\s+socket", r"requests\.delete",
    ]
    for pattern in forbidden:
        if re.search(pattern, code, re.IGNORECASE):
            log.warning(f"[Code] Blocked dangerous pattern: {pattern}")
            return f"⚠️ Blocked: Code contains potentially unsafe operation '{pattern}'."

    # Write to temp file and execute
    try:
        with tempfile.NamedTemporaryFile(
            mode="w", suffix=".py", delete=False, encoding="utf-8"
        ) as f:
            f.write(code)
            tmp_path = f.name

        result = subprocess.run(
            [sys.executable, tmp_path],
            capture_output=True,
            text=True,
            timeout=timeout,
        )
        os.unlink(tmp_path)

        output = result.stdout.strip()
        errors = result.stderr.strip()

        if result.returncode == 0:
            log.info(f"[Code] Executed successfully.")
            return f"Output:\n{output}" if output else "Code executed successfully (no output)."
        else:
            log.warning(f"[Code] Execution error: {errors}")
            return f"Execution error:\n{errors}"

    except subprocess.TimeoutExpired:
        return "Code execution timed out after 15 seconds."
    except Exception as e:
        return f"Execution failed: {e}"


# ── Save Code to File ──────────────────────────────────────────────────────────

def save_code(code: str, filename: str = None, directory: str = None) -> str:
    """Save generated code to a file."""
    save_dir = Path(directory) if directory else Path.home() / "Documents" / "Jarvies_Code"
    save_dir.mkdir(parents=True, exist_ok=True)

    if not filename:
        from datetime import datetime
        filename = f"generated_{datetime.now().strftime('%Y%m%d_%H%M%S')}.py"

    path = save_dir / filename
    try:
        path.write_text(code, encoding="utf-8")
        log.info(f"[Code] Saved to: {path}")
        return f"Code saved to: {path}"
    except Exception as e:
        return f"Could not save: {e}"
