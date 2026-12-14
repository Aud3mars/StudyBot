@echo off
setlocal
chcp 65001 >nul
set "PYTHONUTF8=1"
set "PYTHONIOENCODING=utf-8"
cd /d "%~dp0"
title 

echo 
echo          
echo 
echo.

where py >nul 2>nul
if errorlevel 1 (
  echo ERROR: Python launcher not found. Install Python 3.11+ and enable Add Python to PATH.
  pause
  exit /b 1
)

if not exist "backend\.venv\Scripts\python.exe" (
  echo Creating Python virtual environment...
  py -3 -m venv "backend\.venv"
  if errorlevel 1 goto error
)

set "PYEXE=%~dp0backend\.venv\Scripts\python.exe"
if not exist "%PYEXE%" goto error

echo Checking Python dependencies...
"%PYEXE%" -c "import fastapi, uvicorn, sqlalchemy, aiosqlite, greenlet, alembic, jwt, pwdlib, email_validator" >nul 2>nul
if errorlevel 1 (
  echo Installing required packages. Internet is needed on first launch...
  "%PYEXE%" -m pip install -r "backend\requirements.txt"
  if errorlevel 1 goto error
)

echo Preparing local database...
pushd backend
"%PYEXE%" -m alembic upgrade head
if errorlevel 1 (
  popd
  goto error
)
popd

powershell -NoProfile -ExecutionPolicy Bypass -Command "try { $r=Invoke-WebRequest -UseBasicParsing http://127.0.0.1:8000/health -TimeoutSec 2; exit 2 } catch { exit 0 }"
if errorlevel 1 (
  echo ERROR: Port 8000 is already in use. Close the other StudyBot server window and try again.
  pause
  exit /b 1
)

echo Starting the single local server (frontend + backend)...
start "StudyBot Backend" /D "%~dp0backend" "%PYEXE%" -m uvicorn app.main:app --host 127.0.0.1 --port 8000

echo Waiting for StudyBot...
powershell -NoProfile -ExecutionPolicy Bypass -Command "$ok=$false; for($i=0;$i -lt 60;$i++){ try { $r=Invoke-WebRequest -UseBasicParsing http://127.0.0.1:8000/health -TimeoutSec 2; if($r.StatusCode -eq 200){$ok=$true;break} } catch {}; Start-Sleep -Seconds 1 }; if(-not $ok){exit 1}"
if errorlevel 1 (
  echo ERROR: Backend did not start. Check the StudyBot Backend window for the Python error.
  pause
  exit /b 1
)

echo Opening StudyBot in your browser...
start "" "http://127.0.0.1:8000/"
echo.
echo StudyBot is running. Keep the StudyBot Backend window open.
echo Demo login: student@example.com
echo Demo password: strongpass123
echo.
pause
exit /b 0

:error
echo.
echo StudyBot could not start. Check the error above.
pause
exit /b 1
