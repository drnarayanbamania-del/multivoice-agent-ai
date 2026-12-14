@echo off
setlocal
cd /d "%~dp0"
if not exist .env (copy .env.example .env >nul)
if not exist node_modules (echo Dependencies not found. Run INSTALL-WINDOWS.bat first.& pause & exit /b 1)
npm run dev
pause
