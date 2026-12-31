@echo off
cd /d "%~dp0"
call npm install
start "" cmd /c "timeout /t 3 >nul & start http://localhost:4000"
node src/server.js
pause