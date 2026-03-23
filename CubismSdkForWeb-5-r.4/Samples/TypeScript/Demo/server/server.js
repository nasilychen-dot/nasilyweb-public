"use strict";

const fs = require("fs");
const path = require("path");
const express = require("express");
const mysql = require("mysql2/promise");
const dotenv = require("dotenv");

const appRoot = path.resolve(__dirname, "..");
dotenv.config({ path: path.join(appRoot, ".env") });

const app = express();
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || "0.0.0.0";
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || "*";
const DB_RETRY_MS = Number(process.env.DB_RETRY_MS || 10000);
const AUTO_CREATE_DATABASE = /^(1|true|yes)$/i.test(
  String(process.env.AUTO_CREATE_DATABASE || "")
);
const allowedOrigins = ALLOWED_ORIGIN.split(",")
  .map((v) => v.trim())
  .filter(Boolean);

const dbConfig = {
  host: process.env.RDS_HOST,
  port: Number(process.env.RDS_PORT || 3306),
  user: process.env.RDS_USER,
  password: process.env.RDS_PASSWORD,
  database: process.env.RDS_DATABASE,
  charset: "utf8mb4",
  connectionLimit: 10,
};

let pool;
let dbReady = false;
let lastDbError = "";

function requireConfig() {
  const required = ["RDS_HOST", "RDS_USER", "RDS_PASSWORD", "RDS_DATABASE"];
  const missing = required.filter((k) => !process.env[k]);
  if (missing.length > 0) {
    throw new Error(`缺少数据库环境变量: ${missing.join(", ")}`);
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
        `CREATE DATABASE IF NOT EXISTS \`${process.env.RDS_DATABASE}\` DEFAULT CHARACTER SET utf8mb4;`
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

  await pool.query(`
    CREATE TABLE IF NOT EXISTS guestbook_comments (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      user_id VARCHAR(64) NOT NULL,
      name VARCHAR(100) NOT NULL,
      text TEXT NOT NULL,
      likes INT UNSIGNED NOT NULL DEFAULT 0,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      INDEX idx_created_at (created_at),
      INDEX idx_user_id (user_id),
      FULLTEXT INDEX idx_name_text (name, text)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);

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
    return res.status(503).json({
      message: "数据库暂不可用，请稍后重试",
      detail: lastDbError || "数据库正在初始化",
    });
  }
  return pool;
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
  res.header("Access-Control-Allow-Methods", "GET,POST,DELETE,OPTIONS");
  res.header("Access-Control-Allow-Headers", "Content-Type,Authorization");

  if (req.method === "OPTIONS") {
    return res.sendStatus(204);
  }
  next();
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

app.get("/api/comments", async (req, res) => {
  try {
    const db = getPoolOrReply503(res);
    if (!db) {
      return;
    }

    const keyword = String(req.query.keyword || "").trim();
    const limit = Math.min(200, Math.max(1, Number(req.query.limit || 100)));

    let rows;
    if (keyword) {
      const like = `%${keyword}%`;
      [rows] = await db.query(
        `SELECT id, user_id, name, text, likes, created_at
         FROM guestbook_comments
         WHERE name LIKE ? OR text LIKE ?
         ORDER BY created_at DESC
         LIMIT ?`,
        [like, like, limit]
      );
    } else {
      [rows] = await db.query(
        `SELECT id, user_id, name, text, likes, created_at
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

    const userId = String(req.body.userId || "").trim();
    const name = String(req.body.name || "匿名访客").trim().slice(0, 100);
    const text = String(req.body.text || "").trim();

    if (!userId) {
      return res.status(400).json({ message: "缺少 userId" });
    }
    if (!text) {
      return res.status(400).json({ message: "留言内容不能为空" });
    }
    if (text.length > 2000) {
      return res.status(400).json({ message: "留言内容过长（最多2000字）" });
    }

    const [result] = await db.query(
      `INSERT INTO guestbook_comments (user_id, name, text, likes)
       VALUES (?, ?, ?, 0)`,
      [userId, name || "匿名访客", text]
    );

    const id = String(result.insertId);
    const [rows] = await db.query(
      `SELECT id, user_id, name, text, likes, created_at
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

    const id = String(req.params.id || "").trim();
    if (!id) {
      return res.status(400).json({ message: "缺少留言ID" });
    }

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
    const userId = String(req.body.userId || req.query.userId || "").trim();

    if (!id || !userId) {
      return res.status(400).json({ message: "缺少参数" });
    }

    const [result] = await db.query(
      `DELETE FROM guestbook_comments
       WHERE id = ? AND user_id = ?`,
      [id, userId]
    );

    if (result.affectedRows === 0) {
      return res.status(403).json({ message: "仅允许删除自己的留言或留言不存在" });
    }

    res.json({ ok: true });
  } catch (error) {
    console.error(error);
    maybeScheduleReconnect(error);
    res.status(500).json({
      message: "删除失败",
      detail: error && error.message ? error.message : "未知错误",
    });
  }
});

const distPath = path.join(appRoot, "dist");
if (fs.existsSync(distPath)) {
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

async function bootstrap() {
  try {
    app.listen(PORT, HOST, () => {
      console.log(`API服务启动成功: http://${HOST}:${PORT}`);
      connectDatabaseWithRetry();
    });
  } catch (error) {
    console.error("启动失败:", error.message);
    process.exit(1);
  }
}

bootstrap();
