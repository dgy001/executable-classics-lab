@echo off
cd /d D:\jiangnan-clan-migration
if exist ".\.venv\Scripts\python.exe" (
  set PY=.\.venv\Scripts\python.exe
) else if exist "D:\library-query\.venv\Scripts\python.exe" (
  set PY=D:\library-query\.venv\Scripts\python.exe
) else (
  set PY=python
)
REM 本机开发默认也对外网卡开放，方便局域网预览；只要本机可改回 127.0.0.1
%PY% -m uvicorn server:app --host 0.0.0.0 --port 8787
