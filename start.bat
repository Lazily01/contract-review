@echo off
chcp 65001 >nul
echo ========================================
echo 合同管理系统 - 一键启动
echo ========================================
echo.

echo [1/3] 正在清理端口占用...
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
echo [2/3] 等待端口释放...
timeout /t 2 /nobreak >nul
echo.

echo [3/3] 启动服务...
echo.

REM 启动后端服务
echo 启动后端服务 (端口 3001)...
start "合同系统-后端" cmd /k "cd /d %~dp0backend && npm run dev"

REM 等待后端启动
timeout /t 3 /nobreak >nul

REM 启动前端服务
echo 启动前端服务 (端口 3000)...
start "合同系统-前端" cmd /k "cd /d %~dp0frontend && npm run dev"

echo.
echo ========================================
echo 启动完成！
echo ========================================
echo.
echo 后端服务: http://localhost:3001
echo 前端服务: http://localhost:3000
echo.
echo 浏览器将在 5 秒后自动打开...
echo.

REM 等待前端服务完全启动
timeout /t 5 /nobreak >nul

REM 自动打开浏览器
start http://localhost:3000

echo 如需关闭服务，请直接关闭对应的命令行窗口
echo.
pause
