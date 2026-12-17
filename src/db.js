const fs = require("node:fs");
const path = require("node:path");
const sqlite3 = require("sqlite3");

const DEFAULT_DB_PATH = path.resolve(__dirname, "..", "data", "monthly-exp.db");

let dbInstance = null;

function openDatabase(dbPath = process.env.DB_PATH || DEFAULT_DB_PATH) {
  if (dbInstance) return dbInstance;

  const isMemory = dbPath === ":memory:";
  const targetPath = isMemory ? ":memory:" : path.resolve(dbPath);
  if (!isMemory) {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  }

  dbInstance = new sqlite3.Database(targetPath);
  return dbInstance;
}

function run(sql, params = []) {
  const db = openDatabase();
  return new Promise((resolve, reject) => {
    db.run(sql, params, function onRun(err) {
      if (err) return reject(err);
      resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}

function get(sql, params = []) {
  const db = openDatabase();
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) return reject(err);
      resolve(row || null);
    });
  });
}

function all(sql, params = []) {
  const db = openDatabase();
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) return reject(err);
      resolve(rows || []);
    });
  });
}

function exec(sql) {
  const db = openDatabase();
  return new Promise((resolve, reject) => {
    db.exec(sql, (err) => {
      if (err) return reject(err);
      resolve();
    });
  });
}

async function initDatabase(dbPath) {
  openDatabase(dbPath);
  await exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS expenses (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      amount REAL NOT NULL,
      category TEXT NOT NULL,
      date TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_expenses_user_date
      ON expenses(user_id, date DESC, created_at DESC);

    CREATE INDEX IF NOT EXISTS idx_sessions_user
      ON sessions(user_id);
  `);
}

function closeDatabase() {
  if (!dbInstance) return Promise.resolve();
  const current = dbInstance;
  dbInstance = null;
  return new Promise((resolve, reject) => {
    current.close((err) => {
      if (err) return reject(err);
      resolve();
    });
  });
}

module.exports = {
  openDatabase,
  initDatabase,
  closeDatabase,
  run,
  get,
  all,
};
