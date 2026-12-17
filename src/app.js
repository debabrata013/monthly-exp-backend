const express = require("express");
const cors = require("cors");
const authRouter = require("./routes/auth");
const expensesRouter = require("./routes/expenses");

const LOCAL_DEV_ORIGIN_RE = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

function parseAllowedOrigins() {
  const raw =
    process.env.CORS_ORIGIN ||
    "http://localhost:3000,http://127.0.0.1:3000";
  return raw
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}

function isOriginAllowed(origin, allowedOrigins) {
  if (!origin) return true;
  if (allowedOrigins.includes("*") || allowedOrigins.includes(origin)) {
    return true;
  }
  // Allow local dev/preview ports unless explicitly locked down in strict mode
  if (!process.env.CORS_ORIGIN && LOCAL_DEV_ORIGIN_RE.test(origin)) {
    return true;
  }
  return false;
}

function createApp() {
  const app = express();
  const allowedOrigins = parseAllowedOrigins();

  app.use(
    cors({
      origin(origin, callback) {
        if (isOriginAllowed(origin, allowedOrigins)) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization"],
    }),
  );

  app.use(express.json({ limit: "100kb" }));

  app.get("/", (_req, res) => {
    res.json({
      status: "ok",
      service: "monthly-exp-backend",
    });
  });

  app.get("/health", (_req, res) => {
    res.json({
      status: "ok",
      service: "monthly-exp-backend",
      database: "sqlite3",
    });
  });

  app.use("/api/auth", authRouter);
  app.use("/api/expenses", expensesRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: "Route not found." });
  });

  app.use((err, _req, res, _next) => {
    if (err instanceof SyntaxError && "body" in err) {
      return res.status(400).json({ error: "Invalid JSON payload." });
    }
    console.error("Unhandled backend error:", err);
    return res.status(500).json({ error: "Internal server error." });
  });

  return app;
}

module.exports = {
  createApp,
};
