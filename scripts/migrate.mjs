import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import { fileURLToPath } from "node:url";

export function getDbPath() {
  return process.env.DB_PATH || path.join(process.cwd(), "dev.db");
}

const MIGRATIONS = [
  {
    id: "001_create_feedbacks",
    up(db) {
      db.exec(`
        CREATE TABLE IF NOT EXISTS feedbacks (
          id TEXT PRIMARY KEY,
          type TEXT NOT NULL,
          text TEXT DEFAULT '',
          email TEXT DEFAULT '',
          rating INTEGER DEFAULT 0,
          createdAt TEXT NOT NULL,
          userAgent TEXT DEFAULT ''
        );
      `);
    },
  },
  {
    id: "002_create_auth_tables",
    up(db) {
      db.exec(`
        PRAGMA foreign_keys = ON;
        CREATE TABLE IF NOT EXISTS users (
          id TEXT PRIMARY KEY,
          username TEXT UNIQUE NOT NULL,
          passwordHash TEXT NOT NULL,
          createdAt TEXT NOT NULL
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
    },
  },
  {
    id: "003_add_user_role",
    up(db) {
      const cols = db.prepare("PRAGMA table_info(users)").all();
      if (!cols.some((c) => c.name === "role")) {
        db.exec("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user';");
      }
    },
  },
];

export function runMigrations(db) {
  db.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id TEXT PRIMARY KEY,
      appliedAt TEXT NOT NULL
    );
  `);

  const appliedRows = db.prepare("SELECT id FROM schema_migrations").all();
  const appliedSet = new Set(appliedRows.map((r) => r.id));

  const applied = [];
  const skipped = [];

  for (const m of MIGRATIONS) {
    if (appliedSet.has(m.id)) {
      skipped.push(m.id);
      continue;
    }
    m.up(db);
    db.prepare(
      "INSERT INTO schema_migrations (id, appliedAt) VALUES (?, ?)"
    ).run(m.id, new Date().toISOString());
    applied.push(m.id);
  }

  return { applied, skipped };
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  const dbPath = getDbPath();
  const db = new DatabaseSync(dbPath);
  const { applied, skipped } = runMigrations(db);
  db.close();

  console.log(`Database: ${dbPath}`);
  if (applied.length) {
    console.log(`Migrasi diterapkan (${applied.length}): ${applied.join(", ")}`);
  } else {
    console.log("Semua migrasi sudah terbaru.");
  }
  if (skipped.length) {
    console.log(`Dilewati (sudah ada): ${skipped.join(", ")}`);
  }
}
