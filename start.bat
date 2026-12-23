@echo off
chcp 65001 >nul
title DeepSeek WebtoHarness - Local Bridge
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Node.js 20 or newer was not found.
    echo Install it from https://nodejs.org/ and run this file again.
    pause
    exit /b 1
)

for /f "delims=" %%v in ('node -p "process.versions.node"') do set "NODE_VERSION=%%v"
echo.
echo   DeepSeek WebtoHarness
echo   Node.js %NODE_VERSION%
echo   Starting local bridge...
echo.

node server.js

if errorlevel 1 (
    echo.
    echo [ERROR] The bridge exited.
    echo If port 39999 is occupied, run:
    echo   set DSH_BRIDGE_PORT=40000 ^&^& start.bat
)

echo.
pause
