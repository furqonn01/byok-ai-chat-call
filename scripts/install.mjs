import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { getDbPath, runMigrations } from "./migrate.mjs";

const DEFAULT_OWNER = "frqnnugroho";
const SCRYPT_OPTS = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

function printHelp() {
  console.log(`
Sharkie AI Chat-Call — CLI Installer & Pengelola Akun Utama

Penggunaan:
  npm run setup -- --password=PasswordKuat123
  node scripts/install.mjs --password=PasswordKuat123 [--username=frqnnugroho]
  node scripts/install.mjs   (mode interaktif aman dengan input tersamar)

Opsi:
  --username=<nama>   Username target (default: ${DEFAULT_OWNER})
  --password=<sandi>  Password baru (min 10 karakter, huruf besar + kecil + angka)
  --help, -h          Tampilkan bantuan ini

Catatan Keamanan:
  - Password di-hash menggunakan scrypt (salt acak 16 byte).
  - API key BYOK TIDAK pernah disimpan di SQLite (hanya di IndexedDB browser).
  - Semua sesi lama milik user akan dicabut otomatis saat password diperbarui.
`.trim());
}

function parseArgs(argv) {
  let username = DEFAULT_OWNER;
  let password = null;
  let help = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      help = true;
    } else if (arg.startsWith("--username=")) {
      username = arg.slice("--username=".length);
    } else if (arg === "--username" && argv[i + 1]) {
      username = argv[++i];
    } else if (arg.startsWith("--password=")) {
      password = arg.slice("--password=".length);
    } else if (arg === "--password" && argv[i + 1]) {
      password = argv[++i];
    }
  }

  return { username, password, help };
}

function validateUsername(raw) {
  const clean = String(raw || "").trim().toLowerCase();
  if (clean.length < 3 || clean.length > 32 || !/^[a-z0-9._-]+$/.test(clean)) {
    throw new Error(
      "Username harus 3–32 karakter (hanya huruf, angka, titik, underscore, atau minus)."
    );
  }
  return clean;
}

function validatePassword(raw) {
  const pw = String(raw || "");
  if (pw.length < 10 || pw.length > 128) {
    throw new Error("Password harus 10–128 karakter.");
  }
  if (!/[a-z]/.test(pw) || !/[A-Z]/.test(pw) || !/[0-9]/.test(pw)) {
    throw new Error(
      "Password wajib mengandung huruf besar (A-Z), huruf kecil (a-z), dan angka (0-9)."
    );
  }
  return pw;
}

function hashPassword(password) {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16).toString("hex");
    crypto.scrypt(password, salt, 64, SCRYPT_OPTS, (err, key) => {
      if (err) reject(err);
      else resolve(`scrypt$${salt}$${key.toString("hex")}`);
    });
  });
}

function promptMasked(label) {
  return new Promise((resolve, reject) => {
    if (!process.stdin.isTTY) {
      reject(
        new Error(
          "Terminal non-interaktif: berikan --password=... saat menjalankan perintah."
        )
      );
      return;
    }

    process.stdout.write(label);
    const stdin = process.stdin;
    const wasRaw = stdin.isRaw;
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");

    let value = "";

    const cleanup = () => {
      stdin.removeListener("data", onData);
      if (stdin.isTTY) stdin.setRawMode(Boolean(wasRaw));
      stdin.pause();
    };

    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === "\r" || ch === "\n") {
          process.stdout.write("\n");
          cleanup();
          resolve(value);
          return;
        }
        if (ch === "\u0003") {
          process.stdout.write("\n");
          cleanup();
          reject(new Error("Dibatalkan oleh user."));
          return;
        }
        if (ch === "\u007f" || ch === "\b") {
          if (value.length > 0) {
            value = value.slice(0, -1);
            process.stdout.write("\b \b");
          }
          continue;
        }
        value += ch;
        process.stdout.write("*");
      }
    };

    stdin.on("data", onData);
  });
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    process.exit(0);
  }

  const username = validateUsername(args.username);
  let password = args.password;

  if (!password) {
    password = await promptMasked(`Masukkan password baru untuk '${username}': `);
    const confirm = await promptMasked("Ulangi password baru: ");
    if (password !== confirm) {
      throw new Error("Konfirmasi password tidak cocok.");
    }
  }

  validatePassword(password);

  const dbPath = getDbPath();
  const db = new DatabaseSync(dbPath);
  const { applied } = runMigrations(db);

  const passwordHash = await hashPassword(password);
  const existing = db
    .prepare("SELECT id, role FROM users WHERE username = ?")
    .get(username);

  const role = username === DEFAULT_OWNER ? "owner" : existing?.role || "user";
  let userId;

  if (existing) {
    userId = existing.id;
    db.prepare("UPDATE users SET passwordHash = ?, role = ? WHERE id = ?").run(
      passwordHash,
      role,
      userId
    );
    // Cabut semua sesi lama & bersihkan catatan gagal login
    db.prepare("DELETE FROM sessions WHERE userId = ?").run(userId);
    db.prepare("DELETE FROM auth_attempts WHERE key LIKE ?").run(
      `login:user:%:${username}`
    );
  } else {
    userId = `usr_${crypto.randomUUID()}`;
    db.prepare(
      "INSERT INTO users (id, username, passwordHash, createdAt, role) VALUES (?, ?, ?, ?, ?)"
    ).run(userId, username, passwordHash, new Date().toISOString(), role);
  }

  db.close();

  console.log(`Database: ${dbPath}`);
  if (applied.length) {
    console.log(`Migrasi diterapkan: ${applied.join(", ")}`);
  }
  console.log(
    existing
      ? `Password akun '${username}' (${role}) berhasil diperbarui & sesi lama dicabut.`
      : `Akun '${username}' (${role}) berhasil dibuat.`
  );
}

main().catch((err) => {
  console.error(`Error: ${err.message}`);
  process.exit(1);
});
