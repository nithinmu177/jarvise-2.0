@echo off
setlocal
title Jarvies 2.0 - Website Launch
color 0B

cd /d "%~dp0"

echo.
echo  ===============================================
echo    JARVIES 2.0 - Website Mode
echo  ===============================================
echo.
echo  This launcher starts only the Jarvies website, backend, and Ollama connection.
echo.

call "%~dp0start_jarvies_desktop.bat"
