import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  countRecentAttempts,
  createSession,
  createUser,
  findUserByUsername,
  recordAuthAttempt,
} from "@/lib/auth-db";
import {
  generateSessionToken,
  getClientIp,
  hashPassword,
  hashSessionToken,
  MAX_IP_ATTEMPTS,
  RATE_WINDOW_MS,
  SESSION_TTL_MS,
  setSessionCookie,
  validatePassword,
  validateUsername,
  verifySameOrigin,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(req) {
  try {
    if (process.env.ALLOW_PUBLIC_REGISTER !== "true") {
      return NextResponse.json(
        {
          error:
            "Pendaftaran akun publik dinonaktifkan. Gunakan perintah CLI (npm run setup) untuk mengelola akun.",
        },
        { status: 403 }
      );
    }

    if (!verifySameOrigin(req)) {
      return NextResponse.json({ error: "Origin tidak diizinkan." }, { status: 403 });
    }

    const ip = getClientIp(req);
    const ipKey = `reg:ip:${ip}`;
    if (countRecentAttempts(ipKey, RATE_WINDOW_MS) >= MAX_IP_ATTEMPTS) {
      return NextResponse.json(
        { error: "Terlalu banyak percobaan pendaftaran. Coba lagi nanti." },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Payload tidak valid." }, { status: 400 });
    }

    const uCheck = validateUsername(body.username);
    if (!uCheck.ok) {
      return NextResponse.json({ error: uCheck.error }, { status: 422 });
    }

    const pCheck = validatePassword(body.password);
    if (!pCheck.ok) {
      return NextResponse.json({ error: pCheck.error }, { status: 422 });
    }

    if (findUserByUsername(uCheck.username)) {
      recordAuthAttempt(ipKey);
      return NextResponse.json(
        { error: "Username sudah terdaftar." },
        { status: 409 }
      );
    }

    recordAuthAttempt(ipKey);
    const passwordHash = await hashPassword(pCheck.password);
    const nowIso = new Date().toISOString();
    const userId = `usr_${crypto.randomUUID()}`;

    const user = createUser({
      id: userId,
      username: uCheck.username,
      passwordHash,
      createdAt: nowIso,
    });

    const token = generateSessionToken();
    createSession({
      tokenHash: hashSessionToken(token),
      userId: user.id,
      createdAt: nowIso,
      expiresAt: Date.now() + SESSION_TTL_MS,
      ip,
      userAgent: (req.headers.get("user-agent") || "").slice(0, 255),
    });

    const res = NextResponse.json({ ok: true, user }, { status: 201 });
    setSessionCookie(res, token);
    return res;
  } catch {
    return NextResponse.json(
      { error: "Gagal memproses pendaftaran." },
      { status: 500 }
    );
  }
}
