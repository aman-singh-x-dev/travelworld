@echo off
setlocal
cd /d "%~dp0"

set "NODE_EXE="
set "NODE_DIR="
for /f "delims=" %%I in ('where node 2^>nul') do (
    set "NODE_EXE=%%~fI"
    set "NODE_DIR=%%~dpI"
    goto :found_node
)

:found_node
if not defined NODE_EXE (
    echo [Travel World] Node.js LTS ^(^>= 18.18.0^) was not found on your PATH.
    echo Please download and install Node.js LTS from: https://nodejs.org/
    pause
    exit /b 1
)

rem Put node.exe's directory first so a stray node_modules\npm\bin entry on PATH cannot shadow npm.cmd.
set "PATH=%NODE_DIR:~0,-1%;%PATH%"

set "NPM_CLI="
if exist "%NODE_DIR%node_modules\npm\bin\npm-cli.js" (
    set "NPM_CLI=%NODE_DIR%node_modules\npm\bin\npm-cli.js"
)

set "NEED_SETUP="
if not exist "server\node_modules" set "NEED_SETUP=1"
if not exist "client\node_modules" set "NEED_SETUP=1"
if not exist ".env" set "NEED_SETUP=1"

if defined NEED_SETUP (
    echo [Travel World] Running initial setup...
    "%NODE_EXE%" scripts\setup.mjs
    if errorlevel 1 (
        echo [Travel World] Setup failed. Review the error above.
        pause
        exit /b 1
    )
)

findstr /c:"<username>" ".env" >nul 2>&1
if not errorlevel 1 (
    echo [Travel World] Paste your MongoDB Atlas MONGO_URI in .env, save the file, then return here.
    start "" notepad ".env"
    pause
)

if not exist "client\dist\index.html" (
    echo [Travel World] Building client bundle...
    if defined NPM_CLI (
        "%NODE_EXE%" "%NPM_CLI%" --prefix client run build
    ) else (
        call npm run build
    )
    if errorlevel 1 (
        echo [Travel World] Client build failed. Review the error above.
        pause
        exit /b 1
    )
)

echo [Travel World] Starting server at http://localhost:5000 ...
start "" /b powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Seconds 3; Start-Process 'http://localhost:5000'"

"%NODE_EXE%" server\src\index.js
if errorlevel 1 (
    echo.
    echo [Travel World] Server exited with an error. Check your .env MONGO_URI or Atlas network access.
    pause
    exit /b 1
)
