@echo off
title Jarvies 2.0 — Backend Setup
color 0B
echo.
echo  ========================================
echo    JARVIES 2.0 - Backend Setup
echo  ========================================
echo.

:: Check Python
python --version >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Python not found. Install Python 3.10+ from python.org
    pause
    exit /b 1
)
echo [OK] Python found.

:: Navigate to backend
cd /d "%~dp0backend"

:: Copy .env if not exists
if not exist ".env" (
    copy ".env.example" ".env"
    echo [OK] Created .env from .env.example
    echo [!] Edit backend\.env and add your OpenAI API key for full AI features.
) else (
    echo [OK] .env already exists.
)

:: Create virtual environment
if not exist "venv" (
    echo [..] Creating virtual environment...
    python -m venv venv
    echo [OK] Virtual environment created.
) else (
    echo [OK] Virtual environment exists.
)

:: Activate venv
call venv\Scripts\activate.bat

:: Upgrade pip
echo [..] Upgrading pip...
python -m pip install --upgrade pip --quiet

:: Install core dependencies (fast install without heavy optional packages)
echo [..] Installing Python dependencies (this may take a few minutes)...
echo     Installing core packages...
pip install fastapi==0.111.0 uvicorn[standard]==0.29.0 websockets==12.0 python-multipart==0.0.9 --quiet
pip install python-dotenv==1.0.1 pydantic==2.7.1 httpx==0.27.0 aiofiles==23.2.1 --quiet
pip install loguru==0.7.2 rich==13.7.1 --quiet
pip install psutil==5.9.8 pyautogui==0.9.54 --quiet
pip install SpeechRecognition==3.10.4 pyttsx3==2.90 sounddevice==0.5.1 standard-aifc==3.13.0 standard-chunk==3.13.0 audioop-lts==0.2.1 --quiet
pip install pytesseract==0.3.13 --quiet
pip install openai==1.30.1 --quiet

echo.
echo [..] Installing optional packages (ChromaDB, sentence-transformers)...
pip install chromadb==0.5.0 --quiet
pip install sentence-transformers==2.7.0 --quiet

echo.
echo [..] Installing face recognition packages (OpenCV + DeepFace)...
pip install opencv-python==4.12.0.88 --quiet
pip install deepface==0.0.93 --quiet

echo.
echo [..] Installing remaining packages...
pip install pandas==2.2.2 numpy==2.2.6 --quiet
pip install pywin32==306 --quiet
pip install send2trash --quiet

echo.
echo  ========================================
echo    [DONE] Backend setup complete!
echo  ========================================
echo.
echo  Next steps:
echo    1. Edit backend\.env and add your OpenAI API key (optional)
echo    2. Run start_all.bat to launch Jarvies 2.0
echo.
pause
