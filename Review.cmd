@echo off
cd /d "%~dp0"
set "HOST=127.0.0.1"
set "PORT=3176"
set "TMS_API_KEY="
set "ENABLE_EVAL=0"
set "NODE_ENV=development"
set "DATA_DIR=data/review"
set "PILOT_FILE="
if exist "..\..\work\pack\ndr_events.jsonl" set "PILOT_FILE=..\..\work\pack\ndr_events.jsonl"
echo Open http://127.0.0.1:3176 in your browser. Keep this window open.
node server.js
pause
