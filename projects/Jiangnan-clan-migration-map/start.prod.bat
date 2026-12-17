@echo off
cd /d "%~dp0"
if exist ".\.venv\Scripts\python.exe" (
  set PY=.\.venv\Scripts\python.exe
) else if exist "D:\library-query\.venv\Scripts\python.exe" (
  set PY=D:\library-query\.venv\Scripts\python.exe
) else (
  set PY=python
)
set APP_ENV=production
set HOST=0.0.0.0
set PORT=8787
echo Starting 寻根江南 on http://0.0.0.0:%PORT%
%PY% -m uvicorn server:app --host 0.0.0.0 --port %PORT% --workers 2
