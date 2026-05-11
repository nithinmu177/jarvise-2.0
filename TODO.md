# Jarvies 2.0 — Implementation TODO

## Phase 1: Mobile “installable app” (PWA)
- [x] Add PWA support to `frontend/` (manifest.json + service worker via Vite plugin)
- [x] Add PWA manifest + service worker (icons: still pending real PNGs; placeholders attempted)





- [ ] Ensure `backend/main.py` correctly serves SPA/PWA assets on refresh
- [x] Build PWA service worker (workbox config simplified to avoid build crash)
- [x] Enable service worker registration in React entry (client-side)
- [ ] Replace missing PWA icons with real PNGs (pwa-icon-192.png / pwa-icon-512.png)


- [ ] Add a “Media Center” UI route/page in React

## Phase 2: Offline media generator (website/photo/video)
- [ ] Create `backend/modules/media_generator.py`
  - [ ] Website: generate static HTML/CSS/JS into an output folder and return a URL
  - [ ] Photos: offline image generation strategy (template/placeholder or local model if available)
  - [ ] Video: offline strategy (job-based placeholder/templated clip; upgrade path later)
- [ ] Add API endpoints in `backend/api/routes.py`
  - [ ] `POST /api/media/website`
  - [ ] `POST /api/media/photo`
  - [ ] `POST /api/media/video`
- [ ] Add job handling + retries in backend (simple in-process for now)

## Phase 3: “Self-fix” / watchdog
- [ ] Add centralized exception wrapper for endpoints (log + safe fallback)
- [ ] Add watchdog task in `backend/main.py` lifespan
  - [ ] Health checks for WS/LLM/TTS
  - [ ] Rebuild/repair minimal missing artifacts (if frontend/dist missing)
- [ ] Add `/api/system/repair-report`

## Phase 4: Verification
- [ ] `setup_backend.bat`
- [ ] `setup_frontend.bat`
- [ ] `start_all.bat`
- [ ] Validate PWA install prompt on mobile browser
- [ ] Test media endpoints end-to-end

