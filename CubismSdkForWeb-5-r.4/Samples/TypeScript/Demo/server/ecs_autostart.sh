#!/usr/bin/env bash
set -euo pipefail

APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"

cd "$APP_DIR"

npm install
npm run pm2:start
npm run pm2:save

pm2 startup systemd -u "$(whoami)" --hp "$HOME"

echo "PM2 自启动已配置。请执行上面 pm2 startup 命令输出里的 sudo 命令完成开机启动注册。"
