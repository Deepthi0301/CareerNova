@echo off
title CareerNova — Backend
echo ============================================
echo  CareerNova - Backend (FastAPI)
echo  Running on http://localhost:8000
echo  Press Ctrl+C to stop.
echo ============================================
echo.

cd /d "%~dp0backend"
python start.py
pause
