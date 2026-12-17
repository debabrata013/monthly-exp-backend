require("dotenv").config();

const { createApp } = require("./app");
const { closeDatabase, initDatabase } = require("./db");

const PORT = Number(process.env.PORT) || 5000;
const HOST = process.env.HOST || "0.0.0.0";

async function start() {
  await initDatabase(process.env.DB_PATH);

  const app = createApp();
  const server = app.listen(PORT, HOST, () => {
    console.log(`monthly-exp-backend listening on http://${HOST}:${PORT}`);
  });

  const shutdown = async (signal) => {
    console.log(`Received ${signal}, shutting down…`);
    server.close(async () => {
      try {
        await closeDatabase();
        process.exit(0);
      } catch (err) {
        console.error("Error closing SQLite database:", err);
        process.exit(1);
      }
    });
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

start().catch((err) => {
  console.error("Failed to start monthly-exp-backend:", err);
  process.exit(1);
});
