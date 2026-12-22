# Panduan Konfigurasi Dual-Database (MySQL Lokal Laragon & Supabase Online)

Aplikasi Next.js ini mendukung dua jenis database secara bersamaan tanpa saling mengganggu melalui variabel `DB_CLIENT` di `.env.local` (atau Environment Variables di Vercel):

- `DB_CLIENT=mysql` → menggunakan **MySQL Lokal** (Laragon / phpMyAdmin).
- `DB_CLIENT=postgres` (atau mengisi `DATABASE_URL`) → menggunakan **PostgreSQL / Supabase** (online / Vercel).

---

## Opsi 1: Menjalankan Secara Lokal dengan MySQL (Laragon / phpMyAdmin)

### Langkah 1 — Jalankan MySQL di Laragon
1. Buka aplikasi **Laragon**, klik **Start All** (atau start service **MySQL** pada port `3306`).
2. Pastikan MySQL berjalan di `127.0.0.1:3306`.

### Langkah 2 — Import Skema & Data Awal di phpMyAdmin
1. Buka **phpMyAdmin** (`http://localhost/phpmyadmin`).
2. Masuk ke tab **Import** (atau **SQL**).
3. Pilih file `database/mysql_local_schema_and_seed.sql` lalu klik **Go / Kirim**.
4. Pastikan database `db_perizinan_kujang` beserta 9 tabel (`gates`, `notifications`, `ticket_arrival_proofs`, `ticket_extensions`, `ticket_members`, `ticket_soft_deletes`, `ticket_timeline`, `tickets`, `users`) sudah terbentuk.

### Langkah 3 — Atur `.env.local`
Salin `.env.example` menjadi `.env.local` di root proyek, lalu pastikan konfigurasinya menggunakan Mode A:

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

*(Pastikan `DATABASE_URL` tidak aktif/dikomentari jika ingin memakai MySQL lokal).*

### Langkah 4 — Install Dependensi & Jalankan Next.js
```cmd
npm install
npx next dev -H 0.0.0.0
```

### Langkah 5 — Verifikasi Koneksi
Buka `http://localhost:3000/api/health` di browser. Jika berhasil, respons akan menampilkan:
- `"success": true`
- `"provider": "MySQL Lokal (Laragon)"`
- Daftar 9 tabel di `db_perizinan_kujang`.

---

## Opsi 2: Menjalankan dengan Supabase Online (Vercel / Lokal)

Di **Vercel Dashboard → Settings → Environment Variables** (atau di `.env.local` jika ingin tes Supabase dari lokal):

```env
DB_CLIENT=postgres
DATABASE_URL=postgresql://postgres.<project-ref>:<password>@aws-0-ap-northeast-2.pooler.supabase.com:6543/postgres?sslmode=require
DB_SSL=true
```

*(Jika `DB_CLIENT` tidak diisi namun `DATABASE_URL` ada, sistem otomatis memilih `postgres` sehingga deployment Vercel yang sudah berjalan tetap aman).*
