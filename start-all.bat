@echo off
chcp 65001 >nul
title 合同审查系统 - 一键启动
color 0A

echo ========================================
echo    合同审查系统 - 一键启动脚本
echo ========================================
echo.
echo [提示] 此脚本将同时启动前端和后端服务
echo.

REM 检查Node.js
echo [1/4] 检查Node.js环境...
node --version >nul 2>&1
if errorlevel 1 (
    echo [错误] 未检测到Node.js，请先安装Node.js
    echo 下载地址: https://nodejs.org/
    pause
    exit /b 1
)
node --version

REM 检查Python
echo.
echo [2/4] 检查Python环境...
python --version >nul 2>&1
if errorlevel 1 (
    echo [错误] 未检测到Python，请先安装Python 3.8+
    echo 下载地址: https://www.python.org/downloads/
    pause
    exit /b 1
)
python --version

REM 检查后端依赖
echo.
echo [3/4] 检查后端依赖...
cd backend-python
if not exist .env (
    echo [警告] 未找到.env文件，正在创建...
    copy .env.example .env >nul
    echo [提示] 请编辑 backend-python\.env 文件，填入你的 DASHSCOPE_API_KEY
    echo.
    pause
)

pip show fastapi >nul 2>&1
if errorlevel 1 (
    echo [提示] 正在安装Python依赖...
    pip install -r requirements.txt
    if errorlevel 1 (
        echo [错误] Python依赖安装失败
        cd ..
        pause
        exit /b 1
    )
)

REM 创建必要目录
if not exist uploads mkdir uploads
if not exist text_cache mkdir text_cache

cd ..

REM 检查前端依赖
echo.
echo [4/4] 检查前端依赖...
cd frontend
if not exist node_modules (
    echo [提示] 正在安装前端依赖，请稍候...
    call npm install
    if errorlevel 1 (
        echo [错误] 前端依赖安装失败
        cd ..
        pause
        exit /b 1
    )
)
cd ..

echo.
echo ========================================
echo    准备就绪，正在启动服务...
echo ========================================
echo.
echo [后端] Python FastAPI - http://localhost:3001
echo [前端] React + Vite   - http://localhost:5173
echo.
echo [提示] 按 Ctrl+C 可以停止服务
echo ========================================
echo.

REM 启动后端（新窗口）
start "Backend-Python-FastAPI" cmd /k "cd backend-python && python main.py"

REM 等待2秒让后端先启动
timeout /t 2 /nobreak >nul

REM 启动前端（新窗口）
start "Frontend-React-Vite" cmd /k "cd frontend && npm run dev"

echo.
echo [成功] 前后端服务已在新窗口中启动！
echo.
echo 访问地址：
echo   前端: http://localhost:5173
echo   后端: http://localhost:3001
echo   API文档: http://localhost:3001/docs
echo.
echo 按任意键关闭此窗口（不会停止服务）...
pause >nul
