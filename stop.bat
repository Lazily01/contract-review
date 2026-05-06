@echo off
chcp 65001 >nul
echo ========================================
echo 合同管理系统 - 停止所有服务
echo ========================================
echo.

echo 正在停止所有服务...
echo.

REM 清理 3000 端口（前端）
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :3000 ^| findstr LISTENING') do (
    echo 正在关闭端口 3000 的进程 %%a
    taskkill /F /PID %%a >nul 2>&1
)

REM 清理 3001 端口（后端）
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :3001 ^| findstr LISTENING') do (
    echo 正在关闭端口 3001 的进程 %%a
    taskkill /F /PID %%a >nul 2>&1
)

REM 清理所有 node 和 nodemon 进程
echo 正在清理所有 Node.js 进程...
taskkill /F /IM node.exe >nul 2>&1
taskkill /F /IM nodemon.exe >nul 2>&1

echo.
echo ========================================
echo 所有服务已停止！
echo ========================================
echo.
pause
