@echo off
setlocal
cd /d "%~dp0"
where npm.cmd >nul 2>nul
if errorlevel 1 (
  echo Instala Node.js LTS desde https://nodejs.org/ y vuelve a abrir este archivo.
  pause
  exit /b 1
)
if not exist "node_modules\ical.js\package.json" goto install
if not exist "node_modules\electron\dist\electron.exe" goto install
goto launch
:install
(
  call npm.cmd install
  if errorlevel 1 goto error
)
:launch
call npm.cmd start
if errorlevel 1 goto error
exit /b 0
:error
echo No se pudo iniciar Nucleus. Revisa los mensajes anteriores.
pause
exit /b 1
