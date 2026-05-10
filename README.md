# 🤖 JARVIES 2.0 — Advanced AI Personal Assistant

> A fully local, modular AI assistant with voice control, system automation, face recognition, and a futuristic React UI — running entirely on your PC.

## ⚡ Quick Start

```bash
# Step 1: Set up backend (first time only)
setup_backend.bat

# Step 2: Set up frontend (first time only)  
setup_frontend.bat

# Step 3: Launch everything
start_all.bat
```

**Then open:** http://localhost:5173

---

## Windows Desktop Voice Control

For the full desktop assistant experience, use:

```bash
start_jarvies_desktop.bat
```

This starts the backend, starts the React frontend, opens Jarvies in a desktop-style app window, and starts the voice listener.

To make Jarvies listen after Windows login, run:

```bash
install_startup.bat
```

To add desktop shortcuts named `Jarvies 2.0`, `Jarvies AI Desktop`, and `Daddy's Home - Jarvies`, run:

```bash
install_desktop_shortcut.bat
```

After that, when the laptop starts and you sign in, the Jarvies desktop UI opens and the voice listener starts automatically. Say:

```text
open daddy's home
```

Jarvies will start the backend/frontend if needed and open `http://localhost:5173` in your browser, even if the browser was closed. To remove the startup entry, run `uninstall_startup.bat`.

The desktop app can:

- Open apps: "open Chrome", "open settings", "open notepad"
- Open Jarvies home: "open daddy's home"
- Navigate: "click 500 300", "scroll down", "press enter", "hotkey control c"
- Type: "type hello world"
- Capture or scan: "take screenshot", "read screen"

Screen reading uses OCR when `pytesseract` and Tesseract OCR are installed. Without OCR, it still captures the screen image to `Pictures\Jarvies`.

---

## 🧠 Architecture

```
User Voice/Text
      │
  ┌───▼────────────────────────────────────┐
  │           AI BRAIN PIPELINE            │
  │  Memory → Planner → Decision → Executor│
  └───┬────────────────────────────────────┘
      │
  ┌───▼──────────┐    ┌──────────────────┐
  │   Modules    │    │   React UI HUD   │
  │ ─ Voice I/O  │◄──►│ ─ Voice Orb      │
  │ ─ Sys Control│    │ ─ System Status  │
  │ ─ File Ops   │    │ ─ Task Tracker   │
  │ ─ Code Engine│    │ ─ Conversation   │
  │ ─ Web Search │    │ ─ Notifications  │
  │ ─ Face Auth  │    └──────────────────┘
  └──────────────┘
```

## 🔧 Technology Stack

| Layer | Technology |
|-------|-----------|
| Backend API | Python 3.10+ · FastAPI · Uvicorn |
| AI Brain | OpenAI GPT-4o (optional) · Rule-based local fallback |
| Memory | ChromaDB (vector) · In-memory fallback |
| Voice Input | Whisper (offline) · SpeechRecognition (online) |
| Voice Output | pyttsx3 (offline TTS) |
| Face Auth | OpenCV · DeepFace |
| System Control | pyautogui · psutil · subprocess |
| Frontend | React 18 · Vite · Zustand · Framer Motion |
| Realtime | WebSocket (FastAPI native) |

## 📁 Project Structure

```
jarvies 2.0/
├── backend/
│   ├── main.py              # FastAPI app + lifespan
│   ├── config.py            # Settings from .env
│   ├── .env                 # ← Edit this for your API keys
│   ├── brain/
│   │   ├── memory.py        # Short + long-term memory
│   │   ├── planner.py       # Task decomposition
│   │   ├── decision.py      # LLM routing engine
│   │   └── executor.py      # Async step runner + retry
│   ├── modules/
│   │   ├── voice_input.py   # STT (Whisper/Google)
│   │   ├── voice_output.py  # TTS (pyttsx3)
│   │   ├── system_control.py# App/OS control
│   │   ├── file_ops.py      # File operations
│   │   ├── code_engine.py   # Code gen + safe exec
│   │   ├── data_analysis.py # Web search + analysis
│   │   └── face_auth.py     # Webcam face auth
│   └── api/
│       ├── routes.py        # REST + WebSocket endpoints
│       └── websocket_manager.py
├── frontend/
│   └── src/
│       ├── App.jsx          # HUD layout + boot screen
│       ├── index.css        # Futuristic dark theme
│       ├── components/      # VoiceOrb, SystemStatus, etc.
│       ├── hooks/           # useWebSocket, useVoice
│       └── store/           # Zustand global state
├── setup_backend.bat
├── setup_frontend.bat
└── start_all.bat
```

## 🔑 Configuration

Edit `backend/.env`:

```env
# Add your OpenAI API key for GPT-4o intelligence
OPENAI_API_KEY=sk-your-key-here

# Or leave blank to run fully offline (limited responses)
OPENAI_API_KEY=

# Voice
WHISPER_MODEL=base     # tiny | base | small | medium | large
TTS_VOICE_RATE=185

# Security
FACE_AUTH_ENABLED=true
SAFE_MODE=true
```

## 🎤 Example Commands

- *"What time is it?"* → Speaks current time
- *"Open Chrome"* → Launches Google Chrome
- *"Take a screenshot"* → Saves to Pictures/Jarvies
- *"What's my RAM usage?"* → Reports system stats
- *"Create file todo.txt"* → Creates on Desktop
- *"Search for my Python projects"* → Finds matching files
- *"Write a Python script to sort a list"* → Generates code
- *"Search Google for AI news"* → Web search summary
- *"Hello Jarvies"* → Natural conversation

## 🌐 API Reference

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/health` | GET | Server status |
| `/api/command` | POST | Process a command |
| `/api/system` | GET | System metrics |
| `/api/memory/history` | GET | Chat history |
| `/api/face/enroll` | POST | Register face |
| `/api/face/verify` | POST | Authenticate |
| `/api/ws` | WebSocket | Live connection |
| `/docs` | GET | Swagger UI |

## 🗺️ Roadmap

- [ ] Ollama integration for 100% offline LLM
- [ ] Coqui TTS for neural voice output  
- [ ] Wake word detection ("Hey Jarvies")
- [ ] Playwright browser automation
- [ ] Electron desktop app packaging
- [ ] Mobile app extension (React Native)
