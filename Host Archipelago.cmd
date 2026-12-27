@echo off
title Archipelago
chcp 65001 >nul
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo   This needs Node.js. Get it from https://nodejs.org, install it, and start this again.
  echo.
  pause
  exit /b 1
)
node "%~dp0host\host.mjs" %*
echo.
pause
