import { NextResponse } from "next/server";
import { deleteSession } from "@/lib/auth-db";
import {
  clearSessionCookie,
  extractSessionToken,
  hashSessionToken,
  verifySameOrigin,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(req) {
  try {
    if (!verifySameOrigin(req)) {
      return NextResponse.json({ error: "Origin tidak diizinkan." }, { status: 403 });
    }

    const token = extractSessionToken(req);
    if (token) {
      deleteSession(hashSessionToken(token));
    }

    const res = NextResponse.json({ ok: true });
    clearSessionCookie(res);
    return res;
  } catch {
    return NextResponse.json(
      { error: "Gagal memproses logout." },
      { status: 500 }
    );
  }
}
