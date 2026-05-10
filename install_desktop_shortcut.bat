@echo off
setlocal
title Install Jarvies Desktop Shortcut

cd /d "%~dp0"

if not exist "jarvies_desktop_launcher.vbs" (
    echo [ERROR] jarvies_desktop_launcher.vbs was not found.
    pause
    exit /b 1
)

powershell -NoProfile -ExecutionPolicy Bypass -Command "$desktop=[Environment]::GetFolderPath('Desktop'); Get-ChildItem $desktop -Filter 'Jarvies*.lnk' -ErrorAction SilentlyContinue | Remove-Item -Force -ErrorAction SilentlyContinue; $target=(Resolve-Path '.\jarvies_desktop_launcher.vbs').Path; $work=(Resolve-Path '.').Path; $shell=New-Object -ComObject WScript.Shell; foreach ($name in @('Jarvies 2.0.lnk', 'Jarvies AI Desktop.lnk', 'Daddy''s Home - Jarvies.lnk')) { $shortcut=Join-Path $desktop $name; $link=$shell.CreateShortcut($shortcut); $link.TargetPath=$target; $link.WorkingDirectory=$work; $link.Description='Start Jarvies 2.0 full desktop assistant'; $link.Save(); Write-Host '[OK] Desktop shortcut created:' $shortcut }"

echo.
echo Double-click "Jarvies 2.0" on your desktop to start the full Jarvies desktop assistant.
pause
