#!/bin/bash

echo "========================================"
echo "合同审查系统 - Python后端启动脚本"
echo "========================================"
echo ""

# 检查Python是否安装
if ! command -v python3 &> /dev/null; then
    echo "[错误] 未检测到Python3，请先安装Python 3.8+"
    exit 1
fi

echo "[1/3] 检查Python环境..."
python3 --version

# 检查.env文件
if [ ! -f .env ]; then
    echo ""
    echo "[警告] 未找到.env文件，正在创建..."
    cp .env.example .env
    echo "[提示] 请编辑 .env 文件，填入你的 DASHSCOPE_API_KEY"
    echo ""
    read -p "按回车键继续..."
fi

# 检查依赖是否安装
echo ""
echo "[2/3] 检查依赖包..."
if ! python3 -c "import fastapi" &> /dev/null; then
    echo "[提示] 检测到依赖未安装，正在安装..."
    pip3 install -r requirements.txt
    if [ $? -ne 0 ]; then
        echo "[错误] 依赖安装失败"
        exit 1
    fi
    echo "[成功] 依赖安装完成"
else
    echo "[成功] 依赖已安装"
fi

# 创建必要的目录
mkdir -p uploads
mkdir -p text_cache

echo ""
echo "[3/3] 启动服务..."
echo ""
echo "========================================"
echo "正在启动后端服务，请稍候..."
echo "========================================"
echo ""

# 启动服务
python3 main.py

# 如果服务异常退出
if [ $? -ne 0 ]; then
    echo ""
    echo "[错误] 服务启动失败"
    read -p "按回车键退出..."
fi
