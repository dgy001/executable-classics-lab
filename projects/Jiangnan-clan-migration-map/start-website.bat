@echo off
chcp 65001 >nul
cd /d "%~dp0"

if exist ".\.venv\Scripts\python.exe" (
  set "PY=.\.venv\Scripts\python.exe"
) else if exist "D:\library-query\.venv\Scripts\python.exe" (
  set "PY=D:\library-query\.venv\Scripts\python.exe"
) else (
  set "PY=python"
)

set APP_ENV=production
set HOST=0.0.0.0
set PORT=8787

echo.
echo ========================================
echo   寻根江南 · 本机网站服务
echo ========================================
echo.
echo   本机访问:   http://127.0.0.1:8787
echo   局域网访问: http://192.168.1.120:8787
echo.
echo   同一 WiFi/网线下的手机、电脑用上面局域网地址打开。
echo   关闭本窗口即停止服务。
echo ========================================
echo.

REM 放行防火墙（已存在则忽略错误）
netsh advfirewall firewall delete rule name="寻根江南 8787" >nul 2>&1
netsh advfirewall firewall add rule name="寻根江南 8787" dir=in action=allow protocol=TCP localport=8787 >nul 2>&1

"%PY%" -m uvicorn server:app --host 0.0.0.0 --port 8787 --workers 2
pause
