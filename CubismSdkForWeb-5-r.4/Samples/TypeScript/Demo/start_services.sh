#!/bin/bash
# 启动数据库
sudo systemctl start mysql

# 启动Live2D模型（假设使用本地服务器）
cd /path/to/live2d && npm start
