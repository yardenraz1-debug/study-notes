@echo off
setlocal
cd /d "%~dp0" || goto failed
if not defined LOCALAPPDATA goto failed
set "ENV_DIR=%LOCALAPPDATA%\StudyNotesLocal\venv"
set "PYTHON=%ENV_DIR%\Scripts\python.exe"
set "PYTHONHOME="
set "PYTHONPATH="
echo Preparing Study Notes...
if exist "%PYTHON%" goto checkpip
py -3 -m venv --without-pip "%ENV_DIR%"
if errorlevel 1 goto failed
:checkpip
"%PYTHON%" -m pip --version >nul 2>&1
if not errorlevel 1 goto install
echo Installing pip in the local Study Notes environment...
"%PYTHON%" -m ensurepip --upgrade
if errorlevel 1 goto pipfailed
"%PYTHON%" -m pip --version
if errorlevel 1 goto pipfailed
:install
"%PYTHON%" -m pip install -r requirements.txt
if errorlevel 1 goto failed
"%PYTHON%" study.py
if errorlevel 1 goto failed
exit /b 0
:pipfailed
echo Python could not install pip. Check the error above and repair your Python installation if ensurepip is missing.
:failed
echo Study Notes could not start. See the error above.
pause
exit /b 1
