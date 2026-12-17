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
set BORE=D:\jiangnan-clan-migration\deploy\bin\bore.exe

echo.
echo ========================================
echo   寻根江南 · 外网访问（bore，无验证页）
echo ========================================
echo.

netsh advfirewall firewall delete rule name="寻根江南 8787" >nul 2>&1
netsh advfirewall firewall add rule name="寻根江南 8787" dir=in action=allow protocol=TCP localport=8787 >nul 2>&1

echo [1/2] 启动网站 ...
start "寻根江南-网站" /MIN "%PY%" -m uvicorn server:app --host 0.0.0.0 --port 8787 --workers 2
timeout /t 3 /nobreak >nul

if not exist "%BORE%" (
  echo 缺少 bore.exe，请先保留 deploy\bin\bore.exe
  pause
  exit /b 1
)

echo [2/2] 启动外网隧道 bore.pub ...
echo.
echo   启动成功后会显示：listening at bore.pub:端口号
echo   外网打开：http://bore.pub:端口号
echo   （无需输入 IP，无 Continue 验证页）
echo.
echo   关闭本窗口即断开外网。
echo ========================================
echo.

"%BORE%" local 8787 --to bore.pub
pause
