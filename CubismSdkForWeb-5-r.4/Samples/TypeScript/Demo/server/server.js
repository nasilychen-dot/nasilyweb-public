"use strict";

const fs = require("fs");
const path = require("path");
const http = require("http");
const https = require("https");
const express = require("express");
const mysql = require("mysql2/promise");
const dotenv = require("dotenv");
const redis = require("redis");
const crypto = require("crypto");
const { execFileSync } = require("child_process");

const appRoot = path.resolve(__dirname, "..");
dotenv.config({ path: path.join(appRoot, ".env") });

function resolveServerPath(value) {
  if (!value) return "";
  return path.isAbsolute(value) ? value : path.resolve(appRoot, value);
}

const app = express();
app.enable("trust proxy");

// Redis 客户端连接（缓存/会话）
const redisClient = redis.createClient({
  url: `redis://${process.env.REDIS_HOST || 'redis'}:${process.env.REDIS_PORT || 6379}`
});
redisClient.on('error', (err) => console.error('[Redis] Error:', err));
(async () => {
  await redisClient.connect();
  console.log('[Redis] Connected');
})();

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || "0.0.0.0";
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || "*";
const USE_HTTPS = /^(1|true|yes)$/i.test(String(process.env.HTTPS || process.env.USE_HTTPS || "false"));
const DEFAULT_HTTPS_KEY_PATH = path.join(appRoot, "cert", "example.com.key");
const DEFAULT_HTTPS_CERT_PATH = path.join(appRoot, "cert", "example.com.pem");
const HTTPS_KEY_PATH = resolveServerPath(
  String(process.env.HTTPS_KEY_PATH || process.env.SSL_KEY_PATH || DEFAULT_HTTPS_KEY_PATH).trim()
);
const HTTPS_CERT_PATH = resolveServerPath(
  String(process.env.HTTPS_CERT_PATH || process.env.SSL_CERT_PATH || DEFAULT_HTTPS_CERT_PATH).trim()
);
const HTTPS_CA_PATH = resolveServerPath(String(process.env.HTTPS_CA_PATH || process.env.SSL_CA_PATH || "").trim());
const HTTPS_PFX_PATH = resolveServerPath(String(process.env.HTTPS_PFX_PATH || process.env.SSL_PFX_PATH || "").trim());
const HTTPS_PASSPHRASE = String(process.env.HTTPS_PASSPHRASE || process.env.SSL_PASSPHRASE || "").trim();
const HTTP_PORT = Number(process.env.HTTP_PORT || (USE_HTTPS ? 80 : PORT));
const HTTPS_PORT = Number(process.env.HTTPS_PORT || PORT);
const DB_RETRY_MS = Number(process.env.DB_RETRY_MS || 10000);
const AUTO_CREATE_DATABASE = /^(1|true|yes)$/i.test(
  String(process.env.AUTO_CREATE_DATABASE || "")
);
const allowedOrigins = ALLOWED_ORIGIN.split(",")
  .map((v) => v.trim())
  .filter(Boolean);

const DB_HOST = process.env.RDS_HOST || process.env.DB_HOST || process.env.MYSQL_HOST;
const DB_PORT = Number(process.env.RDS_PORT || process.env.DB_PORT || process.env.MYSQL_PORT || 3306);
const DB_USER = process.env.RDS_USER || process.env.DB_USER || process.env.MYSQL_USER;
const DB_PASSWORD = process.env.RDS_PASSWORD || process.env.DB_PASSWORD || process.env.MYSQL_PASSWORD;
const DB_NAME = process.env.RDS_DATABASE || process.env.DB_NAME || process.env.MYSQL_DATABASE;

const dbConfig = {
  host: DB_HOST,
  port: DB_PORT,
  user: DB_USER,
  password: DB_PASSWORD,
  database: DB_NAME,
  charset: "utf8mb4",
  connectionLimit: 10,
};

let pool;
let dbReady = false;
let lastDbError = "";
let hasCommentUsernameColumn = true;
const SITE_LAUNCH_AT = new Date("2025-05-15T15:13:00+08:00");

function formatSiteVersion(commitCount) {
  const safeCount = Number.isFinite(commitCount) && commitCount > 0 ? Math.floor(commitCount) : 0;
  const segmentA = Math.floor(safeCount / 1000000);
  const segmentB = Math.floor((safeCount % 1000000) / 1000);
  const segmentC = safeCount % 1000;
  return `v2.4.1.${segmentA}.${segmentB}.${segmentC}`;
}

function getProjectHistoryStats() {
  try {
    const latestCommitDateRaw = execFileSync(
      "git",
      ["log", "-1", "--format=%cI"],
      { cwd: path.resolve(appRoot, ".."), encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }
    ).trim();
    const commitCountRaw = execFileSync(
      "git",
      ["rev-list", "--count", "HEAD"],
      { cwd: path.resolve(appRoot, ".."), encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }
    ).trim();

    const latestCommitDate = latestCommitDateRaw ? new Date(latestCommitDateRaw) : null;
    const commitCount = Number(commitCountRaw || 0);

    return {
      modificationCount: Number.isFinite(commitCount) ? commitCount : 0,
      siteVersion: formatSiteVersion(commitCount),
      lastUpdated: latestCommitDate && Number.isFinite(latestCommitDate.getTime())
        ? latestCommitDate.toISOString()
        : new Date().toISOString(),
    };
  } catch (_error) {
    return {
      modificationCount: 0,
      siteVersion: "v2.4.1.0.0.0",
      lastUpdated: new Date().toISOString(),
    };
  }
}

function getRuntimeStats() {
  const now = new Date();
  const launchAt = Number.isFinite(SITE_LAUNCH_AT.getTime()) ? SITE_LAUNCH_AT : new Date("2025-05-15T15:13:00+08:00");
  const elapsedSeconds = Math.max(0, Math.floor((now.getTime() - launchAt.getTime()) / 1000));
  const days = Math.floor(elapsedSeconds / 86400);
  const hours = Math.floor((elapsedSeconds % 86400) / 3600);
  const minutes = Math.floor((elapsedSeconds % 3600) / 60);
  const seconds = elapsedSeconds % 60;

  const runtimeText =
    `${days}天 ${String(hours).padStart(2, "0")}时 ${String(minutes).padStart(2, "0")}分 ${String(seconds).padStart(2, "0")}秒`;

  return {
    runDays: Math.max(1, days + 1),
    runtimeText,
    launchAt: launchAt.toISOString(),
  };
}

async function refreshCommentSchemaFlags() {
  try {
    const [rows] = await pool.query(
      `SHOW COLUMNS FROM guestbook_comments LIKE 'username'`
    );
    hasCommentUsernameColumn = rows.length > 0;
  } catch (error) {
    hasCommentUsernameColumn = false;
    console.warn('检测留言表字段失败，回退兼容模式:', error.message || error);
  }
}

function requireConfig() {
  const missing = [];
  if (!dbConfig.host) missing.push("RDS_HOST / DB_HOST / MYSQL_HOST");
  if (!dbConfig.user) missing.push("RDS_USER / DB_USER / MYSQL_USER");
  if (!dbConfig.password) missing.push("RDS_PASSWORD / DB_PASSWORD / MYSQL_PASSWORD");
  if (!dbConfig.database) missing.push("RDS_DATABASE / DB_NAME / MYSQL_DATABASE");
  if (missing.length > 0) {
    throw new Error(`缺少数据库环境变量: ${missing.join("; ")}`);
  }
}

async function initDatabase() {
  requireConfig();

  if (AUTO_CREATE_DATABASE) {
    const adminPool = mysql.createPool({
      host: dbConfig.host,
      port: dbConfig.port,
      user: dbConfig.user,
      password: dbConfig.password,
      charset: "utf8mb4",
      connectionLimit: 2,
    });

    try {
      await adminPool.query(
        `CREATE DATABASE IF NOT EXISTS \`${dbConfig.database}\` DEFAULT CHARACTER SET utf8mb4;`
      );
    } catch (error) {
      const code = error && error.code ? error.code : "UNKNOWN";
      console.warn(`自动建库失败（${code}），将继续连接现有数据库`);
    } finally {
      await adminPool.end();
    }
  }

  pool = mysql.createPool(dbConfig);
  await pool.query("SELECT 1");

  // Create users table
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT,
      username VARCHAR(10) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      role ENUM('user', 'admin') NOT NULL DEFAULT 'user',
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      INDEX idx_username (username)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  // Create guestbook_comments table
  await pool.query(`
    CREATE TABLE IF NOT EXISTS guestbook_comments (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      user_id INT UNSIGNED NOT NULL,
      username VARCHAR(10) NOT NULL,
      name VARCHAR(100) NOT NULL,
      text TEXT NOT NULL,
      likes INT UNSIGNED NOT NULL DEFAULT 0,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY unique_user_comment (user_id),
      INDEX idx_created_at (created_at),
      INDEX idx_user_id (user_id),
      FULLTEXT INDEX idx_name_text (name, text),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  // 兼容历史表结构：旧表可能没有 username 字段，导致查询/发布失败
  try {
    const [usernameColumn] = await pool.query(
      `SHOW COLUMNS FROM guestbook_comments LIKE 'username'`
    );
    if (!usernameColumn.length) {
      await pool.query(
        `ALTER TABLE guestbook_comments ADD COLUMN username VARCHAR(10) NULL AFTER user_id`
      );
    }
  } catch (error) {
    // 重复列或其他可恢复错误不应中断启动
    const code = error && error.code ? error.code : '';
    if (code !== 'ER_DUP_FIELDNAME') {
      console.warn('检查/补齐 username 字段失败:', error.message || error);
    }
  }

  try {
    await pool.query(
      `UPDATE guestbook_comments
       SET username = LEFT(COALESCE(name, '匿名访客'), 10)
       WHERE username IS NULL OR username = ''`
    );
  } catch (error) {
    console.warn('回填 username 数据失败:', error.message || error);
  }

  try {
    await pool.query(
      `ALTER TABLE guestbook_comments MODIFY COLUMN username VARCHAR(10) NOT NULL`
    );
  } catch (error) {
    // 某些历史数据或版本下可能无法立即变更为 NOT NULL，保留兼容继续运行
    console.warn('设置 username 为 NOT NULL 失败（可忽略）:', error.message || error);
  }

  await refreshCommentSchemaFlags();

  // Create comment_likes table
  await pool.query(`
    CREATE TABLE IF NOT EXISTS comment_likes (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      comment_id BIGINT UNSIGNED NOT NULL,
      user_id INT UNSIGNED NOT NULL,
      like_count INT UNSIGNED NOT NULL DEFAULT 0,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY unique_like_user_comment (comment_id, user_id),
      INDEX idx_comment_id (comment_id),
      INDEX idx_user_id (user_id),
      FOREIGN KEY (comment_id) REFERENCES guestbook_comments(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  // 站点页脚动态信息（运行天数、访问量、版本、更新时间）
  await pool.query(`
    CREATE TABLE IF NOT EXISTS site_footer_stats (
      id TINYINT UNSIGNED NOT NULL,
      launch_date DATE NOT NULL,
      total_visits BIGINT UNSIGNED NOT NULL DEFAULT 0,
      site_version VARCHAR(32) NOT NULL,
      last_updated DATE NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  await pool.query(
    `INSERT INTO site_footer_stats (id, launch_date, total_visits, site_version, last_updated)
     VALUES (1, '2024-01-01', 279, 'v2.4.1', '2024-01-01')
     ON DUPLICATE KEY UPDATE id = id`
  );

  // 访客点赞记录表（支持访客每条留言最多点赞10次）
  await pool.query(`
    CREATE TABLE IF NOT EXISTS guest_comment_likes (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      comment_id BIGINT UNSIGNED NOT NULL,
      guest_token VARCHAR(64) NOT NULL,
      like_count INT UNSIGNED NOT NULL DEFAULT 0,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY unique_guest_like_comment (comment_id, guest_token),
      INDEX idx_comment_id (comment_id),
      INDEX idx_guest_token (guest_token),
      FOREIGN KEY (comment_id) REFERENCES guestbook_comments(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

  // Insert default admin user if not exists
  const adminUsername = process.env.ADMIN_USERNAME || '[admin-username]';
  const adminPassword = process.env.ADMIN_PASSWORD || '[password-placeholder]';
  const [existingAdmin] = await pool.query('SELECT id FROM users WHERE username = ?', [adminUsername]);
  if (existingAdmin.length === 0) {
    const adminHash = hashPassword(adminPassword);
    await pool.query(
      'INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)',
      [adminUsername, adminHash, 'admin']
    );
    console.log('默认管理员账户已创建（请使用你的管理员用户名和密码）');
  }

  dbReady = true;
  lastDbError = "";
}

function maybeScheduleReconnect(error) {
  const code = error && error.code ? error.code : "";
  const reconnectCodes = new Set([
    "PROTOCOL_CONNECTION_LOST",
    "ECONNRESET",
    "ECONNREFUSED",
    "ETIMEDOUT",
    "ER_ACCESS_DENIED_ERROR",
    "ER_BAD_DB_ERROR",
  ]);

  if (reconnectCodes.has(code)) {
    dbReady = false;
    lastDbError = error && error.message ? error.message : String(code || "数据库连接异常");
    connectDatabaseWithRetry();
  }
}

function getPoolOrReply503(res) {
  if (!pool || !dbReady) {
    res.status(503).json({
      message: "数据库暂不可用，请稍后重试",
      detail: lastDbError || "数据库正在初始化",
    });
    return null;
  }
  return pool;
}

function hashPassword(password) {
  return crypto.createHash('sha256').update(password).digest('hex');
}

function validateUsername(username) {
  if (!username || typeof username !== 'string') return false;
  if (username.length > 10) return false;
  return /^[a-zA-Z0-9]+$/.test(username);
}

function validatePassword(password) {
  if (!password || typeof password !== 'string') return false;
  return /^\d{4}$/.test(password);
}

async function connectDatabaseWithRetry() {
  try {
    await initDatabase();
    console.log("数据库连接成功");
  } catch (error) {
    dbReady = false;
    lastDbError = error && error.message ? error.message : "未知错误";
    console.error(`数据库连接失败，将在 ${DB_RETRY_MS}ms 后重试:`, lastDbError);
    setTimeout(connectDatabaseWithRetry, DB_RETRY_MS);
  }
}

app.use(express.json({ limit: "1mb" }));
app.use((req, res, next) => {
  const requestOrigin = req.headers.origin;
  const allowAnyOrigin = allowedOrigins.includes("*");

  if (allowAnyOrigin) {
    res.header("Access-Control-Allow-Origin", "*");
  } else if (requestOrigin && allowedOrigins.includes(requestOrigin)) {
    res.header("Access-Control-Allow-Origin", requestOrigin);
    res.header("Vary", "Origin");
  }
  res.header("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS");
  res.header("Access-Control-Allow-Headers", "Content-Type,Authorization,X-User-Id,X-User-Role");
  res.header("Access-Control-Allow-Credentials", "true");

  if (req.method === "OPTIONS") {
    return res.sendStatus(204);
  }
  next();
});

// ==================== Auth APIs ====================
app.post("/api/auth/register", async (req, res) => {
  try {
    const db = getPoolOrReply503(res);
    if (!db) return;

    const username = String(req.body.username || "").trim();
    const password = String(req.body.password || "").trim();

    if (!validateUsername(username)) {
      return res.status(400).json({ 
        message: "用户名不符合要求",
        detail: "用户名需为10字以内英文字母或阿拉伯数字"
      });
    }

    if (!validatePassword(password)) {
      return res.status(400).json({ 
        message: "密码不符合要求",
        detail: "密码需为4位数字"
      });
    }

    const passwordHash = hashPassword(password);
    
    try {
      const [result] = await db.query(
        'INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)',
        [username, passwordHash, 'user']
      );

      return res.status(201).json({
        ok: true,
        message: "注册成功",
        userId: result.insertId,
        username: username,
        role: 'user'
      });
    } catch (dbError) {
      if (dbError.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({
          message: "用户名已存在",
          detail: "该用户名已被注册，请选择其他用户名"
        });
      }
      throw dbError;
    }
  } catch (error) {
    console.error(error);
    maybeScheduleReconnect(error);
    res.status(500).json({
      message: "注册失败",
      detail: error && error.message ? error.message : "未知错误"
    });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const db = getPoolOrReply503(res);
    if (!db) return;

    const username = String(req.body.username || "").trim();
    const password = String(req.body.password || "").trim();
    const isGuest = req.body.isGuest === true;
    const loginType = String(req.body.loginType || "").trim().toLowerCase();

    // 访客登录
    if (isGuest) {
      const guestId = 'guest_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
      return res.json({
        ok: true,
        message: "访客登录成功",
        userId: guestId,
        username: "访客",
        role: 'guest'
      });
    }

    // 用户登录
    if (!username || !password) {
      return res.status(400).json({
        message: "缺少用户名或密码"
      });
    }

    const [users] = await db.query(
      'SELECT id, username, password_hash, role FROM users WHERE username = ? LIMIT 1',
      [username]
    );

    if (users.length === 0) {
      return res.status(401).json({
        message: "用户名或密码错误"
      });
    }

    const user = users[0];
    const passwordHash = hashPassword(password);

    if (user.password_hash !== passwordHash) {
      return res.status(401).json({
        message: "用户名或密码错误"
      });
    }

    if (loginType === "admin" && user.role !== "admin") {
      return res.status(403).json({
        message: "该账号不是管理员",
        detail: "请使用用户登录按钮"
      });
    }

    if (loginType === "user" && user.role !== "user") {
      return res.status(403).json({
        message: "管理员账号请使用管理员登录",
        detail: "请点击管理员登录按钮"
      });
    }

    return res.json({
      ok: true,
      message: "登录成功",
      userId: user.id,
      username: user.username,
      role: user.role
    });
  } catch (error) {
    console.error(error);
    maybeScheduleReconnect(error);
    res.status(500).json({
      message: "登录失败",
      detail: error && error.message ? error.message : "未知错误"
    });
  }
});

app.get("/api/health", async (_req, res) => {
  try {
    if (!pool || !dbReady) {
      return res.status(503).json({
        ok: false,
        dbReady: false,
        error: lastDbError || "数据库正在初始化",
        time: Date.now(),
      });
    }

    await pool.query("SELECT 1");
    res.json({ ok: true, dbReady: true, time: Date.now() });
  } catch (error) {
    dbReady = false;
    lastDbError = error && error.message ? error.message : "数据库不可用";
    connectDatabaseWithRetry();
    res.status(503).json({ ok: false, dbReady: false, error: lastDbError });
  }
});

app.get("/api/site/footer", async (_req, res) => {
  try {
    const db = getPoolOrReply503(res);
    if (!db) return;

    const [rows] = await db.query(
      `SELECT total_visits
       FROM site_footer_stats
       WHERE id = 1
       LIMIT 1`
    );

    if (!rows.length) {
      return res.status(404).json({ message: "站点页脚配置不存在" });
    }

    const row = rows[0];
    const runtimeStats = getRuntimeStats();
    const projectStats = getProjectHistoryStats();

    return res.json({
      runDays: runtimeStats.runDays,
      runtimeText: runtimeStats.runtimeText,
      launchAt: runtimeStats.launchAt,
      modificationCount: projectStats.modificationCount,
      totalVisits: Number(row.total_visits || 0),
      siteVersion: String(projectStats.siteVersion || "v2.4.1.0.0.0"),
      lastUpdated: String(projectStats.lastUpdated || new Date().toISOString()),
    });
  } catch (error) {
    console.error(error);
    maybeScheduleReconnect(error);
    return res.status(500).json({
      message: "获取页脚信息失败",
      detail: error && error.message ? error.message : "未知错误",
    });
  }
});

app.post("/api/site/visit", async (_req, res) => {
  try {
    const db = getPoolOrReply503(res);
    if (!db) return;

    await db.query(
      `UPDATE site_footer_stats
       SET total_visits = total_visits + 1
       WHERE id = 1`
    );

    const [rows] = await db.query(
      `SELECT total_visits
       FROM site_footer_stats
       WHERE id = 1
       LIMIT 1`
    );

    if (!rows.length) {
      return res.status(404).json({ message: "站点页脚配置不存在" });
    }

    const row = rows[0];
    const runtimeStats = getRuntimeStats();
    const projectStats = getProjectHistoryStats();

    return res.json({
      runDays: runtimeStats.runDays,
      runtimeText: runtimeStats.runtimeText,
      launchAt: runtimeStats.launchAt,
      modificationCount: projectStats.modificationCount,
      totalVisits: Number(row.total_visits || 0),
      siteVersion: String(projectStats.siteVersion || "v2.4.1.0.0.0"),
      lastUpdated: String(projectStats.lastUpdated || new Date().toISOString()),
    });
  } catch (error) {
    console.error(error);
    maybeScheduleReconnect(error);
    return res.status(500).json({
      message: "记录访问失败",
      detail: error && error.message ? error.message : "未知错误",
    });
  }
});

app.put("/api/site/footer", async (req, res) => {
  try {
    const db = getPoolOrReply503(res);
    if (!db) return;

    const rawUserId = req.body?.userId ?? req.query?.userId ?? req.headers["x-user-id"];
    const userRole = String((req.body?.userRole ?? req.query?.userRole ?? req.headers["x-user-role"]) || "")
      .trim()
      .toLowerCase();
    const userId = Number(rawUserId);

    if (!Number.isFinite(userId) || userId <= 0 || userRole !== "admin") {
      return res.status(403).json({ message: "仅管理员可修改页脚配置" });
    }

    const [admins] = await db.query(
      'SELECT id FROM users WHERE id = ? AND role = ? LIMIT 1',
      [userId, 'admin']
    );
    if (admins.length === 0) {
      return res.status(403).json({ message: "管理员身份无效" });
    }

    const nextVersion = String(req.body?.siteVersion || '').trim();
    const nextLastUpdated = String(req.body?.lastUpdated || '').trim();
    const nextLaunchDate = String(req.body?.launchDate || '').trim();

    const updates = [];
    const params = [];

    if (nextVersion) {
      updates.push('site_version = ?');
      params.push(nextVersion.slice(0, 32));
    }
    if (nextLastUpdated) {
      updates.push('last_updated = ?');
      params.push(nextLastUpdated);
    }
    if (nextLaunchDate) {
      updates.push('launch_date = ?');
      params.push(nextLaunchDate);
    }

    if (!updates.length) {
      return res.status(400).json({ message: '没有可更新的字段' });
    }

    params.push(1);
    await db.query(
      `UPDATE site_footer_stats
       SET ${updates.join(', ')}
       WHERE id = ?`,
      params
    );

    const [rows] = await db.query(
      `SELECT launch_date, total_visits, site_version, last_updated
       FROM site_footer_stats
       WHERE id = 1
       LIMIT 1`
    );

    const row = rows[0];
    const launchDate = new Date(row.launch_date);
    const now = new Date();
    const runDays = Math.max(1, Math.floor((now.getTime() - launchDate.getTime()) / 86400000) + 1);

    return res.json({
      ok: true,
      runDays,
      totalVisits: Number(row.total_visits || 0),
      siteVersion: String(row.site_version || 'v2.4.1'),
      lastUpdated: String(row.last_updated || '2024-01-01'),
    });
  } catch (error) {
    console.error(error);
    maybeScheduleReconnect(error);
    return res.status(500).json({
      message: "更新页脚配置失败",
      detail: error && error.message ? error.message : "未知错误",
    });
  }
});

app.get("/api/comments", async (req, res) => {
  try {
    const db = getPoolOrReply503(res);
    if (!db) {
      return;
    }

    const keyword = String(req.query.keyword || "").trim();
    const limit = Math.min(200, Math.max(1, Number(req.query.limit || 100)));

    // 仅允许已登录（至少访客）用户使用关键字查找；未登录只可浏览列表
    if (keyword) {
      const rawUserId = req.query.userId || req.headers["x-user-id"];
      const userRole = String(req.query.userRole || req.headers["x-user-role"] || "")
        .trim()
        .toLowerCase();

      if (!rawUserId || !userRole) {
        return res.status(401).json({
          message: "请先登录后再使用查找功能",
          detail: "未登录用户仅可查看留言列表"
        });
      }

      if (userRole === "guest") {
        if (!String(rawUserId).startsWith("guest_")) {
          return res.status(401).json({
            message: "访客身份无效",
            detail: "请重新进行访客登录"
          });
        }
      } else {
        const userId = Number(rawUserId);
        if (!Number.isFinite(userId) || userId <= 0) {
          return res.status(401).json({
            message: "用户身份无效",
            detail: "请重新登录"
          });
        }

        const [authUsers] = await db.query(
          `SELECT id, role FROM users WHERE id = ? LIMIT 1`,
          [userId]
        );
        if (authUsers.length === 0 || String(authUsers[0].role) !== userRole) {
          return res.status(401).json({
            message: "用户不存在或未登录",
            detail: "请重新登录后再查找"
          });
        }
      }
    }

    let rows;
    const selectColumns = hasCommentUsernameColumn
      ? `id, user_id, username, name, text, likes, created_at`
      : `id, user_id, name, text, likes, created_at`;
    if (keyword) {
      const like = `%${keyword}%`;
      [rows] = await db.query(
        `SELECT ${selectColumns}
         FROM guestbook_comments
         WHERE name LIKE ? OR text LIKE ?
         ORDER BY created_at DESC
         LIMIT ?`,
        [like, like, limit]
      );
    } else {
      [rows] = await db.query(
        `SELECT ${selectColumns}
         FROM guestbook_comments
         ORDER BY created_at DESC
         LIMIT ?`,
        [limit]
      );
    }

    res.json(
      rows.map((r) => ({
        id: String(r.id),
        userId: r.user_id,
        username: (hasCommentUsernameColumn ? r.username : undefined) || r.name || '匿名访客',
        name: r.name,
        text: r.text,
        likes: Number(r.likes || 0),
        createdAt: new Date(r.created_at).getTime(),
      }))
    );
  } catch (error) {
    console.error(error);
    maybeScheduleReconnect(error);
    res.status(500).json({
      message: "查询留言失败",
      detail: error && error.message ? error.message : "未知错误",
    });
  }
});

app.post("/api/comments", async (req, res) => {
  try {
    const db = getPoolOrReply503(res);
    if (!db) {
      return;
    }

    const userId = Number(req.body.userId);
    const usernameInput = String(req.body.username || "").trim();
    const role = String(req.body.role || "").trim();
    const name = String(req.body.name || usernameInput).trim().slice(0, 100);
    const text = String(req.body.text || "").trim();

    // 验证用户身份：只有登录用户（非访客）才能发表留言
    if (!userId || isNaN(userId) || role === 'guest') {
      return res.status(401).json({ 
        message: "未授权的操作",
        detail: "只有登录用户才能发表留言"
      });
    }

    if (!text) {
      return res.status(400).json({ message: "留言内容不能为空" });
    }

    if (text.length > 2000) {
      return res.status(400).json({ message: "留言内容过长（最多2000字）" });
    }

    // 服务端二次校验用户身份，避免伪造 userId/username
    const [userRows] = await db.query(
      'SELECT id, username, role FROM users WHERE id = ? LIMIT 1',
      [userId]
    );
    if (userRows.length === 0) {
      return res.status(401).json({
        message: "用户不存在或未登录",
        detail: "请重新登录后再发布留言"
      });
    }
    const user = userRows[0];
    if (user.role === 'guest') {
      return res.status(401).json({
        message: "未授权的操作",
        detail: "访客不能发布留言"
      });
    }

    // 检查用户是否已有留言（每个用户只能保有1条留言）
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

    let result;
    if (hasCommentUsernameColumn) {
      const [insertResult] = await db.query(
        `INSERT INTO guestbook_comments (user_id, username, name, text, likes)
         VALUES (?, ?, ?, ?, 0)`,
        [userId, user.username, name || user.username, text]
      );
      result = insertResult;
    } else {
      const [insertResult] = await db.query(
        `INSERT INTO guestbook_comments (user_id, name, text, likes)
         VALUES (?, ?, ?, 0)`,
        [userId, name || user.username, text]
      );
      result = insertResult;
    }

    const id = String(result.insertId);
    const selectCreatedColumns = hasCommentUsernameColumn
      ? `id, user_id, username, name, text, likes, created_at`
      : `id, user_id, name, text, likes, created_at`;
    const [rows] = await db.query(
      `SELECT ${selectCreatedColumns}
       FROM guestbook_comments
       WHERE id = ?
       LIMIT 1`,
      [id]
    );

    if (!rows.length) {
      return res.status(500).json({ message: "留言创建失败" });
    }

    const row = rows[0];
    res.status(201).json({
      id: String(row.id),
      userId: row.user_id,
      username: (hasCommentUsernameColumn ? row.username : undefined) || row.name || user.username,
      name: row.name,
      text: row.text,
      likes: Number(row.likes || 0),
      createdAt: new Date(row.created_at).getTime(),
    });
  } catch (error) {
    console.error(error);
    maybeScheduleReconnect(error);
    res.status(500).json({
      message: "发布留言失败",
      detail: error && error.message ? error.message : "未知错误",
    });
  }
});

app.post("/api/comments/:id/like", async (req, res) => {
  try {
    const db = getPoolOrReply503(res);
    if (!db) {
      return;
    }

    const id = Number(req.params.id);
    const rawUserId = req.body?.userId ?? req.query?.userId ?? req.headers["x-user-id"];
    const userRole = String((req.body?.userRole ?? req.query?.userRole ?? req.headers["x-user-role"]) || "")
      .trim()
      .toLowerCase();

    if (!id || Number.isNaN(id)) {
      return res.status(400).json({ message: "缺少留言ID" });
    }
    if (!rawUserId || !userRole) {
      return res.status(401).json({
        message: "请先登录后再点赞",
        detail: "未登录用户不能点赞"
      });
    }

    // 先检查留言是否存在
    const [commentRows] = await db.query(
      `SELECT id FROM guestbook_comments WHERE id = ? LIMIT 1`,
      [id]
    );
    if (commentRows.length === 0) {
      return res.status(404).json({ message: "留言不存在" });
    }

    if (userRole === "guest") {
      const guestToken = String(rawUserId).trim();
      if (!guestToken.startsWith("guest_")) {
        return res.status(401).json({
          message: "访客身份无效",
          detail: "请重新进行访客登录"
        });
      }

      const [guestLikeRecords] = await db.query(
        `SELECT like_count FROM guest_comment_likes WHERE comment_id = ? AND guest_token = ? LIMIT 1`,
        [id, guestToken]
      );
      const currentLikeCount = guestLikeRecords.length
        ? Number(guestLikeRecords[0].like_count || 0)
        : 0;

      if (currentLikeCount >= 10) {
        return res.status(400).json({
          message: "点赞次数已达上限",
          detail: "每条留言最多点赞10次"
        });
      }

      if (guestLikeRecords.length === 0) {
        await db.query(
          `INSERT INTO guest_comment_likes (comment_id, guest_token, like_count) VALUES (?, ?, 1)`,
          [id, guestToken]
        );
      } else {
        await db.query(
          `UPDATE guest_comment_likes SET like_count = like_count + 1 WHERE comment_id = ? AND guest_token = ?`,
          [id, guestToken]
        );
      }
    } else {
      const userId = Number(rawUserId);
      if (!Number.isFinite(userId) || userId <= 0) {
        return res.status(400).json({ message: "缺少有效用户ID" });
      }

      const [userRows] = await db.query(
        `SELECT id, role FROM users WHERE id = ? LIMIT 1`,
        [userId]
      );
      if (userRows.length === 0 || String(userRows[0].role) !== userRole) {
        return res.status(401).json({
          message: "用户不存在或未登录",
          detail: "请先登录后再点赞"
        });
      }

      const [likeRecords] = await db.query(
        `SELECT like_count FROM comment_likes WHERE comment_id = ? AND user_id = ? LIMIT 1`,
        [id, userId]
      );

      const currentLikeCount = likeRecords.length ? Number(likeRecords[0].like_count || 0) : 0;
      if (currentLikeCount >= 10) {
        return res.status(400).json({
          message: "点赞次数已达上限",
          detail: "每条留言最多点赞10次"
        });
      }

      if (likeRecords.length === 0) {
        await db.query(
          `INSERT INTO comment_likes (comment_id, user_id, like_count) VALUES (?, ?, 1)`,
          [id, userId]
        );
      } else {
        await db.query(
          `UPDATE comment_likes SET like_count = like_count + 1 WHERE comment_id = ? AND user_id = ?`,
          [id, userId]
        );
      }
    }

    // 更新点赞数
    await db.query(
      `UPDATE guestbook_comments
       SET likes = likes + 1
       WHERE id = ?`,
      [id]
    );

    const [rows] = await db.query(
      `SELECT likes FROM guestbook_comments WHERE id = ? LIMIT 1`,
      [id]
    );

    if (!rows.length) {
      return res.status(404).json({ message: "留言不存在" });
    }

    res.json({ likes: Number(rows[0].likes || 0) });
  } catch (error) {
    console.error(error);
    maybeScheduleReconnect(error);
    res.status(500).json({
      message: "点赞失败",
      detail: error && error.message ? error.message : "未知错误",
    });
  }
});

app.delete("/api/comments/:id", async (req, res) => {
  try {
    const db = getPoolOrReply503(res);
    if (!db) {
      return;
    }

    const id = String(req.params.id || "").trim();
    const rawUserId =
      req.body?.userId ?? req.query?.userId ?? req.headers["x-user-id"];
    const rawUserRole =
      req.body?.userRole ?? req.query?.userRole ?? req.headers["x-user-role"];
    const userId = Number(rawUserId);
    const userRole = String(rawUserRole || "").trim().toLowerCase();

    if (!id || !Number.isFinite(userId) || userId <= 0) {
      return res.status(400).json({ message: "缺少参数" });
    }

    const [operatorRows] = await db.query(
      'SELECT id, role FROM users WHERE id = ? LIMIT 1',
      [userId]
    );
    if (operatorRows.length === 0 || String(operatorRows[0].role) !== userRole) {
      return res.status(401).json({
        message: "用户不存在或未登录",
        detail: "请重新登录后重试"
      });
    }

    // 获取留言信息，检查所有权
    const [comments] = await db.query(
      'SELECT user_id FROM guestbook_comments WHERE id = ? LIMIT 1',
      [id]
    );

    if (comments.length === 0) {
      return res.status(404).json({ message: "留言不存在" });
    }

    const commentOwnerId = Number(comments[0].user_id);

    // 权限检查：只能删除自己的留言，或者管理员可以删除任何留言
    if (!Number.isFinite(commentOwnerId)) {
      return res.status(500).json({ message: "留言数据异常" });
    }

    if (userId !== commentOwnerId && userRole !== 'admin') {
      return res.status(403).json({
        message: "无权限删除此留言",
        detail: "只能删除自己的留言"
      });
    }

    const [result] = await db.query(
      'DELETE FROM guestbook_comments WHERE id = ?',
      [id]
    );

    if (result.affectedRows === 0) {
      return res.status(500).json({ message: "删除失败" });
    }

    res.json({ ok: true, message: "删除成功" });
  } catch (error) {
    console.error(error);
    maybeScheduleReconnect(error);
    res.status(500).json({
      message: "删除失败",
      detail: error && error.message ? error.message : "未知错误",
    });
  }
});

app.get("/api/admin/users", async (req, res) => {
  try {
    const db = getPoolOrReply503(res);
    if (!db) return;

    const rawUserId = req.query?.userId ?? req.headers["x-user-id"];
    const userRole = String((req.query?.userRole ?? req.headers["x-user-role"]) || "")
      .trim()
      .toLowerCase();
    const userId = Number(rawUserId);

    if (!Number.isFinite(userId) || userId <= 0 || userRole !== "admin") {
      return res.status(403).json({ message: "仅管理员可访问" });
    }

    const [admins] = await db.query(
      'SELECT id FROM users WHERE id = ? AND role = ? LIMIT 1',
      [userId, 'admin']
    );
    if (admins.length === 0) {
      return res.status(403).json({ message: "管理员身份无效" });
    }

    const [rows] = await db.query(
      `SELECT u.id,
              u.username,
              u.created_at,
              COUNT(gc.id) AS comment_count,
              MAX(gc.created_at) AS latest_comment_at
       FROM users u
       LEFT JOIN guestbook_comments gc ON gc.user_id = u.id
       WHERE u.role = 'user'
       GROUP BY u.id, u.username, u.created_at
       ORDER BY u.id ASC`
    );

    return res.json(
      rows.map((r) => ({
        id: Number(r.id),
        username: String(r.username),
        createdAt: new Date(r.created_at).getTime(),
        commentCount: Number(r.comment_count || 0),
        hasComment: Number(r.comment_count || 0) > 0,
        latestCommentAt: r.latest_comment_at ? new Date(r.latest_comment_at).getTime() : null,
      }))
    );
  } catch (error) {
    console.error(error);
    maybeScheduleReconnect(error);
    res.status(500).json({
      message: "获取用户列表失败",
      detail: error && error.message ? error.message : "未知错误",
    });
  }
});

app.delete("/api/admin/users/:targetUserId", async (req, res) => {
  try {
    const db = getPoolOrReply503(res);
    if (!db) return;

    const rawUserId = req.body?.userId ?? req.query?.userId ?? req.headers["x-user-id"];
    const userRole = String((req.body?.userRole ?? req.query?.userRole ?? req.headers["x-user-role"]) || "")
      .trim()
      .toLowerCase();
    const userId = Number(rawUserId);
    const targetUserId = Number(req.params.targetUserId);

    if (!Number.isFinite(userId) || userId <= 0 || userRole !== "admin") {
      return res.status(403).json({ message: "仅管理员可执行此操作" });
    }
    if (!Number.isFinite(targetUserId) || targetUserId <= 0) {
      return res.status(400).json({ message: "目标用户ID无效" });
    }

    const [admins] = await db.query(
      'SELECT id FROM users WHERE id = ? AND role = ? LIMIT 1',
      [userId, 'admin']
    );
    if (admins.length === 0) {
      return res.status(403).json({ message: "管理员身份无效" });
    }

    const [targets] = await db.query(
      'SELECT id, username, role FROM users WHERE id = ? LIMIT 1',
      [targetUserId]
    );
    if (targets.length === 0) {
      return res.status(404).json({ message: "用户不存在" });
    }

    const target = targets[0];
    if (String(target.role) !== 'user') {
      return res.status(400).json({
        message: "仅可删除普通注册用户",
        detail: "管理员账户不允许删除"
      });
    }

    await db.query('DELETE FROM users WHERE id = ?', [targetUserId]);

    return res.json({
      ok: true,
      message: "用户已删除",
      deletedUser: {
        id: Number(target.id),
        username: String(target.username),
      },
    });
  } catch (error) {
    console.error(error);
    maybeScheduleReconnect(error);
    res.status(500).json({
      message: "删除用户失败",
      detail: error && error.message ? error.message : "未知错误",
    });
  }
});

const distPath = path.join(appRoot, "dist");
if (fs.existsSync(distPath)) {
  app.get("/", (req, res) => {
    res.sendFile(path.join(distPath, "loginin.html"));
  });

  // 兼容旧页面中的 /public/* 资源路径（例如 /public/Resources/...）
  // 映射到 dist 根目录下的同名文件，避免 Live2D 资源 404。
  app.use("/public", express.static(distPath));
  app.use(express.static(distPath));
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api/")) {
      return next();
    }
    res.sendFile(path.join(distPath, "index.html"));
  });
}

// 示例缓存接口：演示 Redis 使用
app.get('/api/cache-demo', async (req, res) => {
    try {
        const cached = await redisClient.get('cache-demo-hello');
        if (cached) {
            return res.json({ message: cached, source: 'redis' });
        }
        const value = 'Hello from Database (simulated)';
        await redisClient.set('cache-demo-hello', value, { EX: 60 });
        res.json({ message: value, source: 'database' });
    } catch (err) {
        console.error('Redis demo error:', err);
        res.status(500).json({ error: 'Cache demo failed' });
    }
});

// ========== OSS 直传签名接口 ==========
const OSS = require('ali-oss');

const OSS_BUCKET = process.env.OSS_BUCKET;
const OSS_REGION = process.env.OSS_REGION;
const OSS_ACCESS_KEY_ID = process.env.OSS_ACCESS_KEY_ID;
const OSS_ACCESS_KEY_SECRET = process.env.OSS_ACCESS_KEY_SECRET;

// 检查必要环境变量
if (!OSS_BUCKET || !OSS_ACCESS_KEY_ID || !OSS_ACCESS_KEY_SECRET) {
    console.warn('[WARN] OSS 环境变量未配置，/api/oss/signature 将不可用');
} else {
    const ossClient = new OSS({
        region: OSS_REGION,
        accessKeyId: OSS_ACCESS_KEY_ID,
        accessKeySecret: OSS_ACCESS_KEY_SECRET,
        bucket: OSS_BUCKET
    });

    app.get('/api/oss/signature', (req, res) => {
        const policy = {
            expiration: new Date(Date.now() + 60 * 1000).toISOString(),
            conditions: [
                ['content-length-range', 0, 1048576000] // 最大 1GB
            ]
        };
        const formData = ossClient.calculatePostSignature(policy);
        res.json({
            ...formData,
            host: `https://${OSS_BUCKET}.${OSS_REGION}.aliyuncs.com`,
            region: OSS_REGION,
            bucket: OSS_BUCKET
        });
    });
}

function loadHttpsOptions() {
  const options = {};

  if (HTTPS_PFX_PATH) {
    if (!fs.existsSync(HTTPS_PFX_PATH)) {
      throw new Error(`HTTPS PFX 文件不存在：${HTTPS_PFX_PATH}`);
    }
    options.pfx = fs.readFileSync(HTTPS_PFX_PATH);
  } else {
    if (!HTTPS_KEY_PATH || !HTTPS_CERT_PATH) {
      throw new Error(
        "HTTPS 已启用，但未配置 HTTPS_KEY_PATH 与 HTTPS_CERT_PATH。"
      );
    }
    if (!fs.existsSync(HTTPS_KEY_PATH) || !fs.existsSync(HTTPS_CERT_PATH)) {
      throw new Error(`HTTPS 证书文件不存在：${HTTPS_KEY_PATH} 或 ${HTTPS_CERT_PATH}`);
    }
    options.key = fs.readFileSync(HTTPS_KEY_PATH);
    options.cert = fs.readFileSync(HTTPS_CERT_PATH);
  }

  if (HTTPS_CA_PATH) {
    if (!fs.existsSync(HTTPS_CA_PATH)) {
      throw new Error(`HTTPS CA 链文件不存在：${HTTPS_CA_PATH}`);
    }
    options.ca = fs.readFileSync(HTTPS_CA_PATH);
  }

  if (HTTPS_PASSPHRASE) {
    options.passphrase = HTTPS_PASSPHRASE;
  }

  return options;
}

function createHttpRedirectServer() {
  if (HTTP_PORT === HTTPS_PORT || !USE_HTTPS) {
    return null;
  }

  return http.createServer((req, res) => {
    const hostHeader = req.headers.host || "www.example.com";
    const host = hostHeader.replace(/:\d+$/, "");
    const url = `https://${host}${req.url}`;
    res.writeHead(301, {
      Location: url,
    });
    res.end();
  });
}

async function bootstrap() {
  try {
    if (USE_HTTPS) {
      const httpsOptions = loadHttpsOptions();
      const httpsServer = https.createServer(httpsOptions, app);
      httpsServer.listen(HTTPS_PORT, HOST, () => {
        console.log(`API服务启动成功: https://${HOST}:${HTTPS_PORT}`);
        connectDatabaseWithRetry();
      });

      const redirectServer = createHttpRedirectServer();
      if (redirectServer) {
        redirectServer.on("error", (error) => {
          if (error && error.code === "EADDRINUSE") {
            console.warn(
              `HTTP 重定向服务未启动：端口 ${HTTP_PORT} 已被占用。HTTPS 服务仍然可用。`
            );
          } else {
            console.error("HTTP 重定向服务启动失败：", error);
          }
        });

        redirectServer.listen(HTTP_PORT, HOST, () => {
          console.log(`HTTP 重定向服务已启用: http://${HOST}:${HTTP_PORT} -> https://${HOST}:${HTTPS_PORT}`);
        });
      }
    } else {
      app.listen(PORT, HOST, () => {
        console.log(`API服务启动成功: http://${HOST}:${PORT}`);
        connectDatabaseWithRetry();
      });
    }
  } catch (error) {
    console.error("启动失败:", error.message);
    process.exit(1);
  }
}

bootstrap();
