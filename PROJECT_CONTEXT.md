# PROJECT_CONTEXT.md — Pintu Angin (`bawakaraeng-hub`)

Dokumen konteks proyek (SOP Jalur Penuh — Mode E) agar sesi pengembangan berikutnya tetap konsisten dan tidak merusak fitur yang sudah stabil.

- **Repositori**: https://github.com/lmaloang-cmyk/bawakaraeng-hub
- **Branch produksi**: `main` (auto-deploy ke Vercel via `.github/workflows/deploy.yml`)
- **Commit baseline**: `d416f78` (2027-01-01)
- **Service Worker aktif**: `bwk-v91-bugfix` (`sw.js`)
- **Prioritas perangkat**: **Mobile-first** (Android Chrome/Edge & iOS Safari, layar 360px+) dan **offline-first** (area minim sinyal).

---

## 1. Stack & Struktur Utama

- **Frontend**: HTML/CSS/JS statis tanpa build step (PWA, Leaflet lokal, WebRTC, Web Audio).
  - `index.html` — aplikasi utama (SPA)
  - `tracker.html` — halaman live / family tracking
  - `radio.html`, `radio-ptt.js`, `radio-qr.js` — Radio PTT Offline (walkie-talkie WebRTC via hotspot WiFi + QR pairing)
  - `peta-fullscreen.html`, `peta-data.js`, `map-files.js`, `map-offline.js` — peta jalur & offline GPX/KML/GeoJSON
  - `sos.js`, `ops.js`, `push.js`, `sos-pluscode.js`, `sos-context.js`, `sos-auth.js`, `sos-outbox.js`, `sos-relay.js`, `sos-ui.css` — modul SOS & Web Push
  - `PANDUAN.html`, `tim.html`, `dont-panic.html`, `offline.html`, `games/`
- **Backend**: Vercel Serverless Functions (`api/` + helper bersama `lib/`)
  - `api/operations.js` — SOS create/nearby/resolve/report/instructions, admin dashboard, check-in, verifikasi SIMAKSI
  - `api/sos-push.js` — gelombang Web Push SOS (fail-open pada tabel anti-dobel)
  - `api/push-subscribe.js` — simpan langganan push & endpoint diagnostik `?diag=1`
  - `api/tracking.js` — API Family Tracking
  - `api/bmkg.js`, `api/hotspot.js`, `api/ai.js`, `api/identify.js`, `api/species-search.js`
  - `lib/security.js` — CORS, rate limit, header keamanan API, verifikasi token Supabase
  - `lib/ops.js` — helper REST Supabase (`rest()`, `isAdmin()`, `requireUser()`, `distance()`)
- **Database**: Supabase (Postgres + Auth + RLS)
  - `supabase/migrations/` — migrasi bernomor (`001_family_tracking.sql`, `002_tracking_message.sql`)
  - `supabase/manual/` — skrip SQL ad-hoc
- **Pemeriksa kualitas**: `scripts/check-index.mjs`, `scripts/check-sos.mjs`, `scripts/check-encoding.mjs`

---

## 2. Daftar Tabel Supabase (dari skrip SQL di repo)

| Grup | Tabel |
| :--- | :--- |
| **SOS & Push** | `sos_alerts`, `sos_responders`, `sos_push_deliveries`, `push_subscriptions` |
| **Tracking & Jalur** | `tracking_sessions`, `tracking_positions`, `tracking_share_tokens`, `trail_checkins`, `hike_checkins` |
| **Komunitas & Donasi** | `adoption_requests`, `donasi`, `game_leaderboard` |
| **Akses & Moderasi** | `app_admins`, `user_blacklist` |
| **Tabel lain yang dirujuk API** | `simaksi` (verifikasi kode SIMAKSI di `api/operations.js`) |

> **Catatan operasional**: selalu simpan perubahan skema sebagai SQL di `supabase/migrations/` (hindari *schema drift*), dan ingat Supabase Free Tier bisa *auto-pause* jika tidak aktif 7 hari.

---

## 3. Fitur Stabil & File Kritis (Hati-hati Saat Mengubah)

- **Alur SOS & Push** (`api/operations.js`, `api/sos-push.js`, `sos.js`, `ops.js`, `push.js`):
  - Default radius produksi: **`20000` m (20 km)** di server & client (override via `SOS_RADIUS_M` di Vercel atau `window.BWK_SOS_RADIUS_M`).
  - `sos-nearby` **tidak boleh** membocorkan `device`/`client_id` publik (mengembalikan `mine: true` hanya bila cocok).
  - `sos-report` **wajib** login (`401` bila tanpa token).
  - `api/sos-push.js` bersifat **fail-open** terhadap kegagalan tabel `sos_push_deliveries`.
  - `window._sosRefreshPush` hanya didefinisikan di `push.js`.
- **Service Worker** (`sw.js`):
  - `ASSETS` (same-origin) dipisah dari `PRECACHE_TILES` (eksternal ArcGIS) agar pre-cache lokal tidak gagal.
  - Wajib tetap UTF-8 tanpa BOM.
- **Konfigurasi keamanan** (`vercel.json`, `lib/security.js`):
  - Header keamanan global aktif di `vercel.json`; `Permissions-Policy` mengizinkan `geolocation=(self), camera=(self), microphone=(self)`.
- **Transaksi**: hanya WhatsApp (`wa.me`) & QRIS manual (`qris-gopay.png`). Tidak ada payment gateway otomatis.

---

## 4. Environment Variables (Nama Saja — Tanpa Nilai Rahasia)

- **Aplikasi & Origin**: `APP_ORIGIN`, `ALLOWED_ORIGINS`
- **Supabase**: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE` (atau `SUPABASE_SERVICE_KEY`)
- **SOS**: `SOS_RADIUS_M` (opsional, default `20000`), `ADMIN_EMAILS`
- **Web Push**: `VAPID_PUBLIC`, `VAPID_PRIVATE`, `VAPID_SUBJECT`
- **AI**: `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_MODEL_FALLBACK`, `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL`, `AI2_API_KEY`, `AI2_BASE_URL`, `AI2_MODEL`
- **Data Eksternal**: `BMKG_ADM4`, `FIRMS_MAP_KEY`

---

## 5. Catatan Terbuka / Area Belum Tuntas

- Konfirmasi `DEFAULT_ADMINS` di `lib/ops.js:3` (`songkranveo@gmail.com` vs `songkrangveo@gmail.com`).
- Samakan/pastikan default `GEMINI_MODEL` antara `api/ai.js` dan `api/identify.js`.
- Uji manual **Radio PTT Offline** (WebRTC + audio) di 2 HP fisik & fallback scanner QR non-`BarcodeDetector`.
- Audit RLS langsung di dashboard Supabase live & uji halaman admin di mode Incognito.
- Uji UX mobile di layar 360px dan susun panduan admin 1 halaman khusus operasional.
- Rujukan riwayat audit: `docs/audit/TEMUAN-2027-01-01.md` & `docs/audit/FIX.md`.
