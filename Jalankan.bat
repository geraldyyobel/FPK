@echo off
cd /d "%~dp0"
python -I app.py
if errorlevel 1 pause
