@echo off
setlocal
cd /d "%~dp0"
where node.exe >nul 2>&1
if errorlevel 1 (
  echo Please install Node.js from https://nodejs.org/ first.
  pause
  exit /b 1
)
set "HOST=0.0.0.0"
set "PORT=4180"
echo Airparcel - offline sharing on a trusted private network
echo Connect both devices to the same Wi-Fi or hotspot.
echo Open the SAME address below on your phone and laptop. Prefer Wi-Fi.
node -e "for(const [name,list] of Object.entries(require('node:os').networkInterfaces()))for(const a of list)if(!a.internal&&a.family==='IPv4'&&/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/.test(a.address))console.log(name+'   http://'+a.address+':4180')"
echo Keep this window open. Press Ctrl+C when finished.
node server.mjs
pause
