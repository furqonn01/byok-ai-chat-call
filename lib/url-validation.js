/**
 * Normalisasi dan validasi Base URL provider AI (anti trailing slash & SSRF metadata guard).
 */

export const PROVIDERS = {
  openai: "https://api.openai.com/v1",
  openrouter: "https://openrouter.ai/api/v1",
  groq: "https://api.groq.com/openai/v1",
  mistral: "https://api.mistral.ai/v1",
  custom: null,
};

const BLOCKED_HOSTS = new Set([
  "169.254.169.254",
  "metadata.google.internal",
  "metadata.goog",
  "fd00:ec2::254",
]);

function isBlockedHost(hostname) {
  const host = String(hostname || "")
    .toLowerCase()
    .replace(/^\[|\]$/g, "");
  if (!host) return true;
  if (BLOCKED_HOSTS.has(host)) return true;
  if (host.startsWith("169.254.")) return true;
  if (host === "0.0.0.0" || host === "::") return true;
  return false;
}

/**
 * Validasi & normalisasi baseUrl untuk provider.
 * Mengembalikan URL bersih tanpa trailing slash, atau melempar Error.
 */
export function resolveBaseUrl(provider, baseUrl) {
  const raw = typeof baseUrl === "string" ? baseUrl.trim() : "";
  const candidate = raw || PROVIDERS[provider];

  if (!candidate) {
    throw new Error("Provider tidak dikenal. Pilih provider atau isi baseUrl.");
  }

  let parsed;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new Error("Format Base URL tidak valid.");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Base URL wajib menggunakan protokol http atau https.");
  }

  if (parsed.username || parsed.password) {
    throw new Error("Base URL tidak boleh mengandung kredensial.");
  }

  if (isBlockedHost(parsed.hostname)) {
    throw new Error("Host Base URL tidak diizinkan.");
  }

  const pathname = parsed.pathname.replace(/\/+$/, "");
  return `${parsed.origin}${pathname}`;
}
