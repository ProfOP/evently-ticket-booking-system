@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\Evently-Launcher.ps1" -Action Start
if errorlevel 1 (
    echo.
    echo Evently could not be started. Read the message above and logs\launcher.log.
    pause
)
endlocal
