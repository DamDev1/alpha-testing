@echo off
title AlphaSync MT5 Worker Engine
color 0A

echo ========================================================
echo        AlphaSync 24/7 MT5 Copier Worker Engine
echo ========================================================
echo.

cd /d "%~dp0"

echo [1/3] Checking Python dependencies...
python -m pip install -r requirements.txt --quiet

echo [2/3] Checking .env configuration...
if not exist .env (
    echo [WARNING] .env file not found! Copying from .env.example...
    copy .env.example .env
    echo Please edit worker\.env with your real MONGODB_URI and AES_ENCRYPTION_KEY!
    pause
    exit /b 1
)

echo [3/3] Starting AlphaSync MT5 Worker on port 8000...
echo.
python server.py

pause

