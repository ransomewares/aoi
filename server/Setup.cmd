@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Install Node.js 24 LTS from https://nodejs.org/ and retry. & pause & exit /b 1)
if exist "node_modules\wrangler\bin\wrangler.js" goto ready
call npm ci --no-fund --no-audit
if errorlevel 1 (pause & exit /b 1)
:ready
node publish.mjs
pause
