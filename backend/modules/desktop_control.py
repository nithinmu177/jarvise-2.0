"""
desktop_control.py - Local laptop control tools for Jarvies.

These functions only operate on the local Windows session and are intended to be
called from the Jarvies backend after the owner has requested an action.
"""

from __future__ import annotations

import re
import subprocess
import time
from pathlib import Path
from typing import Optional

from utils.logger import log


def _pyautogui():
    import pyautogui

    pyautogui.FAILSAFE = True
    pyautogui.PAUSE = 0.08
    return pyautogui


def _pictures_dir() -> Path:
    path = Path.home() / "Pictures" / "Jarvies"
    path.mkdir(parents=True, exist_ok=True)
    return path


def capture_screen(label: str = "screen") -> Path:
    pg = _pyautogui()
    path = _pictures_dir() / f"{label}_{time.strftime('%Y%m%d_%H%M%S')}.png"
    pg.screenshot().save(path)
    log.info(f"[Desktop] Screen captured: {path}")
    return path


def read_screen(query: str = "") -> str:
    path = capture_screen("screen_read")
    try:
        import pytesseract

        text = pytesseract.image_to_string(str(path)).strip()
    except Exception as exc:
        return (
            f"I captured the screen at {path}, but OCR is not ready: {exc}. "
            "Install Tesseract OCR and pytesseract to let me read screen text."
        )

    if not text:
        return f"I captured the screen at {path}, but I could not detect readable text."
    return "I can read this on the screen:\n" + text[:1800]


async def analyze_screen(query: str = "") -> str:
    screen_text = read_screen(query)
    if "OCR is not ready" in screen_text or "could not detect" in screen_text:
        return screen_text

    from brain.decision import get_decision_engine

    prompt = (
        "Analyze the current screen text for Nitin. Explain what is on the page, "
        "what it means, and suggest the next useful action. Keep it clear.\n\n"
        f"User request: {query}\n\nScreen text:\n{screen_text}"
    )
    return await get_decision_engine().think(prompt, [], mode="chat")


def mouse_control(query: str) -> str:
    pg = _pyautogui()
    q = query.lower().strip()

    match = re.search(r"(?:move|mouse)\s+(?:to\s+)?(\d{1,4})\s+(\d{1,4})", q)
    if match:
        x, y = map(int, match.groups())
        pg.moveTo(x, y, duration=0.15)
        return f"Moved mouse to {x}, {y}."

    match = re.search(r"(?:click|tap)\s+(\d{1,4})\s+(\d{1,4})", q)
    if match:
        x, y = map(int, match.groups())
        pg.click(x, y)
        return f"Clicked {x}, {y}."

    if "double click" in q:
        pg.doubleClick()
        return "Double clicked."
    if "right click" in q:
        pg.rightClick()
        return "Right clicked."
    if "click" in q:
        pg.click()
        return "Clicked."

    if "scroll" in q:
        amount = -6 if "down" in q else 6
        number = re.search(r"\d+", q)
        if number:
            amount = int(number.group()) * (-1 if "down" in q else 1)
        pg.scroll(amount)
        return "Scrolled down." if amount < 0 else "Scrolled up."

    return "Mouse command not recognized. Try: click, right click, scroll down, or move mouse to 500 300."


def keyboard_control(query: str) -> str:
    pg = _pyautogui()
    q = query.lower().strip()

    if q.startswith("press "):
        key = q.replace("press ", "", 1).strip().replace(" ", "")
        aliases = {"escape": "esc", "control": "ctrl", "delete": "del", "spacebar": "space"}
        pg.press(aliases.get(key, key))
        return f"Pressed {key}."

    if q.startswith("hotkey "):
        keys = [
            {"control": "ctrl", "escape": "esc"}.get(part, part)
            for part in re.split(r"\s+", q.replace("hotkey ", "", 1).strip())
            if part
        ]
        if not keys:
            return "Tell me the hotkey keys."
        pg.hotkey(*keys)
        return "Pressed hotkey " + " + ".join(keys) + "."

    if q.startswith(("type ", "write ")):
        text = re.sub(r"^(type|write)\s+", "", query, flags=re.I)
        pg.write(text, interval=0.01)
        return "Typed it."

    return "Keyboard command not recognized. Try: type hello, press enter, or hotkey control c."


def open_whatsapp_draft(query: str) -> str:
    from modules.system_control import open_app

    q = query.strip()
    message = ""
    person = ""
    match = re.search(r"send message to\s+(.+?)\s+(?:saying|that|:)\s+(.+)", q, flags=re.I)
    if match:
        person = match.group(1).strip()
        message = match.group(2).strip()

    open_app("open whatsapp")
    if not person and not message:
        return (
            "Opened WhatsApp. Tell me the person and message. "
            "I will draft it first and ask before sending."
        )

    pg = _pyautogui()
    time.sleep(2)
    if person:
        pg.hotkey("ctrl", "f")
        pg.write(person, interval=0.01)
        pg.press("enter")
        time.sleep(1)
    if message:
        pg.write(message, interval=0.01)
        return f"Drafted this WhatsApp message for {person or 'the selected chat'}: {message}. Say 'confirm send' to send it."
    return f"Opened WhatsApp and searched for {person}. Tell me the message to draft."


def confirm_send(query: str = "") -> str:
    pg = _pyautogui()
    pg.press("enter")
    return "Sent after your confirmation."


def security_report(query: str = "") -> str:
    lines = ["Defensive security check:"]
    commands = [
        ("Firewall profiles", ["netsh", "advfirewall", "show", "allprofiles", "state"]),
        ("Defender status", ["powershell", "-NoProfile", "-Command", "Get-MpComputerStatus | Select AMServiceEnabled,AntivirusEnabled,RealTimeProtectionEnabled,QuickScanAge"]),
    ]
    for title, cmd in commands:
        try:
            result = subprocess.run(cmd, capture_output=True, text=True, timeout=12)
            output = (result.stdout or result.stderr).strip()
            lines.append(f"\n{title}:\n{output[:1200] or 'No output.'}")
        except Exception as exc:
            lines.append(f"\n{title}: unavailable ({exc})")
    lines.append("\nI can help review suspicious behavior, but firewall rule changes should be confirmed by you first.")
    return "\n".join(lines)
