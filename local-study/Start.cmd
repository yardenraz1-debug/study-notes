@echo off
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" py -3 -m venv .venv
if not exist ".venv\Scripts\python.exe" goto failed
.venv\Scripts\python.exe -m pip install -r requirements.txt
if errorlevel 1 goto failed
.venv\Scripts\python.exe study.py
if not errorlevel 1 exit /b
:failed
echo Check that Python 3.12 or 3.13 with Tk and the Python launcher is installed.
pause
