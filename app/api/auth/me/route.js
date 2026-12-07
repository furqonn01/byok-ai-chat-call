import { NextResponse } from "next/server";
import { countUsers } from "@/lib/auth-db";
import { getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req) {
  try {
    const user = getSessionUser(req);
    const hasUsers = countUsers() > 0;
    return NextResponse.json({
      authenticated: Boolean(user),
      user: user || null,
      hasUsers,
      allowRegister: process.env.ALLOW_PUBLIC_REGISTER === "true",
    });
  } catch {
    return NextResponse.json(
      { error: "Gagal memeriksa status sesi." },
      { status: 500 }
    );
  }
}
