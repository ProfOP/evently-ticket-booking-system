@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\Evently-Launcher.ps1" -Action Start
set "EVENTLY_EXIT=%ERRORLEVEL%"
if not "%EVENTLY_EXIT%"=="0" (
    echo.
    echo Evently could not be started. Read the message above and logs\launcher.log.
    pause
)
endlocal & exit /b %EVENTLY_EXIT%
