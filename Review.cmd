@echo off
cd /d "%~dp0"
set "PORT=3176"
echo Open http://127.0.0.1:3176 in your browser. Keep this window open.
node pilot.js
pause
