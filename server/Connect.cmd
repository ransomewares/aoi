@echo off
cd /d "%~dp0"
if not exist "node_modules\wrangler\bin\wrangler.js" (echo Run Setup.cmd first. & pause & exit /b 1)
node publish.mjs --oauth
pause
