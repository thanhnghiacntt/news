@echo off
setlocal
cd /d "%~dp0"
chcp 65001 >nul
set PYTHONUTF8=1
if not exist ".venv\Scripts\python.exe" (
  where py >nul 2>nul
  if errorlevel 1 (
    python -m venv .venv
  ) else (
    py -3 -m venv .venv
  )
  if errorlevel 1 goto fail
)
if not exist .env copy /Y .env.example .env >nul
if exist .venv\installed.txt (
 fc /B requirements.txt .venv\installed.txt >nul
 if not errorlevel 1 goto run
)
".venv\Scripts\python.exe" -m pip install -r requirements.txt
if errorlevel 1 goto fail
copy /Y requirements.txt .venv\installed.txt >nul
:run
".venv\Scripts\python.exe" run.py
if errorlevel 1 goto fail
exit /b 0
:fail
echo Khong khoi dong duoc. Kiem tra Python 3.12 hoac 3.13, ket noi mang va cau hinh .env.
pause
exit /b 1
