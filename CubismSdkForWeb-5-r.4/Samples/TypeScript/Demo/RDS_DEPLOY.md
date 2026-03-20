# RDS 接入与上线说明

本项目已完成：

- 访客留言表单（guestbook.html）
- Node.js API（server/server.js）
- 阿里云 RDS MySQL 建表（自动建表 + SQL 脚本）

## 1. 配置环境变量

复制 `.env.example` 为 `.env`，并填写真实密码：

```bash
cp .env.example .env
```

`.env` 关键项：

- `RDS_HOST=rm-cn-8h74pczsl0001wfo.rwlb.rds.aliyuncs.com`
- `RDS_PORT=3306`
- `RDS_USER=nasily`
- `RDS_PASSWORD=你的真实密码`
- `RDS_DATABASE=neuro_site`
- `PORT=3000`

## 2. 安装依赖

```bash
npm install
```

## 3. 生成前端静态文件

```bash
npm run build:prod
```

## 4. 启动后端 + 静态站点

```bash
npm run start:api
```

服务默认监听 `3000`：

- 页面：`http://你的服务器IP:3000/guestbook.html`
- 健康检查：`http://你的服务器IP:3000/api/health`

## 5. 首次建表

服务启动时会自动建表 `guestbook_comments`。

如需手动建表，可执行：

`server/init.sql`

## 6. Nginx 反向代理（推荐）

域名备案后建议使用 Nginx 对外暴露 80/443，转发到 3000。

你的域名：`www.nasily.cn`（已提供模板配置文件：`server/nginx.www.nasily.cn.conf`）

示例：

```nginx
server {
    listen 80;
    server_name www.nasily.cn;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
```

## 7. API 列表

- `GET /api/health`
- `GET /api/comments?keyword=xxx`
- `POST /api/comments`
- `POST /api/comments/:id/like`
- `DELETE /api/comments/:id`（需 body: `{ userId }`）
