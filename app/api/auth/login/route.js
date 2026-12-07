import { NextResponse } from "next/server";
import {
  clearAuthAttempts,
  countRecentAttempts,
  createSession,
  findUserByUsername,
  recordAuthAttempt,
} from "@/lib/auth-db";
import {
  generateSessionToken,
  getClientIp,
  hashSessionToken,
  MAX_IP_ATTEMPTS,
  MAX_USER_ATTEMPTS,
  RATE_WINDOW_MS,
  SESSION_TTL_MS,
  setSessionCookie,
  verifyPassword,
  verifySameOrigin,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(req) {
  try {
    if (!verifySameOrigin(req)) {
      return NextResponse.json({ error: "Origin tidak diizinkan." }, { status: 403 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Payload tidak valid." }, { status: 400 });
    }

    const username = String(body.username || "").trim().toLowerCase();
    const password = String(body.password || "");
    if (!username || !password) {
      return NextResponse.json(
        { error: "Username dan password wajib diisi." },
        { status: 400 }
      );
    }

    const ip = getClientIp(req);
    const ipKey = `login:ip:${ip}`;
    const userKey = `login:user:${ip}:${username}`;

    if (
      countRecentAttempts(userKey, RATE_WINDOW_MS) >= MAX_USER_ATTEMPTS ||
      countRecentAttempts(ipKey, RATE_WINDOW_MS) >= MAX_IP_ATTEMPTS
    ) {
      return NextResponse.json(
        { error: "Terlalu banyak percobaan login gagal. Coba lagi dalam 15 menit." },
        { status: 429 }
      );
    }

    const found = findUserByUsername(username);
    const valid = await verifyPassword(password, found?.passwordHash);

    if (!found || !valid) {
      recordAuthAttempt(ipKey);
      recordAuthAttempt(userKey);
      return NextResponse.json(
        { error: "Username atau password salah." },
        { status: 401 }
      );
    }

    clearAuthAttempts(userKey);

    const token = generateSessionToken();
    createSession({
      tokenHash: hashSessionToken(token),
      userId: found.id,
      createdAt: new Date().toISOString(),
      expiresAt: Date.now() + SESSION_TTL_MS,
      ip,
      userAgent: (req.headers.get("user-agent") || "").slice(0, 255),
    });

    const res = NextResponse.json({
      ok: true,
      user: {
        id: found.id,
        username: found.username,
        createdAt: found.createdAt,
      },
    });
    setSessionCookie(res, token);
    return res;
  } catch {
    return NextResponse.json(
      { error: "Gagal memproses login." },
      { status: 500 }
    );
  }
}
