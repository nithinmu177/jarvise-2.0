@echo off
title Jarvies 2.0 — Frontend Setup
color 0B
echo.
echo  ========================================
echo    JARVIES 2.0 - Frontend Setup
echo  ========================================
echo.

:: Check Node.js
node --version >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js not found. Install from nodejs.org (v18+)
    pause
    exit /b 1
)
echo [OK] Node.js found.

node --version
npm --version

:: Navigate to frontend
cd /d "%~dp0frontend"

:: Install npm packages
echo [..] Installing frontend dependencies...
npm install

if errorlevel 1 (
    echo [ERROR] npm install failed.
    pause
    exit /b 1
)

echo.
echo  ========================================
echo    [DONE] Frontend setup complete!
echo  ========================================
echo.
echo  Run start_all.bat to launch Jarvies 2.0
echo.
pause
