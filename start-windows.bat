@echo off
REM Double-click to start the Move Mentor on Windows. Close this window to stop it.
cd /d "%~dp0"
start "" http://localhost:8765
python serve.py 8765 || py serve.py 8765
pause
