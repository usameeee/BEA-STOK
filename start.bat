@echo off
setlocal enableextensions
title BEA-STOK Launcher
cd /d "%~dp0"

echo ============================================
echo   BEA-STOK  -  Stock ^& Inventory Management
echo ============================================
echo.

echo [1/3] Freeing ports 4000 (API) and 5173 (Web)...
for %%P in (4000 5173) do (
  for /f "tokens=5" %%I in ('netstat -ano ^| findstr "LISTENING" ^| findstr ":%%P "') do (
    echo     - port %%P in use, killing PID %%I
    taskkill /F /PID %%I >nul 2>&1
  )
)

echo [2/3] Checking dependencies...
if not exist "node_modules" (
  echo     installing, this may take a moment...
  call npm install
) else (
  echo     dependencies already present.
)

echo [3/3] Starting API and web client...
start "BEA-STOK" cmd /k "npm run dev"

echo.
echo   API : http://localhost:4000
echo   Web : http://localhost:5173
echo.

timeout /t 5 /nobreak >nul
start "" "http://localhost:5173"

echo Launcher finished - you can close this window.
endlocal
