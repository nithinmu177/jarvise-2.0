@echo off
setlocal
title Uninstall Jarvies Startup

powershell -NoProfile -ExecutionPolicy Bypass -Command "$startup=[Environment]::GetFolderPath('Startup'); $shortcuts=Get-ChildItem $startup -Filter 'Jarvies*.lnk' -ErrorAction SilentlyContinue; if ($shortcuts) { $shortcuts | Remove-Item -Force; Write-Host '[OK] Removed Jarvies startup shortcuts.' } else { Write-Host '[OK] Startup shortcut was not installed.' }"

echo.
pause
