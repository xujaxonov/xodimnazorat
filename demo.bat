@echo off
cd /d %~dp0
echo Namuna rejimi: http://localhost:8080  (panel paroli: demo, ilova: akmal / 111111)
start "" http://localhost:8080
node src\demo.js
pause
