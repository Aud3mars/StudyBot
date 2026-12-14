@echo off
chcp 65001 >nul
set "PYTHONUTF8=1"
set "PYTHONIOENCODING=utf-8"
cd /d "%~dp0backend"
if not exist ".venv\Scripts\python.exe" (
  echo Run RUN_STUDYBOT.bat first to install the environment.
  pause
  exit /b 1
)
"%~dp0backend\.venv\Scripts\python.exe" -m uvicorn app.main:app --host 127.0.0.1 --port 8000
pause
