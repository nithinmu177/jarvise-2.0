"""
system_control.py — Jarvies System Control Module
Controls Windows apps, windows, volume, screenshots, and power state.
"""

import os
import re
import subprocess
import datetime
from typing import Optional
from utils.logger import log

# ── App Launcher ──────────────────────────────────────────────────────────────

# Common app name → executable mapping
APP_MAP = {
    "chrome": "chrome.exe",
    "google chrome": "chrome.exe",
    "firefox": "firefox.exe",
    "edge": "msedge.exe",
    "notepad": "notepad.exe",
    "calculator": "calc.exe",
    "explorer": "explorer.exe",
    "file explorer": "explorer.exe",
    "word": "winword.exe",
    "excel": "excel.exe",
    "powerpoint": "powerpnt.exe",
    "vlc": "vlc.exe",
    "spotify": "spotify.exe",
    "whatsapp": "whatsapp:",
    "whats app": "whatsapp:",
    "vscode": "code.exe",
    "vs code": "code.exe",
    "visual studio code": "code.exe",
    "terminal": "wt.exe",
    "windows terminal": "wt.exe",
    "cmd": "cmd.exe",
    "powershell": "powershell.exe",
    "paint": "mspaint.exe",
    "task manager": "taskmgr.exe",
    "settings": "ms-settings:",
    "windows settings": "ms-settings:",
    "camera": "microsoft.windows.camera:",
    "calendar": "outlookcal:",
    "windows calendar": "outlookcal:",
}


def _extract_app_name(query: str) -> str:
    """Extract the application name from a natural language query."""
    q = query.lower()
    for trigger in ["open", "launch", "start", "run"]:
        q = q.replace(trigger, "").strip()
    return q.strip()


def open_app(query: str) -> str:
    """Open an application by name."""
    name = _extract_app_name(query)
    exe = APP_MAP.get(name)

    if exe:
        try:
            subprocess.Popen(f'start "" "{exe}"', shell=True)
            log.info(f"[System] Opened: {exe}")
            return f"Opened {name}."
        except Exception as e:
            log.error(f"[System] Failed to open {exe}: {e}")
            return f"Could not open {name}: {e}"

    # Try direct execution for unknown apps
    try:
        subprocess.Popen(name, shell=True)
        return f"Attempted to open '{name}'."
    except Exception as e:
        return f"Could not find or open '{name}'."


def close_app(query: str) -> str:
    """Close an application by name using taskkill."""
    name = _extract_app_name(query)
    exe = APP_MAP.get(name, name)
    if not exe.endswith(".exe"):
        exe = exe + ".exe"
    try:
        result = subprocess.run(
            ["taskkill", "/F", "/IM", exe],
            capture_output=True, text=True
        )
        if result.returncode == 0:
            log.info(f"[System] Closed: {exe}")
            return f"Closed {name}."
        return f"Could not find {name} running."
    except Exception as e:
        return f"Error closing {name}: {e}"


# ── Screenshot ─────────────────────────────────────────────────────────────────

def take_screenshot() -> str:
    """Capture the screen and save to Pictures/Jarvies."""
    try:
        import pyautogui
        from pathlib import Path
        save_dir = Path.home() / "Pictures" / "Jarvies"
        save_dir.mkdir(parents=True, exist_ok=True)
        filename = datetime.datetime.now().strftime("screenshot_%Y%m%d_%H%M%S.png")
        path = save_dir / filename
        img = pyautogui.screenshot()
        img.save(str(path))
        log.info(f"[System] Screenshot saved: {path}")
        return f"Screenshot saved to {path}"
    except Exception as e:
        return f"Screenshot failed: {e}"


# ── Time & Date ────────────────────────────────────────────────────────────────

def get_time() -> str:
    now = datetime.datetime.now()
    return f"It's {now.strftime('%I:%M %p')} on {now.strftime('%A, %B %d, %Y')}."


# ── System Info ────────────────────────────────────────────────────────────────

def get_system_info() -> str:
    """Return CPU, RAM, disk, battery status."""
    try:
        import psutil
        cpu = psutil.cpu_percent(interval=0.5)
        mem = psutil.virtual_memory()
        disk = psutil.disk_usage("/")
        info = (
            f"CPU: {cpu}% | "
            f"RAM: {mem.percent}% used ({mem.available // (1024**2)} MB free) | "
            f"Disk: {disk.percent}% used"
        )
        try:
            battery = psutil.sensors_battery()
            if battery:
                info += f" | Battery: {battery.percent:.0f}%"
                info += " (charging)" if battery.power_plugged else " (on battery)"
        except Exception:
            pass
        log.info(f"[System] Info: {info}")
        return info
    except Exception as e:
        return f"Could not retrieve system info: {e}"


# ── Power Control ─────────────────────────────────────────────────────────────

def system_power(query: str) -> str:
    """Handle shutdown/restart/sleep commands."""
    q = query.lower()
    if "shutdown" in q or "turn off" in q:
        os.system("shutdown /s /t 10")
        return "Shutting down in 10 seconds."
    elif "restart" in q or "reboot" in q:
        os.system("shutdown /r /t 10")
        return "Restarting in 10 seconds."
    elif "sleep" in q or "hibernate" in q:
        os.system("rundll32.exe powrprof.dll,SetSuspendState 0,1,0")
        return "Going to sleep."
    elif "cancel" in q:
        os.system("shutdown /a")
        return "Shutdown cancelled."
    return "Power command not recognized."


# ── Volume Control ────────────────────────────────────────────────────────────

def set_volume(query: str) -> str:
    """Adjust system volume (Windows only)."""
    try:
        from ctypes import cast, POINTER
        from comtypes import CLSCTX_ALL
        from pycaw.pycaw import AudioUtilities, IAudioEndpointVolume
        devices = AudioUtilities.GetSpeakers()
        interface = devices.Activate(IAudioEndpointVolume._iid_, CLSCTX_ALL, None)
        volume = cast(interface, POINTER(IAudioEndpointVolume))
        q = query.lower()
        if "mute" in q:
            volume.SetMute(1, None)
            return "Volume muted."
        elif "unmute" in q or "unmuted" in q:
            volume.SetMute(0, None)
            return "Volume unmuted."
        return "Volume command processed."
    except Exception as e:
        return f"Volume control unavailable: {e}"
