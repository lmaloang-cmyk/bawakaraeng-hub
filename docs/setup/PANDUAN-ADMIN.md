# Panduan Singkat Admin — Pintu Angin (`bawakaraeng-hub`)

Panduan operasional 1 halaman untuk petugas/admin RCS.CBS (SOP Mode H).

---

## 1. Akses Dashboard Admin
1. Buka aplikasi → masuk memakai **akun Google yang terdaftar** di `ADMIN_EMAILS` (Vercel) atau tabel `app_admins` (Supabase).
2. Buka tab **Dashboard SOS / Admin**.
3. Pastikan akses tanpa login (mode **Incognito**) **ditolak** — bila tidak, segera laporkan ke developer.

---

## 2. Penanganan SOS & Responder
- **SOS Aktif**: periksa nama pendaki, koordinat, Plus Code, dan **profil medis** (hanya terlihat oleh admin).
- **Responder**: lihat daftar pendaki/relawan sekitar yang melapor beserta jaraknya ke titik SOS.
- **Kirim Instruksi**: gunakan kolom instruksi di dashboard untuk mengirim arahan serentak ke responder aktif.
- **Tutup SOS**: tekan **Tandai Selesai / Sudah Ditangani** *hanya setelah* korban terkonfirmasi aman oleh petugas/SAR.

---

## 3. Verifikasi SIMAKSI & Mutasi QRIS Manual (Donasi / Adopsi Pohon)
1. **SIMAKSI**: verifikasi kode `SMK-...` langsung dari menu verifikasi atau dashboard.
2. **QRIS / Transfer Manual** (`qris-gopay.png`):
   - **Jangan** langsung menyetujui hanya berdasarkan screenshot bukti transfer.
   - Cek **mutasi masuk** di aplikasi e-wallet/rekening resmi (cocokkan nominal, tanggal, dan nama pengirim).
   - Setelah dana terkonfirmasi masuk, baru ubah status menjadi **Disetujui / Terverifikasi**.

---

## 4. Pemeliharaan Rutin (Wajib Dicek)
- **Auto-Pause Supabase (Free Tier)**: proyek gratis otomatis terjeda jika tidak ada aktivitas selama **7 hari**. Buka dashboard Supabase minimal seminggu sekali atau pantau via endpoint diagnostik `/api/push-subscribe?diag=1`.
- **Radius SOS (`SOS_RADIUS_M`)**: default produksi **`20000` m (20 km)**. Atur di **Vercel → Settings → Environment Variables** lalu **Redeploy** bila perlu mode tes.
- **Status Deploy**: setiap push ke branch `main` otomatis deploy ke Vercel (cek di **GitHub Actions** atau **Vercel → Deployments**).
- **Aturan Update Repo**: hindari upload file lewat web GitHub (`Add files via upload`); gunakan `git add / commit / push` agar tidak muncul duplikat.
