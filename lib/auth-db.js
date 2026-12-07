import { getDb } from "./feedback-db";

let initialized = false;

function ensureAuthTables() {
  const db = getDb();
  if (!initialized) {
    db.exec(`
      PRAGMA foreign_keys = ON;
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        username TEXT UNIQUE NOT NULL,
        passwordHash TEXT NOT NULL,
        createdAt TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'user'
      );
      CREATE TABLE IF NOT EXISTS sessions (
        tokenHash TEXT PRIMARY KEY,
        userId TEXT NOT NULL,
        createdAt TEXT NOT NULL,
        expiresAt INTEGER NOT NULL,
        ip TEXT DEFAULT '',
        userAgent TEXT DEFAULT '',
        FOREIGN KEY(userId) REFERENCES users(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expiresAt);
      CREATE TABLE IF NOT EXISTS auth_attempts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        key TEXT NOT NULL,
        createdAt INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_auth_attempts_key_time ON auth_attempts(key, createdAt);
    `);
    initialized = true;
  }
  return db;
}

export function countUsers() {
  const row = ensureAuthTables()
    .prepare("SELECT COUNT(*) AS count FROM users")
    .get();
  return Number(row?.count || 0);
}

export function findUserByUsername(username) {
  return (
    ensureAuthTables()
      .prepare(
        "SELECT id, username, passwordHash, createdAt FROM users WHERE username = ?"
      )
      .get(username) || null
  );
}

export function findUserById(id) {
  return (
    ensureAuthTables()
      .prepare("SELECT id, username, createdAt FROM users WHERE id = ?")
      .get(id) || null
  );
}

export function createUser({ id, username, passwordHash, createdAt }) {
  ensureAuthTables()
    .prepare(
      "INSERT INTO users (id, username, passwordHash, createdAt) VALUES (?, ?, ?, ?)"
    )
    .run(id, username, passwordHash, createdAt);
  return { id, username, createdAt };
}

export function createSession({
  tokenHash,
  userId,
  createdAt,
  expiresAt,
  ip = "",
  userAgent = "",
}) {
  ensureAuthTables()
    .prepare(
      `INSERT INTO sessions (tokenHash, userId, createdAt, expiresAt, ip, userAgent)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(tokenHash, userId, createdAt, expiresAt, ip, userAgent);
}

export function findValidSession(tokenHash, now = Date.now()) {
  const row = ensureAuthTables()
    .prepare(
      `SELECT s.tokenHash, s.userId, s.expiresAt, u.username, u.createdAt
       FROM sessions s
       JOIN users u ON u.id = s.userId
       WHERE s.tokenHash = ? AND s.expiresAt > ?`
    )
    .get(tokenHash, now);
  return row || null;
}

export function deleteSession(tokenHash) {
  ensureAuthTables()
    .prepare("DELETE FROM sessions WHERE tokenHash = ?")
    .run(tokenHash);
}

export function deleteExpiredSessions(now = Date.now()) {
  ensureAuthTables()
    .prepare("DELETE FROM sessions WHERE expiresAt <= ?")
    .run(now);
}

export function recordAuthAttempt(key, now = Date.now()) {
  const db = ensureAuthTables();
  db.prepare("INSERT INTO auth_attempts (key, createdAt) VALUES (?, ?)").run(
    key,
    now
  );
  // Bersihkan percobaan kedaluwarsa (> 1 jam) agar tabel tetap ramping
  db.prepare("DELETE FROM auth_attempts WHERE createdAt < ?").run(
    now - 60 * 60 * 1000
  );
}

export function countRecentAttempts(key, windowMs, now = Date.now()) {
  const row = ensureAuthTables()
    .prepare(
      "SELECT COUNT(*) AS count FROM auth_attempts WHERE key = ? AND createdAt >= ?"
    )
    .get(key, now - windowMs);
  return Number(row?.count || 0);
}

export function clearAuthAttempts(key) {
  ensureAuthTables()
    .prepare("DELETE FROM auth_attempts WHERE key = ?")
    .run(key);
}
