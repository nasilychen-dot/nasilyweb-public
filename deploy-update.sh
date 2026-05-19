#!/bin/bash
set -e

echo "===== 开始自动部署 ====="

# 1. 拉取最新代码
echo ">>> 拉取最新代码..."
git pull origin main

# 2. 获取当前 commit hash（短标签）
GIT_HASH=$(git rev-parse --short HEAD)
echo ">>> 当前 commit: $GIT_HASH"

# 3. 重建所有镜像（docker compose build）
echo ">>> 重新构建镜像..."
docker compose build

# 4. 给镜像打上带版本号的标签
echo ">>> 为镜像打标签..."
# 如果你的 compose 定义里没有 image 字段，调整下面的镜像名为实际镜像名
docker tag myweb-backend:latest crpi-ccuo15wr1boyxim9.cn-shanghai.personal.cr.aliyuncs.com/nasily-web/myweb-backend:$GIT_HASH || true
docker tag myweb-frontend:latest crpi-ccuo15wr1boyxim9.cn-shanghai.personal.cr.aliyuncs.com/nasily-web/myweb-frontend:$GIT_HASH || true

# 5. 更新 Kubernetes Deployment 的镜像
echo ">>> 更新后端 Deployment..."
kubectl -n myweb set image deployment/backend backend=crpi-ccuo15wr1boyxim9.cn-shanghai.personal.cr.aliyuncs.com/nasily-web/myweb-backend:$GIT_HASH

echo ">>> 更新前端 Deployment..."
kubectl -n myweb set image deployment/frontend frontend=crpi-ccuo15wr1boyxim9.cn-shanghai.personal.cr.aliyuncs.com/nasily-web/myweb-frontend:$GIT_HASH

# 6. 等待滚动更新完成
echo ">>> 等待后端更新完成..."
kubectl -n myweb rollout status deployment/backend --timeout=120s

echo ">>> 等待前端更新完成..."
kubectl -n myweb rollout status deployment/frontend --timeout=120s

# 7. 可选：清理旧的悬空镜像（释放磁盘空间）
echo ">>> 清理本地旧镜像..."
docker image prune -f --filter "until=24h"

echo "===== 部署完成！当前版本: $GIT_HASH ====="
