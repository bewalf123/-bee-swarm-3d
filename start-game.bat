@echo off
setlocal
cd /d "%~dp0"

echo ============================================
echo   Honeycomb Valley 3D - Local Launcher
echo ============================================
echo.

echo [1/3] Pulling latest changes from origin/main...
git pull origin main
if errorlevel 1 (
  echo Warning: git pull failed. Continuing with local files...
)
echo.

if not exist "node_modules" (
  echo [2/3] node_modules not found. Running npm install...
  call npm install --legacy-peer-deps
  if errorlevel 1 (
    echo Error: npm install failed. Please check Node.js/npm installation.
    pause
    exit /b 1
  )
) else (
  echo [2/3] node_modules already installed.
)
echo.

echo [3/3] Opening http://localhost:3000/ and starting dev server...
start "" cmd /c "timeout /t 2 /nobreak >nul && start "" "http://localhost:3000/""
call npm run dev
endlocal
