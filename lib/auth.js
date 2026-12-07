import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  deleteExpiredSessions,
  findValidSession,
} from "./auth-db";

export const SESSION_COOKIE = "sharkie_session";
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const RATE_WINDOW_MS = 15 * 60 * 1000;
export const MAX_USER_ATTEMPTS = 5;
export const MAX_IP_ATTEMPTS = 15;

const SCRYPT_OPTS = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const DUMMY_SALT = "0123456789abcdef0123456789abcdef";
const DUMMY_DERIVED = Buffer.alloc(64);

function scryptAsync(password, salt) {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 64, SCRYPT_OPTS, (err, key) => {
      if (err) reject(err);
      else resolve(key);
    });
  });
}

export async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = await scryptAsync(password, salt);
  return `scrypt$${salt}$${derived.toString("hex")}`;
}

export async function verifyPassword(password, storedHash) {
  if (!storedHash || typeof storedHash !== "string") {
    await scryptAsync(password || "", DUMMY_SALT);
    return false;
  }
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") {
    await scryptAsync(password || "", DUMMY_SALT);
    return false;
  }
  const [, salt, hexHash] = parts;
  const expected = Buffer.from(hexHash, "hex");
  const actual = await scryptAsync(password || "", salt);
  if (expected.length !== actual.length) {
    crypto.timingSafeEqual(DUMMY_DERIVED, DUMMY_DERIVED);
    return false;
  }
  return crypto.timingSafeEqual(actual, expected);
}

export function validateUsername(raw) {
  const username = String(raw || "").trim().toLowerCase();
  if (username.length < 3 || username.length > 32) {
    return { ok: false, error: "Username harus 3–32 karakter." };
  }
  if (!/^[a-z0-9._-]+$/.test(username)) {
    return {
      ok: false,
      error: "Username hanya boleh huruf, angka, titik (.), underscore (_), atau minus (-).",
    };
  }
  return { ok: true, username };
}

export function validatePassword(raw) {
  const password = String(raw || "");
  if (password.length < 10 || password.length > 128) {
    return { ok: false, error: "Password harus 10–128 karakter." };
  }
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
    return {
      ok: false,
      error: "Password wajib mengandung huruf besar, huruf kecil, dan angka.",
    };
  }
  return { ok: true, password };
}

export function generateSessionToken() {
  return crypto.randomBytes(32).toString("base64url");
}

export function hashSessionToken(token) {
  return crypto.createHash("sha256").update(String(token || "")).digest("hex");
}

export function getClientIp(req) {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim().slice(0, 64);
  return (req.headers.get("x-real-ip") || "local").slice(0, 64);
}

/**
 * Perlindungan CSRF tambahan: pastikan Origin (jika dikirim) cocok dengan Host.
 */
export function verifySameOrigin(req) {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export function extractSessionToken(req) {
  if (req?.cookies && typeof req.cookies.get === "function") {
    return req.cookies.get(SESSION_COOKIE)?.value || null;
  }
  const raw = req?.headers?.get?.("cookie") || "";
  for (const part of raw.split(";")) {
    const idx = part.indexOf("=");
    if (idx < 0) continue;
    const k = part.slice(0, idx).trim();
    if (k === SESSION_COOKIE) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return null;
}

export function getSessionUser(req) {
  const token = extractSessionToken(req);
  if (!token) return null;
  deleteExpiredSessions();
  const session = findValidSession(hashSessionToken(token));
  if (!session) return null;
  return {
    id: session.userId,
    username: session.username,
    createdAt: session.createdAt,
  };
}

export function requireAuth(req) {
  const user = getSessionUser(req);
  if (!user) {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { error: "Sesi tidak valid atau sudah berakhir. Silakan login kembali." },
        { status: 401 }
      ),
    };
  }
  return { user, errorResponse: null };
}

export function setSessionCookie(res, token) {
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });
}

export function clearSessionCookie(res) {
  res.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}
