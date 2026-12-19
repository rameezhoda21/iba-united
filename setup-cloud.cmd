@echo off
setlocal
cd /d "%~dp0"
".venv\Scripts\python.exe" -m backend.setup_cloud
exit /b %errorlevel%
