/**
 * Kompresi dan resize gambar di sisi client sebelum disimpan ke IndexedDB
 * atau dikirim ke endpoint Vision.
 */

function readAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
    reader.readAsDataURL(file);
  });
}

export async function compressImageFile(
  file,
  { maxDim = 1280, quality = 0.82, maxBytes = 10 * 1024 * 1024 } = {}
) {
  if (!file || !String(file.type || "").startsWith("image/")) {
    throw new Error("File harus berupa gambar (PNG, JPG, WebP, GIF).");
  }
  if (file.size > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024));
    throw new Error(`Ukuran gambar melebihi batas ${maxMb}MB.`);
  }

  const rawDataUrl = await readAsDataURL(file);

  if (typeof document === "undefined" || file.type === "image/gif") {
    return rawDataUrl;
  }

  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Gagal decode gambar."));
      el.src = rawDataUrl;
    });

    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (!w || !h) return rawDataUrl;

    const scale = Math.min(1, maxDim / Math.max(w, h));
    const targetW = Math.max(1, Math.round(w * scale));
    const targetH = Math.max(1, Math.round(h * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) return rawDataUrl;

    ctx.drawImage(img, 0, 0, targetW, targetH);

    let out = canvas.toDataURL("image/webp", quality);
    if (!out.startsWith("data:image/webp")) {
      out = canvas.toDataURL("image/jpeg", quality);
    }

    return out.length < rawDataUrl.length ? out : rawDataUrl;
  } catch {
    return rawDataUrl;
  }
}
