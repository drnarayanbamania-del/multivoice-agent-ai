@echo off
setlocal
cd /d "%~dp0"
echo =============================================
echo Narayan AI Voice Calling Agent - Local Setup
echo =============================================
where node >nul 2>nul || (echo Node.js is missing. Install Node.js 20.6 or newer first.& pause & exit /b 1)
node -v
if not exist .env (
  copy .env.example .env >nul
  echo Created .env from .env.example. Firebase remains optional for local demo mode.
)
echo Installing project dependencies...
npm install
if errorlevel 1 (echo Dependency installation failed. Check internet access and npm logs.& pause & exit /b 1)
echo.
echo Setup complete. Starting local dashboard and API...
npm run dev
pause
