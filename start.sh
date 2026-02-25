#!/bin/bash

# 运营多Agent管控台 - 快速启动脚本

echo "🦞 运营多Agent管控台 启动中..."
echo ""

# 检查是否在项目目录
if [ ! -f "package.json" ]; then
    echo "❌ 请在项目根目录运行此脚本"
    exit 1
fi

# 检查依赖
if [ ! -d "web/node_modules" ]; then
    echo "📦 安装前端依赖..."
    cd web && npm install && cd ..
fi

# 启动Mock服务器（后台）
echo "🚀 启动Mock API服务器..."
node mock-server.js &
MOCK_PID=$!

# 等待Mock服务器启动
sleep 1

# 启动前端开发服务器
echo "🎨 启动前端开发服务器..."
cd web && npm run dev

# 清理
kill $MOCK_PID 2>/dev/null
