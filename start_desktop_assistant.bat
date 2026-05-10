@echo off
title Jarvies Desktop Assistant
color 0B
echo.
echo  ===============================================
echo    JARVIES DESKTOP ASSISTANT
echo  ===============================================
echo.

echo.
cd /d "%~dp0"

if not exist "backend\venv\Scripts\python.exe" (
    echo [!] Backend virtual environment was not found.
    echo [!] Run setup_backend.bat first for voice, mouse, and speech support.
    echo.
    python desktop_assistant.py
    goto done
)

"backend\venv\Scripts\python.exe" desktop_assistant.py

:done
echo.
echo Jarvies Desktop Assistant closed.
pause
