import { NextResponse } from "next/server";
import { extractApiCapabilities } from "@/lib/model-capabilities";
import { requireAuth, verifySameOrigin } from "@/lib/auth";
import { resolveBaseUrl } from "@/lib/url-validation";

export const dynamic = "force-dynamic";

/**
 * POST /api/models
 * Body: { provider: string, apiKey: string, baseUrl?: string }
 * Return list model & metadata kapabilitas dari provider (API key dikirim via body, bukan query URL).
 */
export async function POST(req) {
  try {
    if (!verifySameOrigin(req)) {
      return NextResponse.json({ error: "Origin tidak diizinkan." }, { status: 403 });
    }
    const { errorResponse } = requireAuth(req);
    if (errorResponse) return errorResponse;

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Payload tidak valid." }, { status: 400 });
    }

    const { provider = "openai", apiKey, baseUrl } = body;

    if (!apiKey) {
      return NextResponse.json(
        { error: "API key wajib diisi" },
        { status: 400 }
      );
    }

    let base;
    try {
      base = resolveBaseUrl(provider, baseUrl);
    } catch (e) {
      return NextResponse.json({ error: e.message }, { status: 400 });
    }

    const headers = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    };
    if (provider === "openrouter") {
      headers["HTTP-Referer"] = "https://byok-chat.local";
      headers["X-Title"] = "BYOK Chat AI";
    }

    let res;
    try {
      res = await fetch(`${base}/models`, {
        method: "GET",
        headers,
      });
    } catch {
      return NextResponse.json(
        { error: "Gagal menghubungi server provider model." },
        { status: 502 }
      );
    }

    if (!res.ok) {
      const errText = await res.text();
      let errMsg = errText;
      try {
        const parsed = JSON.parse(errText);
        errMsg = parsed.error?.message || parsed.message || errMsg;
      } catch {
        /* keep raw */
      }
      return NextResponse.json(
        { error: `Provider error (${res.status}): ${errMsg}` },
        { status: 502 }
      );
    }

    const data = await res.json();
    const list = Array.isArray(data) ? data : data.data || [];
    const modelDetails = {};
    const idSet = new Set();

    for (const item of list) {
      const id = typeof item === "string" ? item : item?.id;
      if (!id) continue;
      idSet.add(id);
      if (typeof item === "object") {
        const caps = extractApiCapabilities(item);
        if (caps.contextWindow != null || caps.vision != null) {
          modelDetails[id] = caps;
        }
      }
    }

    const models = Array.from(idSet).sort((a, b) => a.localeCompare(b));

    return NextResponse.json({ models, modelDetails, provider });
  } catch {
    return NextResponse.json(
      { error: "Gagal mengambil daftar model." },
      { status: 500 }
    );
  }
}
