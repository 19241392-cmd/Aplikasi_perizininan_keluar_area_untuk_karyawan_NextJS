# SAKTI GatePass — Sistem Perizinan Keluar Area Karyawan

Aplikasi web **Sistem Perizinan Keluar Area** untuk karyawan **PT Pupuk Kujang Cikampek**, dibangun menggunakan **Next.js (App Router)** dan **PostgreSQL / Supabase**.

- **Repository GitHub:** https://github.com/19241392-cmd/Aplikasi_perizininan_keluar_area_untuk_karyawan_NextJS
- **Hosting (Vercel):** *(tambahkan link URL Vercel Anda di sini)*

## Teknologi

- **Framework:** Next.js 16 (App Router) & React 19
- **Database:** PostgreSQL / Supabase (driver `pg` / `node-postgres` — mendukung DB online Supabase maupun PostgreSQL lokal)
- **Styling:** Tailwind CSS v4 & CSS kustom
- **Fitur tambahan:** QR Code (`qrcode`, `html5-qrcode`), Export PDF (`html2pdf`), Export Excel (`xlsx`), dan integrasi opsional Bot Telegram

---

## Cara Menjalankan di Local

### 1. Prasyarat
- **Node.js** versi `20.9+` (disarankan LTS via `nvm`)
- **Database PostgreSQL** — pilih salah satu:
  - **Supabase** (online, butuh internet), atau
  - **PostgreSQL lokal** (bisa berjalan 100% offline)

### 2. Install Dependency
```bash
npm install
```

### 3. Siapkan Database & Data Awal
Jalankan seluruh isi file SQL berikut pada **SQL Editor Supabase** atau **database PostgreSQL lokal**:
```
database/supabase_postgres_schema_and_seed.sql
```
File tersebut otomatis membuat semua tabel, indeks, sinkronisasi sequence, RLS (untuk keamanan Supabase Data API), serta data awal (pos jaga, akun demo, dan contoh tiket izin).

### 4. Konfigurasi Environment Variable
Salin `.env.example` menjadi `.env.local`:
```bash
cp .env.example .env.local
```
Kemudian isi `DATABASE_URL` pada `.env.local` sesuai database yang digunakan:
- **Supabase (Session Pooler):**
  ```env
  DATABASE_URL=postgresql://postgres.PROJECT_REF:PASSWORD_DB@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres
  ```
  *(Pastikan tanda kurung siku `[` dan `]` dihapus, dan karakter khusus pada password seperti `@`, `#`, `:`, `/` di-URL-encode.)*
- **PostgreSQL Lokal:**
  ```env
  DATABASE_URL=postgresql://postgres:password_lokal@127.0.0.1:5432/postgres
  ```

> **Catatan:** Jangan pernah mengunggah file `.env.local` ke GitHub. File `.env*` sudah diabaikan oleh `.gitignore` (kecuali `.env.example`).

### 5. Jalankan Server Development
```bash
npm run dev
```
Buka **http://localhost:3000** di browser.

### 6. Verifikasi Koneksi Database
Buka **http://localhost:3000/api/health** untuk memastikan status koneksi database aktif (`"success": true`) dan daftar tabel sudah tersedia.

---

## Akun Demo (dari Seed SQL)

Setelah mengimpor `database/supabase_postgres_schema_and_seed.sql`, akun berikut siap digunakan untuk pengujian:

| Peran | Username | NIP | Password Awal |
| --- | --- | --- | --- |
| Karyawan | `karyawan` | `PK-2024-8841` | `123` |
| Karyawan 2 | `karyawan2` | `PK-2024-8842` | `123` |
| Atasan 1 (Manager) | `atasan1` | `PK-2015-1002` | `123` |
| Atasan 2 (Supervisor / Plt) | `atasan2` | `PK-2012-0845` | `123` |
| Pos Jaga (Pos 1) | `posjaga` | `SEC-2018-042` | `123` |
| Admin Pengamanan & K3 | `admin` | `ADM-2016-019` | `123` |

*(Saat login pertama kali, password plain-text dari seed otomatis di-upgrade ke hash `scrypt` di database.)*

---

## Deployment (Vercel)

Atur Environment Variables berikut di **Vercel → Project Settings → Environment Variables**:
- `DATABASE_URL` *(wajib)*
- `AUTH_SESSION_SECRET` *(disarankan, string acak minimal 16 karakter)*
- `APP_BASE_URL` *(opsional, URL aplikasi Vercel)*
- `TELEGRAM_BOT_TOKEN` & `TELEGRAM_CHAT_ID` *(opsional, untuk notifikasi Bot Telegram)*

Setelah mengubah Environment Variables di Vercel, lakukan **Redeploy** agar konfigurasi baru aktif.
