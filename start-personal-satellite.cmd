@echo off
setlocal
cd /d "%~dp0"
where py >nul 2>nul
if not errorlevel 1 (
  py -3 tools\start-personal-satellite.py
  goto :end
)
where python >nul 2>nul
if not errorlevel 1 (
  python tools\start-personal-satellite.py
  goto :end
)
echo Python 3 is required: https://www.python.org/downloads/windows/
:end
pause
