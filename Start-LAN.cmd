@echo off
cd /d "%~dp0"
set "HOST=0.0.0.0"
echo On a trusted Wi-Fi network, open one of the addresses below on both devices.
node -e "for(const a of Object.values(require('node:os').networkInterfaces()).flat())if(!a.internal&&a.family==='IPv4')console.log('http://'+a.address+':4180')"
set "PORT=4180"
node server.mjs
pause
