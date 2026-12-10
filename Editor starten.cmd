@echo off
chcp 65001 >nul
cd /d "%~dp0"
where py >nul 2>nul
if %errorlevel%==0 (
  py -3 tools\serve.py editor.html
) else (
  where python >nul 2>nul
  if errorlevel 1 (
    echo Python wurde nicht gefunden. Bitte Python 3 von python.org installieren.
    pause
    exit /b 1
  )
  python tools\serve.py editor.html
)
if errorlevel 1 pause
