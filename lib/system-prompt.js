/**
 * Racik system prompt efektif agar:
 * 1. Jawaban AI mengikuti bahasa yang dipilih user (ttsLang).
 * 2. Jika user hanya menulis instruksi singkat (atau kosong), otomatis
 *    dilengkapi dengan konteks peran asisten yang jelas & natural.
 */

const LANG_NAMES = {
  id: "Bahasa Indonesia",
  en: "English",
  tl: "Filipino (Tagalog)",
};

export function getLanguageName(langCode = "id") {
  const code = String(langCode || "id").toLowerCase().split("-")[0];
  return LANG_NAMES[code] || "Bahasa Indonesia";
}

export function buildEffectiveSystemPrompt(userPrompt = "", ttsLang = "id") {
  const raw = String(userPrompt || "").trim();
  const langName = getLanguageName(ttsLang);

  // Jika user sudah menulis instruksi detail (>= 160 karakter), pertahankan
  // penuh dan cukup sisipkan penegasan bahasa.
  if (raw.length >= 160) {
    return `${raw}\n\n[Bahasa balasan: selalu jawab dalam ${langName} secara alami, kecuali user secara eksplisit meminta terjemahan atau bahasa lain.]`;
  }

  const baseRole =
    raw || "Kamu adalah asisten AI yang ramah, cerdas, dan membantu.";

  return [
    baseRole,
    `Selalu jawab menggunakan ${langName} yang natural, jelas, dan langsung pada inti pertanyaan, kecuali user secara eksplisit meminta bahasa lain atau terjemahan.`,
    "Jika user hanya menyapa (misalnya 'hai' atau 'halo'), balas dengan sapaan singkat yang ramah tanpa mengarang tugas atau konteks yang tidak diminta.",
    "Jangan tampilkan tag penalaran internal seperti <think> atau </think> di jawaban.",
  ].join(" ");
}
