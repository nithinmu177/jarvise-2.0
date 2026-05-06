@echo off
title Jarvies 2.0 — Launch
color 0B
echo.
echo  ===============================================
echo    JARVIES 2.0 - Starting All Systems
echo  ===============================================
echo.

:: ── Start Backend ──────────────────────────────────────
echo [1/2] Starting Jarvies Backend (FastAPI)...
cd /d "%~dp0backend"

if not exist "venv\Scripts\activate.bat" (
    echo [ERROR] Backend not set up. Run setup_backend.bat first.
    pause
    exit /b 1
)

start "Jarvies Backend" cmd /k "call venv\Scripts\activate.bat && python main.py"
echo [OK] Backend starting on http://localhost:8000

:: Wait for backend to initialize
timeout /t 3 /nobreak >nul

:: ── Start Frontend ─────────────────────────────────────
echo [2/2] Starting Jarvies Frontend (React + Vite)...
cd /d "%~dp0frontend"

if not exist "node_modules" (
    echo [ERROR] Frontend not set up. Run setup_frontend.bat first.
    pause
    exit /b 1
)

start "Jarvies Frontend" cmd /k "npm run dev"
echo [OK] Frontend starting on http://localhost:5173

:: Wait and open browser
timeout /t 4 /nobreak >nul
echo.
echo [..] Opening Jarvies UI in browser...
start http://localhost:5173

echo.
echo  ===============================================
echo    JARVIES 2.0 IS RUNNING
echo  ===============================================
echo.
echo  Backend:  http://localhost:8000
echo  Frontend: http://localhost:5173
echo  API Docs: http://localhost:8000/docs
echo.
echo  Close the Backend and Frontend windows to stop.
echo.
pause
