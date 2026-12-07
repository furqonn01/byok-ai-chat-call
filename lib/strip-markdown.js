/**
 * Bersihkan sintaks Markdown menjadi teks biasa untuk TTS dan caption panggilan.
 */
export function stripMarkdown(text) {
  if (!text) return "";
  return String(text)
    .replace(/\r\n/g, "\n")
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
