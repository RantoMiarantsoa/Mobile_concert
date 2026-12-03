@echo off
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
    echo Node.js is required to run this project.
    pause
    exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
    echo npm is required to run this project.
    pause
    exit /b 1
)

if not exist "app\node_modules\@ionic\vue-router\package.json" (
    echo Installing project dependencies...
    call npm install --prefix app
    if errorlevel 1 (
        echo Dependency installation failed.
        pause
        exit /b 1
    )
)

where curl.exe >nul 2>nul
if not errorlevel 1 (
    curl.exe --silent --fail http://localhost:5173/ >nul 2>nul
    if not errorlevel 1 (
        echo The app is already running at http://localhost:5173/
        exit /b 0
    )
)

call npm run dev
