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

function requireConfig() {
  const required = ["RDS_HOST", "RDS_USER", "RDS_PASSWORD", "RDS_DATABASE"];
  const missing = required.filter((k) => !process.env[k]);
  if (missing.length > 0) {
    throw new Error(`缺少数据库环境变量: ${missing.join(", ")}`);
  }
}

async function initDatabase() {
  requireConfig();

  const adminPool = mysql.createPool({
    host: dbConfig.host,
    port: dbConfig.port,
    user: dbConfig.user,
    password: dbConfig.password,
    charset: "utf8mb4",
    connectionLimit: 2,
  });

  await adminPool.query(
    `CREATE DATABASE IF NOT EXISTS \`${process.env.RDS_DATABASE}\` DEFAULT CHARACTER SET utf8mb4;`
  );
  await adminPool.end();

  pool = mysql.createPool(dbConfig);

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
    await pool.query("SELECT 1");
    res.json({ ok: true, time: Date.now() });
  } catch (error) {
    res.status(500).json({ ok: false, error: "数据库不可用" });
  }
});

app.get("/api/comments", async (req, res) => {
  try {
    const keyword = String(req.query.keyword || "").trim();
    const limit = Math.min(200, Math.max(1, Number(req.query.limit || 100)));

    let rows;
    if (keyword) {
      const like = `%${keyword}%`;
      [rows] = await pool.query(
        `SELECT id, user_id, name, text, likes, created_at
         FROM guestbook_comments
         WHERE name LIKE ? OR text LIKE ?
         ORDER BY created_at DESC
         LIMIT ?`,
        [like, like, limit]
      );
    } else {
      [rows] = await pool.query(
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
    res.status(500).json({ message: "查询留言失败" });
  }
});

app.post("/api/comments", async (req, res) => {
  try {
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

    const [result] = await pool.query(
      `INSERT INTO guestbook_comments (user_id, name, text, likes)
       VALUES (?, ?, ?, 0)`,
      [userId, name || "匿名访客", text]
    );

    const id = String(result.insertId);
    const [rows] = await pool.query(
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
    res.status(500).json({ message: "发布留言失败" });
  }
});

app.post("/api/comments/:id/like", async (req, res) => {
  try {
    const id = String(req.params.id || "").trim();
    if (!id) {
      return res.status(400).json({ message: "缺少留言ID" });
    }

    await pool.query(
      `UPDATE guestbook_comments
       SET likes = likes + 1
       WHERE id = ?`,
      [id]
    );

    const [rows] = await pool.query(
      `SELECT likes FROM guestbook_comments WHERE id = ? LIMIT 1`,
      [id]
    );

    if (!rows.length) {
      return res.status(404).json({ message: "留言不存在" });
    }

    res.json({ likes: Number(rows[0].likes || 0) });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "点赞失败" });
  }
});

app.delete("/api/comments/:id", async (req, res) => {
  try {
    const id = String(req.params.id || "").trim();
    const userId = String(req.body.userId || req.query.userId || "").trim();

    if (!id || !userId) {
      return res.status(400).json({ message: "缺少参数" });
    }

    const [result] = await pool.query(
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
    res.status(500).json({ message: "删除失败" });
  }
});

const distPath = path.join(appRoot, "dist");
if (fs.existsSync(distPath)) {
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
    await initDatabase();
    app.listen(PORT, HOST, () => {
      console.log(`API服务启动成功: http://${HOST}:${PORT}`);
    });
  } catch (error) {
    console.error("启动失败:", error.message);
    process.exit(1);
  }
}

bootstrap();
