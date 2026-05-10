@echo off
setlocal
title Install Jarvies Startup

cd /d "%~dp0"

if not exist "jarvies_desktop_launcher.vbs" (
    echo [ERROR] jarvies_desktop_launcher.vbs was not found.
    pause
    exit /b 1
)

powershell -NoProfile -ExecutionPolicy Bypass -Command "$startup=[Environment]::GetFolderPath('Startup'); Get-ChildItem $startup -Filter 'Jarvies*.lnk' -ErrorAction SilentlyContinue | Remove-Item -Force -ErrorAction SilentlyContinue; $shortcut=Join-Path $startup 'Jarvies Desktop Assistant.lnk'; $shell=New-Object -ComObject WScript.Shell; $link=$shell.CreateShortcut($shortcut); $link.TargetPath=(Resolve-Path '.\jarvies_desktop_launcher.vbs').Path; $link.WorkingDirectory=(Resolve-Path '.').Path; $link.Description='Start Jarvies full desktop assistant when Windows starts'; $link.Save(); Write-Host '[OK] Jarvies full desktop assistant will start automatically at Windows login:' $shortcut"

echo.
echo You can now restart Windows or double-click the Desktop shortcut.
pause
