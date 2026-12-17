@echo off
setlocal
cd /d "%~dp0"
".venv\Scripts\python.exe" -m api.setup_cloud
exit /b %errorlevel%
