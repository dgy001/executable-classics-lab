@echo off
REM 打包并提示上传到阿里云（在项目根目录运行）
cd /d "%~dp0.."
set OUT=%TEMP%\xungen-aliyun.tgz
echo Packing to %OUT% ...
tar --exclude=.venv --exclude=__pycache__ --exclude=.git --exclude=*.pyc --exclude=.env -czf "%OUT%" .
echo.
echo Done: %OUT%
echo Next:
echo   scp "%OUT%" root@你的公网IP:/opt/xungen.tgz
echo   ssh root@你的公网IP
echo   See deploy/ALIYUN.md
explorer /select,"%OUT%"
