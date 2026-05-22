"use strict";

const path = require("path");

module.exports = {
  apps: [
    {
      name: "example-web",
      cwd: path.resolve(__dirname, ".."),
      script: "server/server.js",
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      max_restarts: 10,
      min_uptime: "10s",
      watch: false,
      time: true,
      env: {
        NODE_ENV: "production"
      },
      env_production: {
        NODE_ENV: "production"
      }
    }
  ]
};

