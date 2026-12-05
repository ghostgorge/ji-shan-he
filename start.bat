@echo off
rem 山河折页：启动本地服务器并打开浏览器（关闭这个窗口即停止）
cd /d "%~dp0"
start "" http://localhost:5173/
python tools\serve.py 5173
