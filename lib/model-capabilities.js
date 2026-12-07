/**
 * Deteksi otomatis kapasitas context window & kapabilitas vision model AI,
 * baik dari metadata API /models maupun inferensi nama model.
 */

function toPositiveInt(v) {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
}

/**
 * Ekstrak { contextWindow, vision } dari objek model mentah response /models.
 */
export function extractApiCapabilities(raw) {
  if (!raw || typeof raw !== "object") {
    return { contextWindow: null, vision: null };
  }

  const contextWindow =
    toPositiveInt(raw.context_length) ??
    toPositiveInt(raw.top_provider?.context_length) ??
    toPositiveInt(raw.context_window) ??
    toPositiveInt(raw.max_context_length) ??
    toPositiveInt(raw.max_model_len) ??
    toPositiveInt(raw.input_token_limit) ??
    toPositiveInt(raw.limits?.context_length) ??
    null;

  let vision = null;

  if (typeof raw.capabilities?.vision === "boolean") {
    vision = raw.capabilities.vision;
  } else if (typeof raw.supports_vision === "boolean") {
    vision = raw.supports_vision;
  } else if (typeof raw.vision === "boolean") {
    vision = raw.vision;
  } else if (Array.isArray(raw.architecture?.input_modalities)) {
    vision = raw.architecture.input_modalities.some(
      (m) => String(m).toLowerCase() === "image"
    );
  } else if (Array.isArray(raw.modalities)) {
    vision = raw.modalities.some((m) => String(m).toLowerCase() === "image");
  } else if (typeof raw.architecture?.modality === "string") {
    const mod = raw.architecture.modality.toLowerCase();
    const inputSide = mod.split("->")[0] || mod;
    vision = inputSide.includes("image");
  }

  return { contextWindow, vision };
}

/**
 * Fallback heuristik berdasarkan nama/ID model jika metadata API tidak lengkap.
 */
export function inferCapabilitiesFromName(modelId) {
  const id = String(modelId || "").trim().toLowerCase();
  if (!id) return { contextWindow: null, vision: null };

  let contextWindow = null;

  if (/gemini-(?:1\.5|2(?:\.0|\.5)?|3)/.test(id)) {
    contextWindow = 1000000;
  } else if (/gpt-4\.1/.test(id)) {
    contextWindow = 1000000;
  } else if (/gpt-5/.test(id)) {
    contextWindow = 400000;
  } else if (/claude-(?:3|4|sonnet-4|opus-4|haiku-4)/.test(id)) {
    contextWindow = 200000;
  } else if (
    /(?:gpt-4o|gpt-4\.5|gpt-4-turbo|\bo1\b|\bo3\b|\bo4-mini\b)/.test(id)
  ) {
    contextWindow = 128000;
  } else if (/deepseek-(?:r1|reasoner)/.test(id)) {
    contextWindow = 64000;
  } else if (/deepseek-(?:v3|chat|flash)/.test(id)) {
    contextWindow = 128000;
  } else if (/llama-3\.[123]|llama-4/.test(id)) {
    contextWindow = 128000;
  } else if (/qwen2\.5|qwen3|qwq/.test(id)) {
    contextWindow = 128000;
  } else if (
    /mistral-large|pixtral|ministral|codestral|mistral-(?:small|medium)-3/.test(id)
  ) {
    contextWindow = 128000;
  } else if (/grok-[234]/.test(id)) {
    contextWindow = 128000;
  } else if (/mixtral|mistral-7b|qwen2\b/.test(id)) {
    contextWindow = 32768;
  } else if (/gpt-3\.5/.test(id)) {
    contextWindow = 16385;
  }

  let vision = null;
  const hasExplicitVisionToken = /(?:vision|multimodal|omni|[-_/]vl\b)/i.test(id);

  if (
    !hasExplicitVisionToken &&
    /(?:o1-mini|o3-mini|deepseek-(?:chat|reasoner|r1|v3|coder|flash)|gpt-3\.5|llama-3\.1|llama-3\.3|mixtral|codestral|gemma-2)/.test(
      id
    )
  ) {
    vision = false;
  } else if (
    hasExplicitVisionToken ||
    /(?:gpt-4o|gpt-4\.1|gpt-4\.5|gpt-5|gpt-4-turbo|gpt-4-vision|\bo1\b|\bo3\b|\bo4-mini\b|claude-3|claude-4|claude-sonnet-4|claude-opus-4|claude-haiku-4|gemini-(?:1\.5|2|3)|pixtral|mistral-small-3\.1|mistral-medium-3|llama-3\.2-(?:11b|90b)-vision|llama-4|qwen2-vl|qwen2\.5-vl|qwen3-vl|qvq|llava|internvl|minicpm-v|grok-2-vision|grok-[34])/.test(
      id
    )
  ) {
    vision = true;
  }

  return { contextWindow, vision };
}

/**
 * Gabungkan metadata API (prioritas utama) dengan inferensi nama model.
 */
export function resolveModelCapabilities(modelId, apiMetaMap = {}) {
  const api = apiMetaMap?.[modelId] || {};
  const inferred = inferCapabilitiesFromName(modelId);

  const contextWindow =
    api.contextWindow != null ? api.contextWindow : inferred.contextWindow;
  const vision = api.vision != null ? api.vision : inferred.vision;

  let source = "unknown";
  if (api.contextWindow != null || api.vision != null) {
    source = "api";
  } else if (inferred.contextWindow != null || inferred.vision != null) {
    source = "inferred";
  }

  return { contextWindow, vision, source };
}

/**
 * Format angka token context window menjadi label ringkas (mis. 128K, 1M).
 */
export function formatContextWindow(tokens) {
  if (!tokens || !Number.isFinite(tokens) || tokens <= 0) return "Auto";
  if (tokens >= 1000000) {
    const m = tokens / 1000000;
    return `${Number.isInteger(m) ? m : m.toFixed(1)}M`;
  }
  if (tokens >= 1000) {
    return `${Math.round(tokens / 1000)}K`;
  }
  return String(tokens);
}

/**
 * Estimasi kasar jumlah token untuk 1 pesan (mendukung string & multimodal array).
 */
export function estimateMessageTokens(msg) {
  if (!msg) return 0;
  let tokens = 4;
  if (typeof msg.content === "string") {
    tokens += Math.ceil(msg.content.length / 4);
  } else if (Array.isArray(msg.content)) {
    for (const part of msg.content) {
      if (part?.type === "text" && typeof part.text === "string") {
        tokens += Math.ceil(part.text.length / 4);
      } else if (part?.type === "image_url") {
        tokens += 256;
      }
    }
  }
  if (Array.isArray(msg.images)) {
    tokens += msg.images.length * 256;
  }
  return tokens;
}

/**
 * Estimasi total token percakapan aktif + system prompt.
 */
export function estimateHistoryTokens(messages = [], systemPrompt = "") {
  let total = systemPrompt ? Math.ceil(systemPrompt.length / 4) + 4 : 0;
  for (const m of messages) {
    if (m.role === "error") continue;
    total += estimateMessageTokens(m);
  }
  return total;
}

/**
 * Pangkas riwayat pesan terlama (di tengah) agar muat dalam batas context window.
 * Selalu mempertahankan pesan system di awal dan pesan user terbaru di akhir.
 */
export function trimHistoryToContext(apiMessages = [], contextWindow) {
  if (!Array.isArray(apiMessages) || apiMessages.length <= 2) {
    return apiMessages;
  }
  if (!contextWindow || !Number.isFinite(contextWindow) || contextWindow <= 0) {
    return apiMessages;
  }

  const budget = Math.floor(contextWindow * 0.85);
  const total = apiMessages.reduce((acc, m) => acc + estimateMessageTokens(m), 0);
  if (total <= budget) return apiMessages;

  const hasSystem = apiMessages[0]?.role === "system";
  const head = hasSystem ? [apiMessages[0]] : [];
  const tail = [apiMessages[apiMessages.length - 1]];
  const middle = apiMessages.slice(hasSystem ? 1 : 0, -1);

  let used = [...head, ...tail].reduce(
    (acc, m) => acc + estimateMessageTokens(m),
    0
  );

  const keptMiddle = [];
  for (let i = middle.length - 1; i >= 0; i--) {
    const cost = estimateMessageTokens(middle[i]);
    if (used + cost <= budget) {
      keptMiddle.unshift(middle[i]);
      used += cost;
    } else {
      break;
    }
  }

  return [...head, ...keptMiddle, ...tail];
}
