@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\Evently-Launcher.ps1" -Action Stop
echo.
pause
endlocal
