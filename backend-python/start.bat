@echo off
chcp 65001 >nul
echo ========================================
echo 合同审查系统 - Python后端启动脚本
echo ========================================
echo.

REM 检查Python是否安装
python --version >nul 2>&1
if errorlevel 1 (
    echo [错误] 未检测到Python，请先安装Python 3.8+
    echo 下载地址: https://www.python.org/downloads/
    pause
    exit /b 1
)

echo [1/3] 检查Python环境...
python --version

REM 检查.env文件
if not exist .env (
    echo.
    echo [警告] 未找到.env文件，正在创建...
    copy .env.example .env >nul
    echo [提示] 请编辑 .env 文件，填入你的 DASHSCOPE_API_KEY
    echo.
    pause
)

REM 检查依赖是否安装
echo.
echo [2/3] 检查依赖包...
pip show fastapi >nul 2>&1
if errorlevel 1 (
    echo [提示] 检测到依赖未安装，正在安装...
    pip install -r requirements.txt
    if errorlevel 1 (
        echo [错误] 依赖安装失败
        pause
        exit /b 1
    )
    echo [成功] 依赖安装完成
) else (
    echo [成功] 依赖已安装
)

REM 创建必要的目录
if not exist uploads mkdir uploads
if not exist text_cache mkdir text_cache

echo.
echo [3/3] 启动服务...
echo.
echo ========================================
echo 正在启动后端服务，请稍候...
echo ========================================
echo.

REM 启动服务
python main.py

REM 如果服务异常退出
if errorlevel 1 (
    echo.
    echo [错误] 服务启动失败
    pause
)
