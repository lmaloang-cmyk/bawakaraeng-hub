# Setup Peta Offline PMTiles — Gunung Bawakaraeng

Aplikasi sudah siap membaca **1 file tunggal `bawakaraeng.pmtiles`** lewat `protomaps-leaflet.js` (lokal, tanpa CDN, bebas blokir `403` dari OpenStreetMap).

---

## 1. Potong Area Gunung Bawakaraeng (1× Saja)

Gunakan [`pmtiles` CLI](https://github.com/protomaps/go-pmtiles/releases) di komputer/laptop:

```bash
# Contoh mengambil area Bawakaraeng + Lembanna + Lembah Ramma + Sinjai
# Bounding box: minLng,minLat,maxLng,maxLat
pmtiles extract \
  https://build.protomaps.com/YYYYMMDD.pmtiles \
  bawakaraeng.pmtiles \
  --bbox=119.85,-5.40,120.00,-5.22 \
  --maxzoom=15
```

> Ganti `YYYYMMDD.pmtiles` dengan build harian terbaru di https://maps.protomaps.com/builds/.  
> Perkiraan ukuran file: **±5–25 MB** (cukup ringan untuk disimpan & diunduh di HP).

---

## 2. Upload File ke Hosting Statis (Gratis & Mendukung HTTP Range)

Pilih salah satu (jangan commit file `.pmtiles` ke repo GitHub):

- **Supabase Storage**:
  1. Buka Supabase → **Storage** → buat bucket publik bernama `maps`.
  2. Upload `bawakaraeng.pmtiles`.
  3. Salin **Public URL** (`https://<project>.supabase.co/storage/v1/object/public/maps/bawakaraeng.pmtiles`).
- **Cloudflare R2**:
  - Aktifkan Public Access & CORS `GET, HEAD` dengan header `Range`.

---

## 3. Aktifkan di Aplikasi

Ada **3 cara** (pilih sesuai kebutuhan):

1. **Permanen untuk semua pendaki** (disarankan setelah file ter-upload):
   - Buka `peta-fullscreen.html`, isi variabel `DEFAULT_PMTILES_URL` dengan URL publik tadi, lalu commit & push.
2. **Uji cepat lewat URL**:
   - Buka `/peta-fullscreen.html?map=offline&pmtiles=https://URL_ANDA/bawakaraeng.pmtiles`
3. **Langsung dari layar HP**:
   - Di halaman Peta Offline layar penuh, ketuk tombol **📦 Atur PMTiles** → tempel URL file `bawakaraeng.pmtiles`.
