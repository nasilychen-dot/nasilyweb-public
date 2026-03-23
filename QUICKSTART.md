# 快速开始指南

## 本地测试（Windows 开发环境）

### 1️⃣ 启动后端服务
```powershell
cd "c:\Users\m1821\Desktop\myweb\CubismSdkForWeb-5-r.4\Samples\TypeScript\Demo"
npm run start:ecs
```
✅ 服务将在 http://localhost:5000 启动

### 2️⃣ 打开浏览器
访问 http://localhost:5000/guestbook.html

### 3️⃣ 开始测试

#### 场景A：作为新用户
1. 点击"注册账户"标签
2. 输入用户名（如 `testuser`）和密码（如 `1111`）
3. 点击"注册新账户"
4. ✅ 提示"注册成功"，输入框保持原值
5. 自动切换到"账户登录"
6. 输入用户名和密码，点击"用户登录"
7. ✅ 显示用户状态卡片

#### 场景B：作为访客
1. 点击"访客登录"标签
2. 点击"访客登录"按钮
3. ✅ 进入访客模式，可查看和点赞留言
4. ✅ 无法看到发表表单

#### 场景C：作为管理员
1. 点击"账户登录"标签
2. 输入 `nasily` 和 `2580`
3. 点击"管理员登录"
4. ✅ 以管理员身份登录，可删除他人留言

#### 场景D：发表留言
1. 以普通用户登录
2. 在中间栏"发表留言"部分：
   - 输入显示名（可选）
   - 输入留言内容
3. 点击"发布留言"
4. ✅ 留言出现在"我的留言"和右侧"查找留言"中

#### 场景E：删除留言
1. 在"我的留言"中找到自己的留言
2. 点击"删除"按钮
3. 确认删除
4. ✅ 留言被删除，可发表新留言

---

## ECS 部署（生产环境）

### 1️⃣ SSH 连接到 ECS
```bash
ssh root@8.136.31.7
```

### 2️⃣ 进入项目目录
```bash
cd /root/nasily_web/CubismSdkForWeb-5-r.4/Samples/TypeScript/Demo
```

### 3️⃣ 拉取最新代码
```bash
git pull origin main
```

### 4️⃣ 安装依赖（首次）
```bash
npm install
```

### 5️⃣ 构建生产版本
```bash
npm run build:prod
```

### 6️⃣ 启动服务
```bash
# 方式A：直接启动（前台运行）
npm run start:ecs

# 方式B：使用 PM2 启动（推荐）
npm run pm2:start
```

### 7️⃣ 验证服务
```bash
curl http://127.0.0.1:5000/api/health
```
✅ 返回 `{"ok":true,"dbReady":true,"time":...}` 表示成功

### 8️⃣ （可选）配置开机自启
```bash
npm run pm2:save
pm2 startup systemd -u root --hp /root
# 复制上一步输出的 sudo 命令并执行
```

---

## 关键命令速查

### 本地开发
```bash
# 启动后端
npm run start:ecs

# 启动前端 Vite dev server（另开一个终端）
npm run dev

# 生产构建
npm run build:prod
```

### PM2 管理（ECS）
```bash
npm run pm2:start      # 启动服务
npm run pm2:restart    # 重启服务
npm run pm2:stop       # 停止服务
npm run pm2:save       # 保存配置
pm2 logs               # 查看日志
pm2 list               # 查看进程列表
```

### Git 同步
```bash
git pull origin main      # 拉取最新代码
git add -A && git commit -m "msg"  # 提交
git push origin main      # 推送
```

---

## 测试账号

### 管理员
- 用户名：`nasily`
- 密码：`2580`

### 测试用户（自创建）
- 用户名：`testuser`
- 密码：`1111`

---

## 常见问题排查

### 问题1：连接数据库失败
```
错误：数据库连接失败，将在 10000ms 后重试
```
**排查**：
- 检查 `.env` 文件中的数据库配置
- 确认 RDS 白名单中包含 ECS IP（`8.136.31.7`）
- 在 ECS 上运行：`mysql -h<RDS_HOST> -u<USER> -p<PASS> <DB>`

### 问题2：访问 guestbook.html 出现 404
**排查**：
- 确保前端已构建：`npm run build:prod`
- 检查 `dist/` 目录是否存在
- 查看后端日志中的静态文件路由

### 问题3：登录后看不到留言表单
**排查**：
- 检查浏览器控制台是否有 JS 错误
- 确认 `js/login.js` 已加载
- 验证 `localStorage` 中是否保存了会话

### 问题4：点赞按钮不响应
**排查**：
- 确认后端 `/api/comments/:id/like` 接口可访问
- 检查浏览器网络标签中的请求状态
- 查看 API 返回的错误信息

### 问题5：无法删除他人留言（管理员）
**排查**：
- 确认以管理员身份登录（role 应为 `admin`）
- 检查浏览器 localStorage 中的 role 字段
- 查看后端日志中的权限检查

---

## 文件清单

### 核心文件
| 文件 | 说明 |
|------|------|
| `server/server.js` | 后端 API 和数据库逻辑 |
| `guestbook.html` | 主页面（三栏布局） |
| `js/login.js` | 认证和会话管理 |
| `js/guestbook.js` | 留言 CRUD 和交互 |

### 配置文件
| 文件 | 说明 |
|------|------|
| `.env` | 环境变量（RDS 配置、端口等） |
| `package.json` | 依赖和脚本定义 |
| `vite.config.mts` | Vite 配置 |
| `ecosystem.config.cjs` | PM2 配置 |

### 文档
| 文件 | 说明 |
|------|------|
| `GUESTBOOK_SYSTEM.md` | 完整系统文档 |
| `GUESTBOOK_REFACTOR_SUMMARY.md` | 改造总结 |
| `QUICKSTART.md` | 本文档 |

---

## 调试技巧

### 查看实时日志（PM2）
```bash
pm2 logs nasily-web --lines 50
```

### 查看数据库中的数据
```bash
# SSH 到 ECS
ssh root@8.136.31.7

# 连接 MySQL
mysql -h<RDS_HOST> -u<USER> -p

# 查询用户表
SELECT id, username, role FROM users;

# 查询留言
SELECT id, user_id, username, name, text, likes, created_at FROM guestbook_comments;
```

### 浏览器开发者工具
按 `F12` 打开，检查：
- **Console** 标签：JS 错误
- **Network** 标签：API 请求状态
- **Application** 标签：localStorage 中的会话数据

### 本地测试时启用 CORS 调试
在浏览器控制台输入：
```javascript
// 查看当前会话
JSON.parse(localStorage.getItem('guestbook-session'))

// 手动清除会话
localStorage.removeItem('guestbook-session')

// 手动设置会话
localStorage.setItem('guestbook-session', JSON.stringify({
  userId: 1,
  username: 'testuser',
  role: 'user'
}))
```

---

## 下一步建议

### 功能扩展
- [ ] 添加头像上传
- [ ] 留言编辑功能（用户可编辑自己的留言）
- [ ] 评论的评论（回复）
- [ ] 草稿保存
- [ ] 表情支持

### 性能优化
- [ ] 分页加载（当前 100 条）
- [ ] 图片懒加载
- [ ] 缓存策略（Redis）
- [ ] CDN 配置

### 安全加固
- [ ] HTTPS
- [ ] 速率限制
- [ ] 更强的密码哈希（bcrypt）
- [ ] 2FA 认证

### 监控运维
- [ ] 错误日志收集（Sentry）
- [ ] 性能监控（APM）
- [ ] 自动备份
- [ ] 告警规则

---

## 技术栈

- **前端**：HTML5、CSS3、Vanilla JavaScript
- **后端**：Node.js、Express 4.x
- **数据库**：MySQL 8.x（Aliyun RDS）
- **进程管理**：PM2
- **构建工具**：Vite
- **版本控制**：Git + GitHub（SSH）

---

## 联系方式

如有问题或需要支持，请：
1. 查看 [GUESTBOOK_SYSTEM.md](./GUESTBOOK_SYSTEM.md) 中的常见问题
2. 检查后端日志
3. 提交 Issue 到 GitHub

---

**最后更新**：2026-03-23  
**版本**：1.0.0
