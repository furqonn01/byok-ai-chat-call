# Sharkie AI Chat-Call (BYOK)

Chat AI **Bring-Your-Own-Key** dengan fitur **panggilan suara (Call)**, **vision**, **Markdown renderer**, **auto-detect context & vision**, serta **sistem login terproteksi**.

Dibangun dengan Next.js (App Router) + React + SQLite (`node:sqlite`).

## Fitur Utama

- **BYOK Lokal (Privasi Penuh)**: API key (OpenAI, OpenRouter, Groq, Mistral, atau endpoint OpenAI-compatible custom) disimpan **hanya di IndexedDB browser**—**tidak pernah** disimpan di database server (`dev.db`).
- **Auto-Detect Context & Vision**: Membaca kapasitas context window & dukungan vision dari metadata `/models` provider (dengan fallback nama model), otomatis memangkas riwayat pesan lama agar tidak melebihi batas context.
- **System Prompt Adaptif Bahasa**: Instruksi singkat pada `System prompt` otomatis dilengkapi dan diarahkan agar AI membalas sesuai bahasa yang dipilih (`Indonesia`, `English`, `Filipino`).
- **Markdown & Filter Penalaran**: Merender heading, list, kode (dengan tombol Salin), serta menyaring tag penalaran internal seperti `<think>...</think>` dan `</think>`.
- **Streaming SSE & Smart Scroll**: Balasan muncul per-chunk, mendukung tombol **Salin** & **Ulangi**, serta tidak memaksa scroll turun jika Anda sedang membaca pesan di atas.
- **Vision & Kompresi Gambar**: Mendukung lampiran file dan paste langsung (`Ctrl+V`) dengan auto-resize/kompresi di browser.
- **Suara (STT & TTS)**: Input suara (`SpeechRecognition` + fallback Whisper WASM) dan suara balasan (`POST /api/tts` Google TTS + fallback Web Speech API).
- **Login Only (Tanpa Registrasi Web)**: Menu daftar di UI dan endpoint `/api/auth/register` dihapus total agar tidak bisa di-spam. Pembuatan akun baru dan reset password hanya bisa dilakukan lewat CLI.

---

## Instalasi, Migrasi & Akun Utama (`frqnnugroho`)

> Membutuhkan **Node.js 22+** (karena menggunakan modul bawaan `node:sqlite`).

### 1. Install dependensi & jalankan migrasi database

```bash
npm install
npm run migrate
```

Perintah `npm run migrate` menjalankan migrasi SQLite (`scripts/migrate.mjs`) secara idempoten pada `dev.db` (tabel `feedbacks`, `users`, `sessions`, `auth_attempts`, `schema_migrations`).

### 2. Registrasi akun baru lewat CLI (`npm run regis`)

**Mode interaktif aman (direkomendasikan):**

```bash
npm run regis
```

**Atau langsung lewat argumen CLI:**

```bash
npm run regis -- --username=frqnnugroho --password=PasswordKuat123
```

*(Atau dengan Node: `node scripts/register.mjs --username=frqnnugroho --password=PasswordKuat123`)*

### 3. Buat atau reset password akun utama (`frqnnugroho`) lewat CLI (`npm run setup`)

**Cara interaktif aman (direkomendasikan agar password tidak masuk history terminal):**

```bash
npm run setup
```

**Atau langsung lewat argumen CLI:**

```bash
npm run setup -- --password=PasswordKuat123
```

*(Atau langsung dengan Node: `node scripts/install.mjs --password=PasswordKuat123`)*

Jika ingin mengelola username lain:

```bash
node scripts/install.mjs --username=namauser --password=PasswordKuat123
```

**Syarat password:** minimal 10 karakter, mengandung huruf besar (`A-Z`), huruf kecil (`a-z`), dan angka (`0-9`). Saat password diperbarui lewat CLI, seluruh sesi lama milik akun tersebut otomatis dicabut.

### 4. Jalankan aplikasi

```bash
npm run dev
```

Buka `http://localhost:3000`, login dengan akun `frqnnugroho`, lalu isi API key BYOK Anda di panel pengaturan kiri.

---

## Catatan Keamanan

- **Registrasi Web Dihapus Total**: Halaman web hanya menampilkan form **Masuk** (menu Daftar dan route `/api/auth/register` sudah dihapus). Akun baru hanya dapat dibuat oleh pemilik server melalui `npm run regis`.
- **Rate Limiting & Anti-CSRF**: Login dibatasi maksimal 5 percobaan gagal per IP+username dan 15 per IP dalam 15 menit, serta memeriksa kesesuaian `Origin` dan `Host`.
- **Security Headers**: `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, dan `Content-Security-Policy` dikonfigurasi di `next.config.js`.
- **Lokasi Penyimpanan**:
  - `dev.db` (SQLite server): hanya menyimpan akun (`username`, `passwordHash` scrypt, `role`), hash token sesi, log percobaan login, dan umpan balik.
  - IndexedDB browser: menyimpan API key BYOK, pengaturan chat, dan riwayat percakapan Anda.

---

## Struktur Proyek

| Path | Peran |
| --- | --- |
| `scripts/migrate.mjs` | Migrasi skema SQLite berversi (`npm run migrate`) |
| `scripts/register.mjs` | CLI registrasi akun baru (`npm run regis`) |
| `scripts/install.mjs` | CLI installer & reset password akun utama (`npm run setup`) |
| `lib/auth.js` & `lib/auth-db.js` | Hashing `scrypt`, sesi `HttpOnly`, rate limiter SQLite |
| `lib/system-prompt.js` | Racikan `systemPrompt` adaptif bahasa |
| `lib/model-capabilities.js` | Deteksi context window, vision, & auto-trim riwayat |
| `lib/url-validation.js` | Normalisasi `baseUrl` & proteksi SSRF metadata |
| `lib/image-utils.js` | Kompresi & resize gambar di browser |
| `lib/persistence.js` | Simpan/muat konversasi & settings di IndexedDB (debounced) |
| `components/auth-gate.jsx` | Gerbang login sebelum masuk ke aplikasi |
| `components/chat-app.jsx` | UI chat utama, sidebar, komposer, & mode Call |
| `components/message-item.jsx` | Komponen bubble pesan (`React.memo`) + Salin/Ulangi |
| `components/markdown-content.jsx` | Renderer Markdown aman + tombol Salin kode + filter `<think>` |
| `app/api/auth/*` | Endpoint `/api/auth/me`, `login`, `logout` |
| `app/api/chat/route.js` | Proxy BYOK streaming SSE (terproteksi auth) |
| `app/api/models/route.js` | `POST /api/models` (API key via body, bukan query URL) |
| `app/api/tts/route.js` | `POST /api/tts` Google TTS proxy (terproteksi auth) |
