/**
 * Hapus blok penalaran model (mis. <think>...</think> atau penalaran awal
 * yang hanya diakhiri </think>) dari tampilan dan riwayat.
 */
export function stripThinking(text) {
  if (!text) return "";
  return String(text)
    .replace(/\r\n/g, "\n")
    // Hapus blok <think>...</think>, <thought>...</thought>, <reasoning>...</reasoning>
    .replace(/<(think|thought|reasoning)>[\s\S]*?<\/\1>/gi, "")
    // Jika tag pembuka tidak dikirim model (hanya ada </think> di akhir penalaran), hapus semuanya dari awal sampai tag penutup
    .replace(/^[\s\S]*?<\/(think|thought|reasoning)>/i, "")
    // Saat streaming, sembunyikan blok <think> yang belum tertutup
    .replace(/<(think|thought|reasoning)>[\s\S]*$/i, "")
    .trim();
}

/**
 * Bersihkan sintaks Markdown menjadi teks biasa untuk TTS dan caption panggilan.
 */
export function stripMarkdown(text) {
  const clean = stripThinking(text);
  if (!clean) return "";
  return clean
    // Fenced code blocks: buang pagar ```lang dan ```
    .replace(/```[^\n]*\n?([\s\S]*?)```/g, "$1")
    .replace(/```[^\n]*/g, "")
    // Inline code: `kode` -> kode
    .replace(/`([^`]+)`/g, "$1")
    // Link: [label](url) -> label
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1")
    // Heading: # Judul -> Judul
    .replace(/^#{1,6}\s+/gm, "")
    // List marker: * item / - item / 1. item
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/^\s*\d+\.\s+/gm, "")
    // Bold + italic / bold / strikethrough / italic
    .replace(/\*\*\*([^*]+?)\*\*\*/g, "$1")
    .replace(/\*\*([^\n]+?)\*\*/g, "$1")
    .replace(/__([^_\n]+?)__/g, "$1")
    .replace(/~~([^~\n]+?)~~/g, "$1")
    .replace(/(^|[\s(])\*([^*\s][^*\n]*?[^*\s]|[^*\s])\*(?=[\s.,!?:;)]|$)/g, "$1$2")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
