# SAKTI GatePass — Sistem Perizinan Keluar Area Karyawan PT Pupuk Kujang Cikampek

Portal web responsif (Desktop & Mobile) berbasis **Next.js 16**, **React 19**, **TypeScript**, dan **Tailwind CSS v4** dengan backend API terintegrasi **PostgreSQL / Supabase** serta notifikasi **Telegram Bot**.

## Arsitektur Aplikasi

```text
Browser (React 19 + Tailwind CSS v4)
  ├─ KujangAuthOverlay (/api/users: login & OTP 6-digit + cookie httpOnly HMAC-SHA256)
  ├─ KaryawanWorkspace (pengajuan reguler, darurat, rombongan, QR pass, perpanjangan, bukti kedatangan)
  ├─ ApproverWorkspace (antrean persetujuan Atasan 1 & Plt Atasan 2, pengalihan, PIN darurat)
  ├─ SecurityWorkspace (verifikasi QR/NIP gerbang Pos 1-3, Scan Out, Tap In)
  └─ AdminWorkspace (monitoring headcount & trafik gerbang, audit trail, laporan K3 Excel/PDF BUMN, kelola KUJANG ID)
        │
        ▼
Next.js App Router API (/api/tickets, /api/tickets/update, /api/tickets/delete, /api/users, /api/notifications, /api/health, /api/telegram/webhook)
        │
        ▼
PostgreSQL / Supabase (pg connection pool + RLS)
```

## Struktur Direktori Utama

- `src/app/` — Entry point App Router (`layout.js`, `page.js`) serta Route Handlers REST API.
- `src/components/` — Antarmuka React terpadu per peran (`auth/`, `karyawan/`, `approver/`, `security/`, `admin/`, dan komponen `ui/` bersama).
- `src/hooks/` — Custom hooks sinkronisasi data portal (`useSharedPortalData`, `useKaryawanPortal`, `useApproverPortal`, `useSecurityPortal`, `useAdminPortal`).
- `src/services/` — Logika bisnis murni ber-TypeScript (`wibTime.ts`, `ticketRules.ts`, `validators.ts`, `authGuards.ts`, `karyawanHelpers.ts`, `approverHelpers.ts`, `securityHelpers.ts`, `adminHelpers.ts`).
- `src/lib/` — Utilitas infrastruktur (`db.js`, `session.js`, `password.js`, `clientSession.ts`, `lazyVendor.ts`, `telegram.js`, `formatters.js`).
- `database/` — Skema PostgreSQL dan data awal (`supabase_postgres_schema_and_seed.sql`).
- `tests/` — Unit test menggunakan `node:test` dengan TypeScript loader.

## Menjalankan Secara Lokal

1. Salin berkas konfigurasi environment:
   ```bash
   cp .env.example .env.local
   ```
   Sesuaikan `DATABASE_URL` (atau `DB_*`), `AUTH_SESSION_SECRET`, dan `APP_BASE_URL`.
2. Pasang dependensi:
   ```bash
   npm install
   ```
3. Jalankan skema database pada PostgreSQL / Supabase dari `database/supabase_postgres_schema_and_seed.sql`.
4. Jalankan server pengembangan:
   ```bash
   npm run dev
   ```
   Buka [http://localhost:3000](http://localhost:3000).

## Perintah Pengujian & Verifikasi

```bash
npm test          # Menjalankan seluruh unit test node:test
npm run type-check # Pemeriksaan TypeScript strict (tsc --noEmit)
npm run lint       # Pemeriksaan ESLint
npm run build      # Build produksi Next.js
```

## Catatan Lingkungan Produksi & Vercel

- Pastikan seluruh variabel pada [`.env.example`](.env.example) telah dikonfigurasi di dashboard hosting (terutama `AUTH_SESSION_SECRET` min. 32 karakter, `DATABASE_URL` dengan transaction pooler, serta `TELEGRAM_WEBHOOK_SECRET` jika webhook Telegram diaktifkan).
- Library berat (`qrcode`, `html5-qrcode`, `html2pdf.js`, `xlsx`) dimuat *on-demand* melalui `src/lib/lazyVendor.ts` hanya saat fitur QR/ekspor dibuka.
