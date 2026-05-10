@echo off
setlocal
title Jarvies Website Mode

cd /d "%~dp0"

set "BACKEND_PORT=8000"
set "FRONTEND_PORT=5173"
set "OLLAMA_PORT=11434"
set "JARVIES_URL=http://localhost:%FRONTEND_PORT%"
set "JARVIES_ROOT=%~dp0"

call :clear_existing_jarvies
call :ensure_ollama
call :ensure_backend
if errorlevel 1 exit /b 1
call :wait_for_backend
if errorlevel 1 exit /b 1
call :ensure_frontend
call :wait_for_frontend
call :open_website_ui

exit /b 0

:clear_existing_jarvies
echo [0/5] Disconnecting other Jarvies instances...
powershell -NoProfile -ExecutionPolicy Bypass -Command "$ports=@(%BACKEND_PORT%,%FRONTEND_PORT%,47623); foreach($port in $ports){ try { Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique | Where-Object { $_ } | ForEach-Object { Stop-Process -Id $_ -Force -ErrorAction SilentlyContinue } } catch {} }"
timeout /t 2 /nobreak >nul
exit /b 0

:port_open
powershell -NoProfile -ExecutionPolicy Bypass -Command "if (Get-NetTCPConnection -LocalPort %~1 -State Listen -ErrorAction SilentlyContinue) { exit 0 } else { exit 1 }" >nul 2>nul
exit /b %errorlevel%

:ensure_ollama
call :port_open %OLLAMA_PORT%
if "%errorlevel%"=="0" exit /b 0

where ollama.exe >nul 2>nul
if errorlevel 1 (
    echo [!] Ollama was not found in PATH. Local AI will stay offline until Ollama is installed or started manually.
    exit /b 0
)

echo [1/5] Starting Ollama local AI...
start "Ollama Local AI" /min cmd /k "ollama serve"
for /l %%i in (1,1,20) do (
    call :port_open %OLLAMA_PORT%
    if not errorlevel 1 exit /b 0
    timeout /t 1 /nobreak >nul
)
echo [!] Ollama did not open port %OLLAMA_PORT% yet. Continuing Jarvies startup.
exit /b 0

:ensure_backend
call :port_open %BACKEND_PORT%
if "%errorlevel%"=="0" exit /b 0

if not exist "backend\venv\Scripts\python.exe" (
    start "Jarvies Backend Setup Needed" cmd /k "echo Run setup_backend.bat first."
    exit /b 1
)

start "Jarvies Backend - Website" /min cmd /k "cd /d ""%~dp0backend"" && set ""JARVIES_ROOT=%JARVIES_ROOT%"" && ""venv\Scripts\python.exe"" main.py"
exit /b 0

:wait_for_backend
echo [2/5] Waiting for Jarvies backend...
for /l %%i in (1,1,60) do (
    powershell -NoProfile -ExecutionPolicy Bypass -Command "try { $r = Invoke-RestMethod -Uri 'http://localhost:%BACKEND_PORT%/api/health' -TimeoutSec 2; if ($r.status -eq 'online') { exit 0 } } catch {}; exit 1" >nul 2>nul
    if not errorlevel 1 exit /b 0
    timeout /t 1 /nobreak >nul
)
start "Jarvies Backend Failed" cmd /k "echo Jarvies backend did not start on http://localhost:%BACKEND_PORT%/api/health.& echo.& echo Check backend\logs\jarvies.log, then run setup_backend.bat if dependencies are missing.& echo.& pause"
exit /b 1

:ensure_frontend
call :port_open %FRONTEND_PORT%
if "%errorlevel%"=="0" exit /b 0

if not exist "frontend\node_modules" (
    start "Jarvies Frontend Setup Needed" cmd /k "echo Run setup_frontend.bat first."
    exit /b 1
)

start "Jarvies Frontend - Website" /min cmd /k "cd /d ""%~dp0frontend"" && npm.cmd run dev -- --host 127.0.0.1 --port %FRONTEND_PORT%"
exit /b 0

:wait_for_frontend
for /l %%i in (1,1,40) do (
    call :port_open %FRONTEND_PORT%
    if not errorlevel 1 exit /b 0
    timeout /t 1 /nobreak >nul
)
exit /b 1

:open_website_ui
powershell -NoProfile -ExecutionPolicy Bypass -Command "$url='%JARVIES_URL%'; $candidates=@($env:ProgramFiles + '\Microsoft\Edge\Application\msedge.exe', ${env:ProgramFiles(x86)} + '\Microsoft\Edge\Application\msedge.exe', $env:ProgramFiles + '\Google\Chrome\Application\chrome.exe', ${env:ProgramFiles(x86)} + '\Google\Chrome\Application\chrome.exe'); $browser=$candidates | Where-Object { Test-Path $_ } | Select-Object -First 1; if ($browser) { Start-Process -FilePath $browser -ArgumentList $url } else { Start-Process $url }"
exit /b 0
