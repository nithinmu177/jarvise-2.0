"""
Jarvies Desktop Assistant

A Windows desktop companion for voice-controlled laptop navigation.
It can launch apps, press keys, type text, move/click the mouse, take
screenshots, and read screen text when OCR support is installed.
"""

from __future__ import annotations

import os
import json
import queue
import re
import socket
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Callable, Optional

import tkinter as tk
from tkinter import scrolledtext, ttk


ROOT = Path(__file__).resolve().parent
BACKEND = ROOT / "backend"
if str(BACKEND) not in sys.path:
    sys.path.insert(0, str(BACKEND))


try:
    from modules.system_control import close_app, get_system_info, get_time, open_app, take_screenshot
except Exception:
    close_app = None
    get_system_info = None
    get_time = None
    open_app = None
    take_screenshot = None


WAKE_WORDS = ("hey jarvies", "hey jarvis", "jarvies", "jarvis")
VOICE_TIMEOUT_SECONDS = 1.0
VOICE_PHRASE_LIMIT_SECONDS = 10
AMBIENT_NOISE_SECONDS = 0.25
JARVIES_UI_URL = "http://localhost:5173"
JARVIES_BACKEND_URL = "http://localhost:8000"
JARVIES_FRONTEND_PORT = 5173
JARVIES_BACKEND_PORT = 8000
DESKTOP_ASSISTANT_LOCK_PORT = 47623
SPEECH_ECHO_GRACE_SECONDS = 0.8


def optional_import(name: str):
    try:
        return __import__(name)
    except Exception:
        return None


def strip_wake_word(text: str) -> str:
    cleaned = text.strip()
    lowered = cleaned.lower()
    for wake_word in WAKE_WORDS:
        if lowered.startswith(wake_word):
            return cleaned[len(wake_word):].strip(" ,.")
    return cleaned


def normalize(text: str) -> str:
    return re.sub(r"\s+", " ", text.lower()).strip()


def speak_text(text: str) -> None:
    pyttsx3 = optional_import("pyttsx3")
    if not pyttsx3:
        return
    try:
        engine = pyttsx3.init()
        engine.setProperty("rate", 178)
        engine.say(text)
        engine.runAndWait()
    except Exception:
        pass


def is_local_port_open(port: int) -> bool:
    try:
        with socket.create_connection(("127.0.0.1", port), timeout=0.4):
            return True
    except OSError:
        return False


def wait_for_local_port(port: int, timeout: float = 20.0) -> bool:
    deadline = time.time() + timeout
    while time.time() < deadline:
        if is_local_port_open(port):
            return True
        time.sleep(0.35)
    return is_local_port_open(port)


def acquire_single_instance_lock() -> Optional[socket.socket]:
    lock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    try:
        lock.bind(("127.0.0.1", DESKTOP_ASSISTANT_LOCK_PORT))
        lock.listen(1)
        return lock
    except OSError:
        lock.close()
        return None


class LaptopController:
    def __init__(self) -> None:
        self.pyautogui = optional_import("pyautogui")
        if self.pyautogui:
            self.pyautogui.FAILSAFE = True
            self.pyautogui.PAUSE = 0.08

    def run(self, command: str) -> str:
        raw = strip_wake_word(command)
        q = normalize(raw)
        if not q:
            return "I did not hear a command."

        if q in {"help", "what can you do", "commands"}:
            return (
                "Try: open Chrome, read screen, click 500 300, scroll down, "
                "press enter, type hello, hotkey control c, take screenshot, "
                "or open daddy's home."
            )

        if self.is_daddys_home_command(q):
            return self.open_daddys_home()

        if "time" in q:
            return get_time() if get_time else time.strftime("It is %I:%M %p.")

        if "system info" in q or "battery" in q or "ram" in q or "cpu" in q:
            return get_system_info() if get_system_info else "System information is not available."

        if "read screen" in q or "what is on my screen" in q or "scan screen" in q:
            return self.read_screen()

        if "screenshot" in q or "screen shot" in q:
            if take_screenshot:
                return take_screenshot()
            return self._fallback_screenshot()

        if q.startswith(("open ", "launch ", "start ", "run ")):
            return self.open_any_app(raw)

        if q.startswith("close "):
            if close_app:
                return close_app(raw)
            return "Close app support is not available."

        navigation = self.navigation_command(raw, q)
        if navigation:
            return navigation

        if "shutdown" in q or "restart" in q or "sleep" in q:
            return "For safety, say confirm shutdown, confirm restart, or confirm sleep."

        if q == "confirm shutdown":
            subprocess.Popen("shutdown /s /t 10", shell=True)
            return "Shutting down in 10 seconds."

        if q == "confirm restart":
            subprocess.Popen("shutdown /r /t 10", shell=True)
            return "Restarting in 10 seconds."

        if q == "confirm sleep":
            subprocess.Popen("rundll32.exe powrprof.dll,SetSuspendState 0,1,0", shell=True)
            return "Putting the laptop to sleep."

        return self.ask_jarvies_brain(raw)

    def is_daddys_home_command(self, q: str) -> bool:
        normalized = q.replace("daddy is", "daddy's").replace("daddys", "daddy's")
        return normalized in {
            "open daddy's home",
            "open daddy's house",
            "daddy's home",
            "daddy's house",
            "open jarvies home",
            "open jarvis home",
        }

    def open_daddys_home(self) -> str:
        if is_local_port_open(JARVIES_FRONTEND_PORT):
            try:
                os.startfile(JARVIES_UI_URL)
                return "Daddy's home is already running. Opening it now."
            except Exception as exc:
                return f"Jarvies is running, but I could not open the browser: {exc}"

        launcher = ROOT / "start_jarvies_desktop.bat"
        if not launcher.exists():
            return "I could not find start_jarvies_desktop.bat to launch Daddy's home."

        try:
            subprocess.Popen(
                f'start "Jarvies 2.0" "{launcher}"',
                cwd=str(ROOT),
                shell=True,
            )
            if wait_for_local_port(JARVIES_FRONTEND_PORT, timeout=25):
                try:
                    os.startfile(JARVIES_UI_URL)
                except Exception:
                    pass
                return "Daddy's home is ready. Opening it now."
            return "I started Daddy's home, but the frontend is still warming up. Try opening it again in a moment."
        except Exception as exc:
            return f"Could not open Daddy's home: {exc}"

    def open_any_app(self, raw: str) -> str:
        if open_app:
            return open_app(raw)

        app_name = re.sub(r"^(open|launch|start|run)\s+", "", raw, flags=re.I).strip()
        if not app_name:
            return "Tell me which app to open."
        try:
            subprocess.Popen(f'start "" "{app_name}"', shell=True)
            return f"Opening {app_name}."
        except Exception as exc:
            return f"Could not open {app_name}: {exc}"

    def ask_jarvies_brain(self, raw: str) -> str:
        if not is_local_port_open(JARVIES_BACKEND_PORT):
            launcher = ROOT / "start_jarvies_desktop.bat"
            if launcher.exists():
                subprocess.Popen(f'start "Jarvies 2.0" "{launcher}"', cwd=str(ROOT), shell=True)
                for _ in range(20):
                    if is_local_port_open(JARVIES_BACKEND_PORT):
                        break
                    time.sleep(0.5)

        if not is_local_port_open(JARVIES_BACKEND_PORT):
            return self.local_companion_reply(raw)

        payload = json.dumps({"text": raw, "source": "desktop"}).encode("utf-8")
        req = urllib.request.Request(
            f"{JARVIES_BACKEND_URL}/api/command",
            data=payload,
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=90) as res:
                data = json.loads(res.read().decode("utf-8"))
            return data.get("response") or self.local_companion_reply(raw)
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as exc:
            return f"{self.local_companion_reply(raw)} Backend brain had trouble just now: {exc}"

    def local_companion_reply(self, raw: str) -> str:
        q = normalize(raw)
        sad_words = {"sad", "upset", "lonely", "tired", "hurt", "stressed", "failed", "depressed"}
        angry_words = {"angry", "mad", "frustrated", "annoyed", "hate", "irritated"}
        happy_words = {"happy", "excited", "great", "awesome", "proud", "love"}
        words = set(q.split())

        if words & sad_words:
            return "I hear you, Nitin. I am with you. Tell me what happened, and we will handle one thing at a time."
        if words & angry_words:
            return "I get it. Let us slow the moment down, fix the problem, and keep you in control."
        if words & happy_words:
            return "That is good to hear, Nitin. I am right here with you. Want to build on that momentum?"
        if any(phrase in q for phrase in ("how are you", "are you my friend", "be my friend", "talk to me")):
            return "Of course, Nitin. I am here as your assistant and your friend, ready for work or just a real conversation."
        return "I am here, Nitin. I can help with coding, your desktop, apps, mouse control, or just talk with you."

    def navigation_command(self, raw: str, q: str) -> Optional[str]:
        if not self.pyautogui:
            return "Laptop navigation needs pyautogui installed. Run setup_backend.bat first."

        pg = self.pyautogui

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

        if q in {"click", "left click"}:
            pg.click()
            return "Clicked."

        if q == "double click":
            pg.doubleClick()
            return "Double clicked."

        if q == "right click":
            pg.rightClick()
            return "Right clicked."

        if q.startswith("scroll "):
            amount = -6 if "down" in q else 6
            number = re.search(r"\d+", q)
            if number:
                amount = int(number.group()) * (-1 if "down" in q else 1)
            pg.scroll(amount)
            return "Scrolled down." if amount < 0 else "Scrolled up."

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
            text = re.sub(r"^(type|write)\s+", "", raw, flags=re.I)
            pg.write(text, interval=0.01)
            return "Typed it."

        return None

    def read_screen(self) -> str:
        if not self.pyautogui:
            return "Screen reading needs pyautogui installed. Run setup_backend.bat first."

        pictures = Path.home() / "Pictures" / "Jarvies"
        pictures.mkdir(parents=True, exist_ok=True)
        image_path = pictures / f"screen_read_{time.strftime('%Y%m%d_%H%M%S')}.png"
        image = self.pyautogui.screenshot()
        image.save(image_path)

        pytesseract = optional_import("pytesseract")
        if not pytesseract:
            return (
                f"I captured the screen at {image_path}, but OCR is not installed. "
                "Install pytesseract and Tesseract OCR to make me read text aloud."
            )

        try:
            text = pytesseract.image_to_string(image).strip()
        except Exception as exc:
            return f"I captured the screen at {image_path}, but OCR failed: {exc}"

        if not text:
            return f"I scanned the screen at {image_path}, but I could not detect readable text."
        return "On screen I can read: " + text[:1200]

    def _fallback_screenshot(self) -> str:
        if not self.pyautogui:
            return "Screenshot support needs pyautogui installed."
        pictures = Path.home() / "Pictures" / "Jarvies"
        pictures.mkdir(parents=True, exist_ok=True)
        path = pictures / f"screenshot_{time.strftime('%Y%m%d_%H%M%S')}.png"
        self.pyautogui.screenshot().save(path)
        return f"Screenshot saved to {path}"


class JarviesDesktopApp(tk.Tk):
    def __init__(self) -> None:
        super().__init__()
        self.title("Jarvies Desktop Assistant")
        self.geometry("760x560")
        self.minsize(680, 480)
        self.configure(bg="#0d1117")

        self.controller = LaptopController()
        self.events: queue.Queue[tuple[str, str]] = queue.Queue()
        self.listening = False
        self.voice_thread: Optional[threading.Thread] = None
        self.speaking = threading.Event()
        self.ignore_until = 0.0
        self.last_spoken = ""

        self._build_ui()
        self.after(100, self._drain_events)
        self.after(1200, self._open_ui_on_launch)
        self._append("Jarvies", "Desktop app ready. Press Start Voice when you want microphone control.")

    def _build_ui(self) -> None:
        style = ttk.Style(self)
        style.theme_use("clam")
        style.configure("TButton", padding=8, font=("Segoe UI", 10))
        style.configure("TLabel", background="#0d1117", foreground="#d6e2ff", font=("Segoe UI", 10))

        title = tk.Label(
            self,
            text="Jarvies 2.0 Desktop",
            bg="#0d1117",
            fg="#f5f7fb",
            font=("Segoe UI", 22, "bold"),
        )
        title.pack(anchor="w", padx=20, pady=(18, 4))

        subtitle = tk.Label(
            self,
            text="Jarvies 2.0 brain, friend mode, coding help, apps, keyboard, mouse, screenshots, and screen reading.",
            bg="#0d1117",
            fg="#90a4c7",
            font=("Segoe UI", 10),
        )
        subtitle.pack(anchor="w", padx=22, pady=(0, 14))

        toolbar = tk.Frame(self, bg="#0d1117")
        toolbar.pack(fill="x", padx=20)

        self.voice_button = ttk.Button(toolbar, text="Start Voice", command=self.toggle_voice)
        self.voice_button.pack(side="left")

        ttk.Button(toolbar, text="Read Screen", command=lambda: self.execute("read screen")).pack(side="left", padx=8)
        ttk.Button(toolbar, text="Screenshot", command=lambda: self.execute("take screenshot")).pack(side="left")

        self.status = tk.Label(toolbar, text="Idle", bg="#0d1117", fg="#67e8f9", font=("Segoe UI", 10, "bold"))
        self.status.pack(side="right")

        self.log = scrolledtext.ScrolledText(
            self,
            bg="#101827",
            fg="#e6edf7",
            insertbackground="#e6edf7",
            relief="flat",
            font=("Consolas", 10),
            wrap="word",
        )
        self.log.pack(fill="both", expand=True, padx=20, pady=16)

        bottom = tk.Frame(self, bg="#0d1117")
        bottom.pack(fill="x", padx=20, pady=(0, 18))

        self.command = ttk.Entry(bottom, font=("Segoe UI", 11))
        self.command.pack(side="left", fill="x", expand=True)
        self.command.bind("<Return>", lambda _event: self.execute(self.command.get()))

        ttk.Button(bottom, text="Run", command=lambda: self.execute(self.command.get())).pack(side="left", padx=(8, 0))

    def toggle_voice(self) -> None:
        if self.listening:
            self.listening = False
            self.voice_button.configure(text="Start Voice")
            self.status.configure(text="Stopping voice...")
            return

        self.listening = True
        self.voice_button.configure(text="Stop Voice")
        self.status.configure(text="Listening")
        self.voice_thread = threading.Thread(target=self._voice_loop, daemon=True)
        self.voice_thread.start()

    def _start_voice_on_launch(self) -> None:
        if not self.listening:
            self.toggle_voice()

    def _open_ui_on_launch(self) -> None:
        threading.Thread(target=self.controller.open_daddys_home, daemon=True).start()

    def _should_ignore_heard_text(self, text: str) -> bool:
        heard = normalize(text)
        spoken = self.last_spoken
        if not heard or not spoken:
            return False
        if time.time() < self.ignore_until:
            return heard in spoken or spoken[:80] in heard
        return False

    def _voice_loop(self) -> None:
        speech_recognition = optional_import("speech_recognition")
        if not speech_recognition:
            self.events.put(("assistant", "SpeechRecognition is not installed. Run setup_backend.bat first."))
            self.listening = False
            return

        recognizer = speech_recognition.Recognizer()
        recognizer.dynamic_energy_threshold = True
        recognizer.pause_threshold = 0.45
        recognizer.non_speaking_duration = 0.18
        recognizer.phrase_threshold = 0.12

        try:
            microphone = speech_recognition.Microphone()
        except Exception as exc:
            self.events.put(("assistant", f"PyAudio microphone is not available, trying sounddevice: {exc}"))
            self._voice_loop_sounddevice(speech_recognition, recognizer)
            return

        with microphone as source:
            try:
                self.events.put(("status", "Tuning mic"))
                recognizer.adjust_for_ambient_noise(source, duration=AMBIENT_NOISE_SECONDS)
            except Exception:
                pass

        while self.listening:
            try:
                if self.speaking.is_set():
                    time.sleep(0.12)
                    continue
                with microphone as source:
                    self.events.put(("status", "Listening"))
                    audio = recognizer.listen(
                        source,
                        timeout=VOICE_TIMEOUT_SECONDS,
                        phrase_time_limit=VOICE_PHRASE_LIMIT_SECONDS,
                    )
                self.events.put(("status", "Understanding"))
                text = recognizer.recognize_google(audio)
                if self._should_ignore_heard_text(text):
                    self.events.put(("status", "Listening"))
                else:
                    self.events.put(("command", text))
            except speech_recognition.WaitTimeoutError:
                continue
            except speech_recognition.UnknownValueError:
                self.events.put(("status", "Listening"))
            except Exception as exc:
                self.events.put(("assistant", f"Voice error: {exc}"))
                time.sleep(1)

        self.events.put(("status", "Idle"))

    def _voice_loop_sounddevice(self, speech_recognition, recognizer) -> None:
        sounddevice = optional_import("sounddevice")
        numpy = optional_import("numpy")
        if not sounddevice or not numpy:
            self.events.put((
                "assistant",
                "Voice input needs PyAudio or sounddevice installed. Run setup_backend.bat again.",
            ))
            self.listening = False
            self.events.put(("status", "Idle"))
            return

        sample_rate = 16000
        listen_seconds = min(max(VOICE_PHRASE_LIMIT_SECONDS, 2), 6)

        while self.listening:
            try:
                if self.speaking.is_set():
                    time.sleep(0.12)
                    continue
                self.events.put(("status", "Listening"))
                recording = sounddevice.rec(
                    int(listen_seconds * sample_rate),
                    samplerate=sample_rate,
                    channels=1,
                    dtype="int16",
                )
                sounddevice.wait()
                audio = speech_recognition.AudioData(recording.tobytes(), sample_rate, 2)
                self.events.put(("status", "Understanding"))
                text = recognizer.recognize_google(audio)
                if self._should_ignore_heard_text(text):
                    self.events.put(("status", "Listening"))
                else:
                    self.events.put(("command", text))
            except speech_recognition.UnknownValueError:
                self.events.put(("status", "Listening"))
            except Exception as exc:
                self.events.put(("assistant", f"Voice error: {exc}"))
                time.sleep(1)

        self.events.put(("status", "Idle"))

    def _drain_events(self) -> None:
        while True:
            try:
                kind, value = self.events.get_nowait()
            except queue.Empty:
                break

            if kind == "status":
                self.status.configure(text=value)
            elif kind == "command":
                self.execute(value)
            elif kind == "assistant":
                self.say(value)

        if not self.listening:
            self.voice_button.configure(text="Start Voice")
        self.after(100, self._drain_events)

    def execute(self, text: str) -> None:
        command = text.strip()
        self.command.delete(0, tk.END)
        if not command:
            return

        self._append("You", command)
        self.status.configure(text="Working")

        def worker() -> None:
            response = self.controller.run(command)
            self.events.put(("assistant", response))
            self.events.put(("status", "Listening" if self.listening else "Idle"))

        threading.Thread(target=worker, daemon=True).start()

    def say(self, text: str) -> None:
        self._append("Jarvies", text)
        self.last_spoken = normalize(text)
        self.ignore_until = time.time() + SPEECH_ECHO_GRACE_SECONDS

        def speaker() -> None:
            self.speaking.set()
            self.events.put(("status", "Speaking"))
            try:
                speak_text(text)
            finally:
                self.ignore_until = time.time() + SPEECH_ECHO_GRACE_SECONDS
                self.speaking.clear()
                self.events.put(("status", "Listening" if self.listening else "Idle"))

        threading.Thread(target=speaker, daemon=True).start()

    def _append(self, speaker: str, text: str) -> None:
        self.log.insert(tk.END, f"{speaker}: {text}\n\n")
        self.log.see(tk.END)


class HeadlessVoiceAssistant:
    def __init__(self) -> None:
        self.controller = LaptopController()
        self.listening = True
        self.ignore_until = 0.0
        self.last_spoken = ""

    def say(self, text: str) -> None:
        self.last_spoken = normalize(text)
        speak_text(text)
        self.ignore_until = time.time() + SPEECH_ECHO_GRACE_SECONDS

    def _should_ignore_heard_text(self, text: str) -> bool:
        heard = normalize(text)
        spoken = self.last_spoken
        if not heard or not spoken or time.time() >= self.ignore_until:
            return False
        return heard in spoken or spoken[:80] in heard

    def run(self) -> None:
        speech_recognition = optional_import("speech_recognition")
        if not speech_recognition:
            speak_text("Speech recognition is not installed.")
            return

        recognizer = speech_recognition.Recognizer()
        recognizer.dynamic_energy_threshold = True
        recognizer.pause_threshold = 0.45
        recognizer.non_speaking_duration = 0.18
        recognizer.phrase_threshold = 0.12

        try:
            microphone = speech_recognition.Microphone()
        except Exception:
            self._run_sounddevice(speech_recognition, recognizer)
            return

        with microphone as source:
            try:
                recognizer.adjust_for_ambient_noise(source, duration=AMBIENT_NOISE_SECONDS)
            except Exception:
                pass

        while self.listening:
            try:
                with microphone as source:
                    audio = recognizer.listen(
                        source,
                        timeout=VOICE_TIMEOUT_SECONDS,
                        phrase_time_limit=VOICE_PHRASE_LIMIT_SECONDS,
                    )
                text = recognizer.recognize_google(audio)
                if self._should_ignore_heard_text(text):
                    continue
                response = self.controller.run(text)
                self.say(response)
            except speech_recognition.WaitTimeoutError:
                continue
            except speech_recognition.UnknownValueError:
                continue
            except Exception as exc:
                speak_text(f"Voice error: {exc}")
                time.sleep(1)

    def _run_sounddevice(self, speech_recognition, recognizer) -> None:
        sounddevice = optional_import("sounddevice")
        numpy = optional_import("numpy")
        if not sounddevice or not numpy:
            speak_text("Voice input needs sounddevice installed.")
            return

        sample_rate = 16000
        listen_seconds = min(max(VOICE_PHRASE_LIMIT_SECONDS, 2), 6)

        while self.listening:
            try:
                recording = sounddevice.rec(
                    int(listen_seconds * sample_rate),
                    samplerate=sample_rate,
                    channels=1,
                    dtype="int16",
                )
                sounddevice.wait()
                audio = speech_recognition.AudioData(recording.tobytes(), sample_rate, 2)
                text = recognizer.recognize_google(audio)
                if self._should_ignore_heard_text(text):
                    continue
                response = self.controller.run(text)
                self.say(response)
            except speech_recognition.UnknownValueError:
                continue
            except Exception as exc:
                speak_text(f"Voice error: {exc}")
                time.sleep(1)


if __name__ == "__main__":
    instance_lock = acquire_single_instance_lock()
    if instance_lock is None:
        sys.exit(0)
    if "--headless" in sys.argv:
        HeadlessVoiceAssistant().run()
    else:
        app = JarviesDesktopApp()
        app.mainloop()
