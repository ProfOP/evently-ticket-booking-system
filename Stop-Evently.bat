@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\Evently-Launcher.ps1" -Action Stop
set "EVENTLY_EXIT=%ERRORLEVEL%"
echo.
pause
endlocal & exit /b %EVENTLY_EXIT%
