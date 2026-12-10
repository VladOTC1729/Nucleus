@echo off
setlocal
cd /d "%~dp0"
where npm.cmd >nul 2>nul
if errorlevel 1 goto error
call npm.cmd install
if errorlevel 1 goto error
call npm.cmd run build:win
if errorlevel 1 goto error
echo Instalador generado en dist.
explorer "%~dp0dist"
pause
exit /b 0
:error
echo No se pudo construir. Verifica Node.js, internet y los mensajes anteriores.
pause
exit /b 1
