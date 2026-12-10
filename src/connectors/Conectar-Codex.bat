@echo off
cd /d "%~dp0"
echo Se agregaran hooks locales de Nucleus a tu configuracion de Codex, con respaldo.
choice /C SN /M "Continuar"
if errorlevel 2 exit /b 0
node install-hooks.js Codex
pause
