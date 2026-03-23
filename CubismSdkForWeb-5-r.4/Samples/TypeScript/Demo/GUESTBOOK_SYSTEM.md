# 访客留言板系统 - 完整功能说明

## 系统概述

完整的三栏布局留言板系统，包含用户认证、权限管理和数据库集成。

### 架构
- **左侧栏**：登录/注册模块（3个选项卡：账户登录、访客登录、注册账户）
- **中间栏**：发表留言表单 + 我的留言展示
- **右侧栏**：搜索和浏览所有留言

---

## 用户认证系统

### 账户类型

#### 1. 普通用户
- **注册要求**
  - 用户名：10字以内英文字母、数字、下划线或连字符
  - 密码：4位纯数字
- **可执行操作**
  - 发表留言（限1条，需删除后才能发表新留言）
  - 删除自己的留言
  - 给留言点赞（每条留言最多10次）
  - 查询和浏览所有留言

#### 2. 访客用户
- **登录方式**：点击"访客登录"按钮，无需输入任何信息
- **可执行操作**
  - 查询和浏览所有留言
  - 给留言点赞（每条留言最多10次）
- **禁止操作**
  - 无法发表留言
  - 无法删除任何留言

#### 3. 管理员
- **预置账号**
  - 用户名：`nasily`
  - 密码：`2580`
- **可执行操作**
  - 普通用户的所有操作
  - **额外权限**：可删除他人的留言（用于审核不当言论）

---

## 数据库表结构

### users 表
```sql
CREATE TABLE users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  username VARCHAR(10) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('user', 'admin') NOT NULL DEFAULT 'user',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  INDEX idx_username (username)
);
```

### guestbook_comments 表
```sql
CREATE TABLE guestbook_comments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NOT NULL,
  username VARCHAR(10) NOT NULL,
  name VARCHAR(100) NOT NULL,
  text TEXT NOT NULL,
  likes INT UNSIGNED NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY unique_user_comment (user_id),  -- 每个用户只能有1条留言
  INDEX idx_created_at (created_at),
  INDEX idx_user_id (user_id),
  FULLTEXT INDEX idx_name_text (name, text),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
```

### comment_likes 表（跟踪点赞记录）
```sql
CREATE TABLE comment_likes (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  comment_id BIGINT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY unique_like (comment_id, user_id),  -- 同一用户对同一留言最多点赞1次（实现思路）
  FOREIGN KEY (comment_id) REFERENCES guestbook_comments(id) ON DELETE CASCADE
);
```

**注**：当前实现在内存中跟踪点赞次数（限制10次），可选择使用 `comment_likes` 表来持久化存储。

---

## API 端点

### 认证相关

#### 注册
- **POST** `/api/auth/register`
- **请求体**
  ```json
  {
    "username": "newuser",
    "password": "1234"
  }
  ```
- **响应** (201 Created)
  ```json
  {
    "ok": true,
    "message": "注册成功",
    "userId": 1,
    "username": "newuser",
    "role": "user"
  }
  ```
- **错误码**
  - 400: 用户名或密码不符合要求
  - 409: 用户名已存在

#### 登录
- **POST** `/api/auth/login`
- **请求体**
  ```json
  {
    "username": "newuser",
    "password": "1234",
    "isGuest": false
  }
  ```
- **响应** (200 OK)
  ```json
  {
    "ok": true,
    "message": "登录成功",
    "userId": 1,
    "username": "newuser",
    "role": "user"
  }
  ```
- **访客登录** (设置 `isGuest: true` 或仅发送此字段)
  ```json
  {
    "userId": "guest_xxxxx",
    "username": "访客",
    "role": "guest"
  }
  ```

### 留言相关

#### 获取所有留言
- **GET** `/api/comments?keyword=搜索词&limit=100`
- **响应**
  ```json
  [
    {
      "id": "1",
      "userId": 1,
      "username": "nasily",
      "name": "小Nasily",
      "text": "欢迎来访！",
      "likes": 5,
      "createdAt": 1234567890000
    }
  ]
  ```

#### 发表留言
- **POST** `/api/comments`
- **要求**：用户必须已登录（非访客）
- **请求体**
  ```json
  {
    "userId": 1,
    "username": "nasily",
    "name": "小Nasily",
    "text": "今天天气真好！",
    "role": "user"
  }
  ```
- **响应** (201 Created)
  ```json
  {
    "id": "123",
    "userId": 1,
    "username": "nasily",
    "name": "小Nasily",
    "text": "今天天气真好！",
    "likes": 0,
    "createdAt": 1234567890000
  }
  ```
- **错误**
  - 401: 未授权（访客或未登录）
  - 409: 用户已有留言未删除

#### 删除留言
- **DELETE** `/api/comments/{id}`
- **请求体**
  ```json
  {
    "userId": 1,
    "userRole": "user"
  }
  ```
- **响应** (200 OK)
  ```json
  {
    "ok": true,
    "message": "删除成功"
  }
  ```
- **权限**
  - 普通用户：只能删除自己的留言
  - 管理员：可删除任何留言

#### 点赞
- **POST** `/api/comments/{id}/like`
- **请求体**
  ```json
  {
    "userId": 1
  }
  ```
- **响应** (200 OK)
  ```json
  {
    "likes": 10
  }
  ```
- **限制**
  - 每条留言每个用户最多点赞10次
  - 超过10次返回 400 错误

---

## 前端逻辑

### 文件结构
- `guestbook.html` - 主页面（三栏布局）
- `js/login.js` - 认证逻辑和会话管理
- `js/guestbook.js` - 留言CRUD和交互逻辑
- `js/common.js` - 公用工具（现有）

### 会话管理
- 会话存储在 `localStorage` 中，键为 `guestbook-session`
- 包含：`userId`、`username`、`role`

### 用户交互流程

#### 注册流程
1. 用户输入用户名和密码
2. 点击"注册新账户"按钮
3. **成功**：提示"注册成功"，**不清空**输入框，用户可看到刚才注册的账户
4. **失败**：提示错误信息，**清空**输入框

#### 登录流程
1. 用户输入用户名和密码
2. 点击对应登录按钮（管理员登录/用户登录）
3. **成功**：登录表单隐藏，显示用户状态卡片，**清空**输入框
4. **失败**：提示错误，**清空**输入框

#### 访客登录流程
1. 点击"访客登录"按钮
2. 立即创建临时访客ID
3. 显示用户状态，**清空**输入框

#### 发表留言流程
1. 只有登录用户（非访客）可看到发表表单
2. 输入可选的显示名和留言内容
3. 点击"发布留言"
4. **成功**：刷新列表，提示成功，清空表单
5. **失败**：显示错误原因（如已有未删除的留言）

#### 删除留言流程
1. 找到自己的留言或（管理员）其他留言
2. 点击"删除"按钮
3. 确认删除
4. 删除成功后立即刷新列表

#### 点赞流程
1. 任何人（包括访客）可以点赞
2. 点击留言下方的"👍"按钮
3. 实时更新点赞数
4. 超过10次时提示"点赞次数已达上限"

---

## 样式说明

### 色系
- 主要色：粉红色 (`var(--pink)` / `#ffb6e6`)
- 辅助色：紫色 (`var(--purple)` / `#d9b8ff`)、蓝色 (`var(--blue)` / `#a6e3ff`)
- 文本：深紫 (`#8a4baf`)、亮粉 (`#ff6bc9`)

### 布局特点
- 三栏响应式布局（宽屏显示三栏，小屏切换为纵向）
- 圆角卡片风格
- 渐变按钮
- 阴影和模糊效果

---

## 后端关键代码点

### 密码加密
使用 SHA256 哈希算法：
```javascript
function hashPassword(password) {
  return crypto.createHash('sha256').update(password).digest('hex');
}
```

### 验证函数
```javascript
function validateUsername(username) {
  if (!username || typeof username !== 'string') return false;
  if (username.length > 10) return false;
  return /^[a-zA-Z0-9_-]+$/.test(username);
}

function validatePassword(password) {
  if (!password || typeof password !== 'string') return false;
  return /^\d{4}$/.test(password);
}
```

### 单条留言限制
在 POST `/api/comments` 中检查：
```javascript
const [existingComments] = await db.query(
  'SELECT id FROM guestbook_comments WHERE user_id = ? LIMIT 1',
  [userId]
);

if (existingComments.length > 0) {
  return res.status(409).json({
    message: "已有留言未删除",
    detail: "您已经发表过留言，如需发表新留言请先删除之前的留言"
  });
}
```

---

## 环境变量

在 `.env` 文件中配置：
```
RDS_HOST=your-db-host
RDS_PORT=3306
RDS_USER=your-db-user
RDS_PASSWORD=your-db-password
RDS_DATABASE=neuro_site
PORT=5000
HOST=0.0.0.0
ALLOWED_ORIGIN=http://localhost:5000,http://8.136.31.7:5000
```

---

## 部署到 ECS

### 第一次部署
```bash
cd /root/nasily_web/CubismSdkForWeb-5-r.4/Samples/TypeScript/Demo
npm install
npm run build:prod
npm run start:ecs
```

### 使用 PM2 管理
```bash
npm run pm2:start        # 启动服务
npm run pm2:save         # 保存进程列表
pm2 startup systemd -u root --hp /root  # 设置开机自启
```

### 验证服务
```bash
curl http://127.0.0.1:5000/api/health
```

---

## 常见问题

### Q: 用户每次登录后需要重新登录吗？
A: 不需要，登录信息存储在 localStorage 中，会在页面刷新后保持。

### Q: 访客可以看到用户名吗？
A: 是的，每条留言都会显示发表者的昵称和 @用户名。

### Q: 管理员可以修改他人留言吗？
A: 当前版本中管理员只能删除他人留言，不能修改。

### Q: 点赞记录会被保存吗？
A: 当前仅在内存中跟踪点赞计数，页面刷新后重置。可选择使用 `comment_likes` 表持久化。

### Q: 如何禁用某个账户？
A: 当前版本中无内置禁用功能，可手动从 MySQL 中删除用户记录。

---

## 安全建议

1. **生产环境**：在 HTTPS 上运行
2. **密码**：考虑使用更强的加密算法（如 bcrypt），而非 SHA256
3. **SQL 注入**：当前使用参数化查询，已防护
4. **速率限制**：建议在反向代理或中间件中添加速率限制
5. **管理员密码**：部署后应更改预置管理员密码

---

## 测试用例

### 测试流程
1. **注册**：创建账户 username="testuser"，password="1111"
2. **登录**：用新账户登录
3. **发表**：发表留言 "This is a test comment"
4. **查询**：搜索 "test"，验证留言出现
5. **点赞**：点赞留言，验证计数增加
6. **删除**：删除自己的留言，验证列表更新
7. **权限测试**：用管理员账户登录，验证可删除他人留言
8. **访客测试**：访客登录，验证无法看到发表表单

---

最后更新：2026-03-23
系统版本：1.0.0
