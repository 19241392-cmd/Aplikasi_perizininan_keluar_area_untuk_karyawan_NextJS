# SAKTI GatePass — Sistem Perizinan Keluar Area Karyawan

Aplikasi web **Sistem Perizinan Keluar Area** untuk karyawan **PT Pupuk Kujang Cikampek**, dibangun menggunakan **Next.js (App Router)** dengan dukungan **dual-database**: **PostgreSQL / Supabase** (online / Vercel) dan **MySQL Lokal** (Laragon / phpMyAdmin, offline).

- **Repository GitHub:** https://github.com/19241392-cmd/Aplikasi_perizininan_keluar_area_untuk_karyawan_NextJS
- **Hosting (Vercel):** *(isi URL deployment Vercel di sini)*
- **Panduan detail dual-database:** lihat [README_DATABASE.md](./README_DATABASE.md)

## Teknologi

- **Framework:** Next.js 16 (App Router) & React 19
- **Database:** PostgreSQL / Supabase (`pg`) **dan** MySQL Lokal (`mysql2`) — dipilih otomatis atau via `DB_CLIENT`
- **Styling:** Tailwind CSS v4 & CSS kustom
- **Fitur tambahan:** QR Code (`qrcode`, `html5-qrcode`), Export PDF (`html2pdf`), Export Excel (`xlsx`), dan integrasi opsional Bot Telegram

---

## Cara Menjalankan di Local

### 1. Prasyarat
- **Node.js** versi `20.9+` (disarankan LTS)
- **Database** — pilih salah satu:
  - **Opsi A — Supabase / PostgreSQL** (online, cocok jika ingin sinkron dengan Vercel)
  - **Opsi B — MySQL Lokal / Laragon / phpMyAdmin** (100% offline, tanpa internet)

### 2. Install Dependency
```bash
npm install
```

### 3. Siapkan Database & Data Awal
Pilih **satu** file SQL sesuai mode database yang dipakai:

- **Opsi A — Supabase / PostgreSQL:** jalankan seluruh isi file berikut di SQL Editor Supabase / PostgreSQL lokal:
  ```
  database/supabase_postgres_schema_and_seed.sql
  ```
- **Opsi B — MySQL Lokal (Laragon / phpMyAdmin):** import file berikut melalui phpMyAdmin (database `db_perizinan_kujang`):
  ```
  database/mysql_local_schema_and_seed.sql
  ```

Keduanya sudah membuat 9 tabel lengkap (`gates`, `notifications`, `ticket_arrival_proofs`, `ticket_extensions`, `ticket_members`, `ticket_soft_deletes`, `ticket_timeline`, `tickets`, `users`) beserta data awal (pos jaga, akun demo, dan contoh tiket izin).

### 4. Konfigurasi Environment Variable
Salin `.env.example` menjadi `.env.local`:
```bash
cp .env.example .env.local
```

Lalu aktifkan **salah satu** mode di `.env.local`:

- **Opsi A — Supabase / PostgreSQL:**
  ```env
  DB_CLIENT=postgres
  DATABASE_URL=postgresql://postgres.PROJECT_REF:PASSWORD_DB@aws-0-ap-northeast-2.pooler.supabase.com:5432/postgres?sslmode=require
  ```
  *(Hapus tanda kurung siku `[` dan `]` di sekitar password, dan URL-encode karakter khusus seperti `@`, `#`, `:`, `/` jika ada.)*

- **Opsi B — MySQL Lokal (Laragon / phpMyAdmin):**
  ```env
  DB_CLIENT=mysql
  DB_HOST=127.0.0.1
  DB_PORT=3306
  DB_USERNAME=root
  DB_PASSWORD=
  DB_DATABASE=db_perizinan_kujang
  DB_CHARSET=utf8mb4
  DB_TIMEZONE=+07:00
  ```
  *(Pastikan baris `DATABASE_URL` dikomentari/dihapus jika ingin memakai MySQL lokal.)*

> **Catatan:** Jangan pernah mengunggah file `.env.local` ke GitHub. File `.env*` sudah diabaikan oleh `.gitignore` (kecuali `.env.example`).

### 5. Jalankan Server Development
```bash
npm run dev
```
Buka **http://localhost:3000** di browser.

### 6. Verifikasi Koneksi Database
Buka **http://localhost:3000/api/health** untuk memastikan status koneksi database aktif (`"success": true`), provider sesuai (`PostgreSQL / Supabase` atau `MySQL Lokal (Laragon)`), dan 9 tabel sudah tersedia.

---

## Akun Demo (dari Seed SQL)

Setelah mengimpor salah satu file seed SQL di atas, akun berikut siap digunakan untuk pengujian:

| Peran | Username | NIP | Password Awal |
| --- | --- | --- | --- |
| Karyawan | `karyawan` | `PK-2024-8841` | `KujangDemo!2026` |
| Karyawan 2 | `karyawan2` | `PK-2024-8842` | `KujangDemo!2026` |
| Atasan 1 (Manager) | `atasan1` | `PK-2015-1002` | `KujangDemo!2026` |
| Atasan 2 (Supervisor / Plt) | `atasan2` | `PK-2012-0845` | `KujangDemo!2026` |
| Pos Jaga (Pos 1) | `posjaga` | `SEC-2018-042` | `KujangDemo!2026` |
| Admin Pengamanan & K3 | `admin` | `ADM-2016-019` | `KujangDemo!2026` |

*(Saat login pertama kali, password plain-text dari seed otomatis di-upgrade ke hash `scrypt` di database.)*

---

## Deployment (Vercel)

Atur Environment Variables berikut di **Vercel → Project Settings → Environment Variables**:
- `DB_CLIENT=postgres` *(opsional; otomatis terpilih jika `DATABASE_URL` terisi)*
- `DATABASE_URL` *(wajib)*
- `DB_SSL=true` *(opsional; otomatis aktif untuk URL Supabase)*
- `AUTH_SESSION_SECRET` *(disarankan, string acak minimal 16 karakter)*
- `APP_BASE_URL` *(opsional, URL aplikasi Vercel)*
- `TELEGRAM_BOT_TOKEN` & `TELEGRAM_CHAT_ID` *(opsional, untuk notifikasi Bot Telegram)*

Setelah mengubah Environment Variables di Vercel, lakukan **Redeploy** agar konfigurasi baru aktif.
