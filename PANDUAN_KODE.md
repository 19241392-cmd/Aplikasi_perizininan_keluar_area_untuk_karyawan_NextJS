# PANDUAN KODE — Sistem Perizinan Keluar Area Karyawan (SAKTI GatePass)

> **Catatan Pembaruan:** Panduan kode yang aktif dan terbaru sekarang berada **langsung di dalam file kode** melalui tag komentar `[PANDUAN:...]` (100% cakupan file `src/`). Gunakan **`Ctrl+Shift+F`** di editor untuk mencari `[PANDUAN:` atau kata kunci fitur (mis. `APPROVAL`, `AUDIT`, `DASHBOARD`, `LAPORAN`, `PENGAJUAN`, `RIWAYAT`, `SCAN-OUT`) agar langsung menuju ke baris kodenya tanpa mencari dua kali. Isi dokumen di bawah ini merupakan catatan arsip dari versi *legacy* sebelumnya (`public/legacy/js/**`).

Dokumen ini memetakan arsitektur, struktur direktori, indeks tag pencarian `[PANDUAN:...]`, alur proses bisnis utama, struktur elemen HTML di `src/lib/legacyBodyHtml.js`, serta arah pengembangan lanjutan pada proyek portal perizinan keluar area karyawan **PT Pupuk Kujang Cikampek**.

---

## 1. Gambaran Arsitektur

Sistem menerapkan arsitektur terintegrasi berbasis **Next.js App Router** yang menggabungkan lapisan autentikasi React, shell antarmuka multi-aktor (`desktop` dan `mobile`), API Route Handler, basis data PostgreSQL, serta layanan pesan Telegram.

```text
Browser (Desktop / Mobile)
  │
  ├─► KujangAuthOverlay (React: Pemilihan Metode, Kredensial, OTP)
  │        │
  │        ▼
  │   LegacyAppShell (src/components/LegacyAppShell.jsx)
  │        │  • Memeriksa sesi aktif (/api/users)
  │        │  • Merender struktur DOM (src/lib/legacyBodyHtml.js)
  │        │  • Memuat modul client secara sekuensial (public/legacy/js/**)
  │        ▼
  │   Modul Legacy Client (karyawan, approver, security, admin, mobile_*, syncApi)
  │        │  • Permintaan mutasi dan polling periodik (/perizinan/api/*.php)
  │        │  • Rewrite URL oleh next.config.mjs ke Route Handler /api/*
  ▼        ▼
Next.js App Router API (src/app/api/**)
  │  • Validasi sesi HMAC cookie (src/lib/session.js) dan hash scrypt (src/lib/password.js)
  │  • Transaksi SQL terparameter (src/lib/db.js)
  ├───────────────────────────────┐
  ▼                               ▼
PostgreSQL (Supabase)      Telegram Bot API
  (9 tabel utama)            • Notifikasi keluar & OTP (src/lib/telegram.js)
                             • Webhook penautan /start (api/telegram/webhook)
```

---

## 2. Struktur Folder dan Fungsi Tiap Folder Utama

| Folder | Fungsi Utama |
|---|---|
| `src/app/` | Root layout, halaman utama Next.js, metadata, serta konfigurasi inisialisasi tema antarmuka. |
| `src/app/api/` | Seluruh Route Handler backend (`/api/users`, `/api/tickets`, `/api/notifications`, `/api/health`, `/api/telegram/webhook`). |
| `src/components/` | Komponen React pembungkus aplikasi (`LegacyAppShell.jsx`), overlay login (`auth/KujangAuthOverlay.jsx`), dan toast (`ui/ToastContainer.jsx`). |
| `src/lib/` | Utilitas server dan bersama: koneksi PostgreSQL, sesi & OTP HMAC, verifikasi password, pemformat waktu WIB, notifikasi Telegram, serta string HTML shell. |
| `src/styles/` | Kumpulan stylesheet CSS untuk token tema, tampilan desktop seluruh peran, overlay login, antarmuka mobile, dan animasi. |
| `public/legacy/js/data/` | Modul data awal pengembangan serta mesin sinkronisasi dua arah (`syncApi.js`) antara state browser dan API server. |
| `public/legacy/js/modules/` | Modul fungsional client untuk desktop dan mobile (autentikasi, navigasi, karyawan, atasan, pos jaga, admin, modal, darurat, grafik, penjadwal, notifikasi, ekspor PDF). |
| `public/` | Aset gambar statis perusahaan serta pustaka pihak ketiga minified (`html2pdf`, `xlsx`, `html5-qrcode`, `qrcode`). |
| `database/` | Skema DDL 9 tabel PostgreSQL dan data awal untuk keperluan pengembangan serta pengujian alur. |

---

## 3. Indeks Tag

Seluruh tag `[PANDUAN:...]` dapat dicari langsung melalui fitur pencarian editor (`Ctrl+Shift+F`).

| Tag | Topik | File | Baris | Fungsi Utama |
|---|---|---|---|---|
| `PANDUAN:DATABASE-TABEL` | Master gerbang/pos jaga area pabrik (Pos 1, Pos 2, Pos 3). | `database/supabase_postgres_schema_and_seed.sql` | 7 | `gates` |
| `PANDUAN:DATABASE-TABEL` | Penyimpanan notifikasi lintas peran dan penerima per NIP beserta status baca. | `database/supabase_postgres_schema_and_seed.sql` | 17 | `notifications` |
| `PANDUAN:DATABASE-TABEL` | Penyimpanan foto bukti kedatangan karyawan di ruang kerja saat verifikasi atasan. | `database/supabase_postgres_schema_and_seed.sql` | 39 | `ticket_arrival_proofs` |
| `PANDUAN:DATABASE-TABEL` | Riwayat pengajuan dan keputusan perpanjangan waktu kembali karyawan. | `database/supabase_postgres_schema_and_seed.sql` | 50 | `ticket_extensions` |
| `PANDUAN:DATABASE-TABEL` | Daftar anggota tim pada pengajuan izin dinas rombongan beserta status keikutsertaan. | `database/supabase_postgres_schema_and_seed.sql` | 67 | `ticket_members` |
| `PANDUAN:DATABASE-TABEL` | Penanda penyembunyian riwayat tiket per aktor dan NIP tanpa menghapus baris tiket utama. | `database/supabase_postgres_schema_and_seed.sql` | 82 | `ticket_soft_deletes` |
| `PANDUAN:DATABASE-TABEL` | Kronologi peristiwa siklus hidup tiket untuk pelacakan dan audit trail. | `database/supabase_postgres_schema_and_seed.sql` | 94 | `ticket_timeline` |
| `PANDUAN:DATABASE-TABEL` | Tabel utama data pengajuan izin keluar area beserta persetujuan dan realisasi gerbang. | `database/supabase_postgres_schema_and_seed.sql` | 108 | `tickets` |
| `PANDUAN:DATABASE-TABEL` | Master data akun pengguna KUJANG ID, peran, atasan langsung, PIN darurat, dan chat ID Telegram. | `database/supabase_postgres_schema_and_seed.sql` | 164 | `users` |
| `PANDUAN:DATABASE-SEED` | Data awal untuk keperluan pengembangan dan pengujian alur pada tabel gates, users, tickets, dan timeline. | `database/supabase_postgres_schema_and_seed.sql` | 200 | `INSERT INTO gates (id, code, name, location, ` |
| `PANDUAN:ENTRY-POINT` | Konfigurasi Next.js mencakup allowedDevOrigins, pengaturan header cache /legacy/*, dan rewrite endpoint .php ke /api/*. | `next.config.mjs` | 2 | `nextConfig` |
| `PANDUAN:ENTRY-APP` | Inisialisasi utama aplikasi legacy saat DOMContentLoaded: filter, ekspor Excel/CSV, observer modal, pemulihan sesi, dan interval penjadwal. | `public/legacy/js/app.js` | 7 | `document.addEventListener('DOMContentLoaded',` |
| `PANDUAN:DATA-AKUN` | Data awal untuk keperluan pengembangan dan pengujian alur multi-aktor sebelum sinkronisasi database. | `public/legacy/js/data/authData.js` | 6 | `KUJANG_ACCOUNTS` |
| `PANDUAN:DATA-AKUN` | Mencari profil akun berdasarkan username, email, NIP, atau Kujang ID dari direktori aktif. | `public/legacy/js/data/authData.js` | 160 | `findKujangAccount` |
| `PANDUAN:SINKRON-API` | Mengambil daftar akun non-sensitif dari GET /api/users untuk memperbarui window.KUJANG_ACCOUNTS. | `public/legacy/js/data/authData.js` | 237 | `syncKujangAccountsFromDb` |
| `PANDUAN:ALUR-LANJUT` | Dilanjutkan ke: src/app/api/users/route.js -> GET | `public/legacy/js/data/authData.js` | 238 | `syncKujangAccountsFromDb` |
| `PANDUAN:DATA-AKTOR` | Kamus profil aktor standar per peran pada aplikasi client. | `public/legacy/js/data/mockData.js` | 32 | `ACTORS` |
| `PANDUAN:PENGAJUAN` | Data awal untuk keperluan pengembangan dan pengujian alur pada daftar tiket lokal. | `public/legacy/js/data/mockData.js` | 131 | `DEFAULT_TICKETS` |
| `PANDUAN:STATUS-TIKET` | Memuat daftar tiket dari localStorage dan melakukan normalisasi struktur data tiket serta lampiran. | `public/legacy/js/data/mockData.js` | 482 | `loadTickets` |
| `PANDUAN:DATA-PENGGUNA` | Data awal untuk keperluan pengembangan dan pengujian alur manajemen pengguna dan atasan. | `public/legacy/js/data/mockData.js` | 727 | `DEFAULT_USERS` |
| `PANDUAN:DATA-PENGGUNA` | Memuat daftar pengguna aktif dari localStorage serta menyaring akun yang berstatus terhapus. | `public/legacy/js/data/mockData.js` | 932 | `loadUsers` |
| `PANDUAN:PENGALIHAN-ATASAN` | Menentukan atasan langsung utama untuk seorang karyawan berdasarkan direktori pengguna aktif. | `public/legacy/js/data/mockData.js` | 1049 | `getPrimaryApprover` |
| `PANDUAN:DATA-AKTOR` | Menyinkronkan objek window.ACTORS dengan data terbaru dari direktori pengguna. | `public/legacy/js/data/mockData.js` | 1087 | `syncActorsFromUsers` |
| `PANDUAN:PENGALIHAN-ATASAN` | Mengambil daftar seluruh atasan berstatus aktif beserta status ketersediaan pengalihan harian. | `public/legacy/js/data/mockData.js` | 1267 | `getActiveApprovers` |
| `PANDUAN:SINKRON-API` | Menyimpan daftar tiket ke localStorage, memisahkan lampiran ke sessionStorage, dan memicu sinkronisasi API. | `public/legacy/js/data/mockData.js` | 1352 | `saveTickets` |
| `PANDUAN:FOTO-PROFIL` | Menentukan URL atau Data URL foto profil berdasarkan NIP, Kujang ID, atau nama pengguna. | `public/legacy/js/data/mockData.js` | 1463 | `getEmployeePhotoUrl` |
| `PANDUAN:SINKRON-API` | Menentukan base URL API yang di-rewrite oleh next.config.mjs ke Route Handler /api/*. | `public/legacy/js/data/syncApi.js` | 11 | `resolveApiBaseUrl` |
| `PANDUAN:SINKRON-API` | Menangani respons HTTP 401 dengan membersihkan sesi lokal dan menampilkan overlay login. | `public/legacy/js/data/syncApi.js` | 74 | `let isHandling401 = false;` |
| `PANDUAN:SINKRON-API` | Mengambil daftar tiket dan notifikasi terbaru dari GET /api/tickets dan /api/notifications, lalu menyegarkan tampilan aktif. | `public/legacy/js/data/syncApi.js` | 100 | `fetchTicketsFromMySQL` |
| `PANDUAN:ALUR-LANJUT` | Dilanjutkan ke: src/app/api/tickets/route.js -> GET | `public/legacy/js/data/syncApi.js` | 101 | `fetchTicketsFromMySQL` |
| `PANDUAN:SINKRON-API` | Mencegah re-render penuh ketika pengguna sedang mengisi formulir, membuka modal, atau memindai kamera. | `public/legacy/js/data/syncApi.js` | 325 | `isUserInteractingWithForm` |
| `PANDUAN:SINKRON-API` | Menyegarkan metrik dan komponen UI desktop maupun mobile secara terisolasi per aktor sambil menjaga posisi scroll. | `public/legacy/js/data/syncApi.js` | 370 | `refreshActiveViewSafely` |
| `PANDUAN:SINKRON-API` | Mengirim tiket baru atau perubahan tiket lokal ke POST /api/tickets dengan pengecekan hash per tiket. | `public/legacy/js/data/syncApi.js` | 427 | `pushTicketChangesToMySQL` |
| `PANDUAN:ALUR-LANJUT` | Dilanjutkan ke: src/app/api/tickets/route.js -> POST | `public/legacy/js/data/syncApi.js` | 428 | `pushTicketChangesToMySQL` |
| `PANDUAN:SINKRON-API` | Membungkus window.saveTickets agar setiap penyimpanan tiket otomatis menutup modal QR dan mengirim perubahan ke server. | `public/legacy/js/data/syncApi.js` | 587 | `initSaveTicketsHook` |
| `PANDUAN:SINKRON-API` | Menjalankan polling periodik (1,2 detik saat modal QR terbuka, 4 detik pada kondisi normal) selama tab aktif. | `public/legacy/js/data/syncApi.js` | 643 | `startBackgroundPolling` |
| `PANDUAN:ARSIP-TIKET` | Mengirim permintaan soft-delete riwayat tiket per aktor dan NIP ke POST /api/tickets/delete. | `public/legacy/js/data/syncApi.js` | 676 | `softDeleteTickets` |
| `PANDUAN:ALUR-LANJUT` | Dilanjutkan ke: src/app/api/tickets/delete/route.js -> POST | `public/legacy/js/data/syncApi.js` | 677 | `softDeleteTickets` |
| `PANDUAN:STATUS-TIKET` | Mengirim aksi siklus hidup tiket (approve, reject, scan_out, tap_in, perpanjangan) ke POST /api/tickets/update. | `public/legacy/js/data/syncApi.js` | 706 | `callUpdateTicket` |
| `PANDUAN:ALUR-LANJUT` | Dilanjutkan ke: src/app/api/tickets/update/route.js -> POST | `public/legacy/js/data/syncApi.js` | 707 | `callUpdateTicket` |
| `PANDUAN:DASHBOARD-ADMIN-DESKTOP` | Memperbarui indikator headcount personel di luar kawasan, statistik KPI, dan badge sidebar admin. | `public/legacy/js/modules/admin.js` | 164 | `updateAdminMetrics` |
| `PANDUAN:DASHBOARD-ADMIN-DESKTOP` | Merender halaman Monitoring Headcount Admin termasuk tabel muster roll, umpan aktivitas, pelacakan status, dan grafik. | `public/legacy/js/modules/admin.js` | 253 | `renderAdminDashboard` |
| `PANDUAN:AUDIT-TRAIL-DESKTOP` | Merender tabel Audit Trail & Investigasi dari seluruh kronologi tiket beserta filter dan paginasi. | `public/legacy/js/modules/admin.js` | 427 | `renderAdminAudit` |
| `PANDUAN:AUDIT-TRAIL-DESKTOP` | Menghapus satu catatan peristiwa timeline tiket atau menyembunyikan seluruh tiket dari tampilan audit. | `public/legacy/js/modules/admin.js` | 692 | `deleteAdminAuditLog` |
| `PANDUAN:LAPORAN-K3-DESKTOP` | Merender tabel Rekapitulasi Data tiket berstatus final untuk laporan bulanan Admin K3. | `public/legacy/js/modules/admin.js` | 893 | `renderAdminReports` |
| `PANDUAN:EKSPOR-DESKTOP` | Mengekspor rekapitulasi tiket terfilter ke format Excel (.xlsx) melalui SheetJS atau CSV. | `public/legacy/js/modules/admin.js` | 1009 | `exportAdminExcel` |
| `PANDUAN:KELOLA-USER-DESKTOP` | Menyimpan penambahan atau pembaruan akun pengguna ke penyimpanan lokal dan menyinkronkan ke POST /api/users. | `public/legacy/js/modules/admin.js` | 2467 | `saveAdminUserAccess` |
| `PANDUAN:ALUR-LANJUT` | Dilanjutkan ke: src/app/api/users/route.js -> POST (action: upsert_user) | `public/legacy/js/modules/admin.js` | 2468 | `saveAdminUserAccess` |
| `PANDUAN:KELOLA-USER-DESKTOP` | Mengaktifkan atau mencabut hak akses akun pengguna lalu menyinkronkan ke POST /api/users (action: toggle_status). | `public/legacy/js/modules/admin.js` | 2879 | `toggleUserAccess` |
| `PANDUAN:KELOLA-USER-DESKTOP` | Menghapus pengguna dari direktori dan mengirim permintaan hapus ke POST /api/users (action: delete_user). | `public/legacy/js/modules/admin.js` | 3052 | `deleteAdminUser` |
| `PANDUAN:KELOLA-USER-DESKTOP` | Merender tabel manajemen Hak Akses KUJANG ID beserta status aktif/dicabut dan tombol aksi. | `public/legacy/js/modules/admin.js` | 3271 | `renderAdminUsers` |
| `PANDUAN:DASHBOARD-ADMIN-DESKTOP` | Merender tabel pelacakan 7 status tiket secara langsung dengan filter pil status. | `public/legacy/js/modules/admin.js` | 3521 | `renderAdminStatusTracking` |
| `PANDUAN:DASHBOARD-ADMIN-DESKTOP` | Pengontrol utama sub-halaman Admin K3 (dashboard, audit, report, users). | `public/legacy/js/modules/admin.js` | 3723 | `renderAdminView` |
| `PANDUAN:DASHBOARD-ATASAN-DESKTOP` | Mengambil profil atasan peninjau aktif (Level 1 atau Level 2 / Plt) dari sesi atau direktori. | `public/legacy/js/modules/approver.js` | 18 | `getCurrentApproverActor` |
| `PANDUAN:APPROVAL-DESKTOP` | Menentukan apakah tiket ditugaskan ke atasan aktif dengan memperhitungkan riwayat pengalihan. | `public/legacy/js/modules/approver.js` | 60 | `isTicketAssignedToCurrentApprover` |
| `PANDUAN:PENGALIHAN-ATASAN-DESKTOP` | Mendeteksi tiket bawahan yang dialihkan ke atasan lain untuk pemantauan. | `public/legacy/js/modules/approver.js` | 98 | `isTicketReassignedFromCurrentApprover` |
| `PANDUAN:DASHBOARD-ATASAN-DESKTOP` | Menghitung dan memperbarui metrik antrean persetujuan serta badge sidebar dan bottom navigation. | `public/legacy/js/modules/approver.js` | 274 | `updateApproverMetrics` |
| `PANDUAN:DASHBOARD-ATASAN-DESKTOP` | Merender halaman dashboard atasan beserta ringkasan persetujuan dan grafik mingguan. | `public/legacy/js/modules/approver.js` | 366 | `renderApproverDashboard` |
| `PANDUAN:DASHBOARD-ATASAN-DESKTOP` | Pengontrol utama tampilan atasan (dashboard, antrean persetujuan, pelacakan, dan riwayat). | `public/legacy/js/modules/approver.js` | 1397 | `renderApproverView` |
| `PANDUAN:APPROVAL-DESKTOP` | Membuka modal konfirmasi persetujuan atau penolakan pengajuan izin keluar. | `public/legacy/js/modules/approver.js` | 1979 | `openApproveModal` |
| `PANDUAN:APPROVAL-DESKTOP` | Mengeksekusi persetujuan pengajuan izin dan mengirim pembaruan status ke server. | `public/legacy/js/modules/approver.js` | 2067 | `confirmApproveDecision` |
| `PANDUAN:ALUR-LANJUT` | Dilanjutkan ke: public/legacy/js/data/syncApi.js -> callUpdateTicket | `public/legacy/js/modules/approver.js` | 2068 | `confirmApproveDecision` |
| `PANDUAN:PERPANJANGAN-DESKTOP` | Menyetujui permohonan perpanjangan waktu kembali dan memperbarui batas jam kembali tiket. | `public/legacy/js/modules/approver.js` | 2472 | `approveExtensionRequest` |
| `PANDUAN:BUKTI-KEDATANGAN-DESKTOP` | Mengonfirmasi kehadiran fisik karyawan di area kerja sehingga tiket berstatus Selesai. | `public/legacy/js/modules/approver.js` | 2933 | `confirmArrivalByApprover` |
| `PANDUAN:BUKTI-KEDATANGAN-DESKTOP` | Membuka modal penolakan kedatangan agar karyawan mengunggah foto bukti di ruangan. | `public/legacy/js/modules/approver.js` | 3032 | `rejectArrivalByApprover` |
| `PANDUAN:GANTI-PIN-DESKTOP` | Membuka modal pengaturan dan reset PIN otorisasi darurat milik atasan. | `public/legacy/js/modules/approver.js` | 3311 | `openApproverPinModal` |
| `PANDUAN:PENGALIHAN-ATASAN-DESKTOP` | Mengaktifkan atau menonaktifkan penerimaan pengalihan persetujuan harian oleh atasan. | `public/legacy/js/modules/approver.js` | 3679 | `toggleApproverReassignOptOut` |
| `PANDUAN:SESSION-CLIENT` | Membaca profil pengguna aktif dari sessionStorage atau localStorage dan memeriksa status aksesnya. | `public/legacy/js/modules/auth.js` | 21 | `getKujangCurrentUser` |
| `PANDUAN:SESSION-CLIENT` | Menyimpan atau menghapus objek pengguna aktif pada sessionStorage dan localStorage. | `public/legacy/js/modules/auth.js` | 65 | `setKujangCurrentUser` |
| `PANDUAN:LOGIN-LEGACY` | Helper akses cepat akun berdasarkan peran dan NIP untuk keperluan pengembangan dan pengujian alur. | `public/legacy/js/modules/auth.js` | 159 | `kujangQuickLogin` |
| `PANDUAN:LOGIN-KE-DASHBOARD` | Mengarahkan sesi ke tampilan dashboard dan navigasi peran aktif pada modul desktop dan mobile. | `public/legacy/js/modules/auth.js` | 488 | `completeLogin` |
| `PANDUAN:ALUR-LANJUT` | Dilanjutkan ke: public/legacy/js/modules/navigation.js -> switchRole | `public/legacy/js/modules/auth.js` | 489 | `completeLogin` |
| `PANDUAN:LOGIN-KE-DASHBOARD` | Titik masuk dari overlay React setelah verifikasi OTP berhasil untuk memuat data dan dashboard. | `public/legacy/js/modules/auth.js` | 521 | `completeKujangLogin` |
| `PANDUAN:ALUR-DARI` | Dipanggil dari: src/components/LegacyAppShell.jsx -> handleReactLoginSuccess | `public/legacy/js/modules/auth.js` | 522 | `completeKujangLogin` |
| `PANDUAN:SESSION-LOGOUT` | Menghapus sesi browser, memanggil POST /api/users (action: logout), dan menampilkan ulang layar login. | `public/legacy/js/modules/auth.js` | 538 | `kujangLogout` |
| `PANDUAN:LOGIN-DEEPLINK` | Mendeteksi parameter URL (role, nip, nav) saat halaman dimuat serta menyinkronkan event storage antar tab. | `public/legacy/js/modules/auth.js` | 636 | `document.addEventListener('DOMContentLoaded',` |
| `PANDUAN:GRAFIK-KARYAWAN` | Merender grafik donat kategori pengajuan izin karyawan secara real-time. | `public/legacy/js/modules/charts.js` | 139 | `renderKaryawanDonutChart` |
| `PANDUAN:GRAFIK-ATASAN` | Merender grafik batang volume pengajuan izin tim pada dashboard atasan. | `public/legacy/js/modules/charts.js` | 867 | `renderApproverBarChart` |
| `PANDUAN:GRAFIK-TRAFIK-ADMIN` | Merender grafik tren keluar-masuk gerbang per jam pada dashboard admin. | `public/legacy/js/modules/charts.js` | 1014 | `renderAdminTrafficChart` |
| `PANDUAN:GRAFIK-DEPARTEMEN-ADMIN` | Merender peringkat volume izin per departemen pada dashboard admin. | `public/legacy/js/modules/charts.js` | 1294 | `renderAdminDeptChart` |
| `PANDUAN:IZIN-DARURAT-OTP` | Menghasilkan kode sandi/OTP darurat 6 digit untuk otorisasi cepat. | `public/legacy/js/modules/emergency.js` | 11 | `generateEmergencyPasscode` |
| `PANDUAN:IZIN-DARURAT-MODAL` | Membuka modal opsi pembukaan kunci QR izin darurat pada sisi karyawan. | `public/legacy/js/modules/emergency.js` | 17 | `openEmergencyUnlockModal` |
| `PANDUAN:IZIN-DARURAT-BUKA` | Memproses pembukaan kunci QR darurat dan mengubah status tiket menjadi Disetujui. | `public/legacy/js/modules/emergency.js` | 155 | `unlockEmergencyTicket` |
| `PANDUAN:IZIN-DARURAT-VERIFIKASI-OTP` | Memverifikasi kode OTP otorisasi darurat beserta batas percobaan. | `public/legacy/js/modules/emergency.js` | 323 | `verifyEmergencyPasscode` |
| `PANDUAN:IZIN-DARURAT-QR-KARYAWAN` | Merender QR permintaan otorisasi darurat di perangkat karyawan untuk dipindai atasan. | `public/legacy/js/modules/emergency.js` | 493 | `renderKaryawanEmergencyRequestQr` |
| `PANDUAN:IZIN-DARURAT-QR-ATASAN` | Memproses hasil pemindaian QR permintaan darurat oleh atasan untuk membuka izin. | `public/legacy/js/modules/emergency.js` | 540 | `handleApproverEmergencyQrDecoded` |
| `PANDUAN:IZIN-DARURAT-SCANNER` | Mengaktifkan kamera scanner QR pada perangkat atasan untuk otorisasi darurat langsung. | `public/legacy/js/modules/emergency.js` | 680 | `startApproverEmergencyQrScanner` |
| `PANDUAN:IZIN-DARURAT-PIN` | Memverifikasi PIN atasan pada tiket darurat dengan mekanisme penguncian jeda waktu saat salah berturut-turut. | `public/legacy/js/modules/emergency.js` | 1712 | `verifyAtasanPinForTicket` |
| `PANDUAN:EKSPOR-PDF-PREVIEW` | Membuka modal pratinjau laporan PDF lengkap dengan kop perusahaan dan daftar tiket. | `public/legacy/js/modules/export_pdf.js` | 135 | `openExportPdfModal` |
| `PANDUAN:EKSPOR-PDF-UNDUH` | Mengonversi elemen pratinjau laporan menjadi file PDF terunduh melalui html2pdf. | `public/legacy/js/modules/export_pdf.js` | 406 | `executeDirectDownloadPdf` |
| `PANDUAN:EKSPOR-PDF-CETAK` | Menjalankan dialog cetak browser untuk pratinjau laporan PDF. | `public/legacy/js/modules/export_pdf.js` | 506 | `executePrintExportPdf` |
| `PANDUAN:DASHBOARD-KARYAWAN-DESKTOP` | Mengambil profil karyawan aktif dari sesi KUJANG ID atau direktori pengguna lokal. | `public/legacy/js/modules/karyawan.js` | 18 | `getCurrentEmployeeActor` |
| `PANDUAN:ROMBONGAN-DESKTOP` | Menginisialisasi pencarian dan pemilihan rekan anggota tim dinas pada formulir reguler. | `public/legacy/js/modules/karyawan.js` | 131 | `initGroupDinasMembersForm` |
| `PANDUAN:PENGAJUAN-DESKTOP` | Membaca berkas surat perintah dinas sebagai Data URL untuk dilampirkan pada tiket. | `public/legacy/js/modules/karyawan.js` | 321 | `handleSuratPerintahUpload` |
| `PANDUAN:TAP-IN-DESKTOP` | Mencatat kepulangan karyawan di gerbang dan menyimpan status tiket ke server. | `public/legacy/js/modules/karyawan.js` | 430 | `executeTapInGate` |
| `PANDUAN:DOKUMEN-DESKTOP` | Membuka modal pratinjau dokumen surat perintah dinas dengan kontrol zoom. | `public/legacy/js/modules/karyawan.js` | 612 | `viewSuratPerintahDetail` |
| `PANDUAN:ROMBONGAN-DESKTOP` | Membatalkan keikutsertaan anggota atau inisiator pada pengajuan dinas bersama. | `public/legacy/js/modules/karyawan.js` | 898 | `cancelMemberParticipation` |
| `PANDUAN:DASHBOARD-KARYAWAN-DESKTOP` | Menghitung dan memperbarui metrik statistik bulanan serta badge pengajuan aktif karyawan. | `public/legacy/js/modules/karyawan.js` | 1008 | `updateKaryawanMetrics` |
| `PANDUAN:DASHBOARD-KARYAWAN-DESKTOP` | Merender halaman dashboard karyawan (banner sapaan, statistik, izin aktif, dan riwayat terbaru). | `public/legacy/js/modules/karyawan.js` | 1352 | `renderKaryawanDashboard` |
| `PANDUAN:PENGAJUAN-DESKTOP` | Mengalihkan tab formulir antara Izin Keluar Reguler dan Izin Darurat. | `public/legacy/js/modules/karyawan.js` | 1781 | `switchFullPermitTab` |
| `PANDUAN:PENGAJUAN-DESKTOP` | Merender halaman Pengajuan Saya (kartu tiket aktif atau formulir pengajuan baru). | `public/legacy/js/modules/karyawan.js` | 1868 | `renderPengajuanSayaView` |
| `PANDUAN:RIWAYAT-KARYAWAN-DESKTOP` | Merender halaman riwayat pengajuan karyawan dalam mode kartu atau tabel dengan paginasi. | `public/legacy/js/modules/karyawan.js` | 2188 | `renderRiwayatView` |
| `PANDUAN:ARSIP-TIKET-DESKTOP` | Melakukan soft-delete satu atau seluruh riwayat tiket milik karyawan dan menyinkronkan ke server. | `public/legacy/js/modules/karyawan.js` | 2791 | `deleteEmpTicket` |
| `PANDUAN:BUKTI-KEDATANGAN-DESKTOP` | Membuka modal kamera dan unggah foto bukti kedatangan karyawan dengan stempel waktu WIB. | `public/legacy/js/modules/karyawan.js` | 3570 | `openUploadArrivalProofModal` |
| `PANDUAN:BUKTI-KEDATANGAN-DESKTOP` | Mengirim foto bukti kedatangan terstempel waktu ke antrean verifikasi atasan. | `public/legacy/js/modules/karyawan.js` | 3896 | `submitArrivalProofToApprover` |
| `PANDUAN:ALUR-LANJUT` | Dilanjutkan ke: public/legacy/js/data/syncApi.js -> pushTicketChangesToMySQL | `public/legacy/js/modules/karyawan.js` | 3897 | `submitArrivalProofToApprover` |
| `PANDUAN:NAVIGASI-MOBILE` | Menginisialisasi router aplikasi mobile, membaca peran serta tab aktif, dan mendaftarkan hook pembaruan tampilan. | `public/legacy/js/modules/mobile_app.js` | 32 | `initMobileApp` |
| `PANDUAN:NAVIGASI-MOBILE` | Merender tampilan mobile sesuai peran aktif (karyawan, approver, security, admin, atau notifikasi). | `public/legacy/js/modules/mobile_app.js` | 314 | `renderActiveView` |
| `PANDUAN:DASHBOARD-ADMIN-MOBILE` | Merender halaman Admin K3 versi mobile (dashboard ringkas, log audit, dan daftar pengguna). | `public/legacy/js/modules/mobile_app.js` | 381 | `renderMobileAdmin` |
| `PANDUAN:NAVIGASI-MOBILE` | Berpindah tab pada antarmuka mobile dan menghentikan kamera scanner jika meninggalkan tab pemindai. | `public/legacy/js/modules/mobile_app.js` | 559 | `mobileSwitchTab` |
| `PANDUAN:ARSIP-TIKET-MOBILE` | Menghapus atau menyembunyikan satu atau seluruh riwayat tiket pada tampilan mobile per aktor. | `public/legacy/js/modules/mobile_app.js` | 1181 | `mobileClearRiwayat` |
| `PANDUAN:DASHBOARD-ATASAN-MOBILE` | Mengambil profil atasan aktif pada tampilan mobile untuk Level 1 dan Level 2. | `public/legacy/js/modules/mobile_atasan.js` | 59 | `getActiveApprover` |
| `PANDUAN:DASHBOARD-ATASAN-MOBILE` | Pengontrol utama navigasi mobile atasan (dashboard, antrean, tim, riwayat, detail). | `public/legacy/js/modules/mobile_atasan.js` | 357 | `renderMobileAtasan` |
| `PANDUAN:ALUR-DARI` | Dipanggil dari: public/legacy/js/modules/mobile_app.js -> renderActiveView | `public/legacy/js/modules/mobile_atasan.js` | 358 | `renderMobileAtasan` |
| `PANDUAN:DASHBOARD-ATASAN-MOBILE` | Merender halaman dashboard mobile atasan beserta kartu ringkasan dan grafik mingguan. | `public/legacy/js/modules/mobile_atasan.js` | 390 | `renderAtasanDashboard` |
| `PANDUAN:APPROVAL-MOBILE` | Merender tab antrean persetujuan baru, darurat, dan permohonan perpanjangan di mobile. | `public/legacy/js/modules/mobile_atasan.js` | 1286 | `renderAtasanAntrean` |
| `PANDUAN:APPROVAL-MOBILE` | Membuka action sheet persetujuan izin atau otorisasi darurat versi mobile. | `public/legacy/js/modules/mobile_atasan.js` | 3331 | `mobileOpenAtasanApproveModal` |
| `PANDUAN:APPROVAL-MOBILE` | Mengeksekusi keputusan setuju atau tolak izin dari tampilan mobile atasan dan menyinkronkan ke API. | `public/legacy/js/modules/mobile_atasan.js` | 3530 | `mobileAtasanExecuteDecision` |
| `PANDUAN:ALUR-LANJUT` | Dilanjutkan ke: public/legacy/js/data/syncApi.js -> callUpdateTicket | `public/legacy/js/modules/mobile_atasan.js` | 3531 | `mobileAtasanExecuteDecision` |
| `PANDUAN:PERPANJANGAN-MOBILE` | Memproses persetujuan atau penolakan perpanjangan waktu pada tampilan mobile atasan. | `public/legacy/js/modules/mobile_atasan.js` | 3771 | `mobileAtasanExecuteExtension` |
| `PANDUAN:BUKTI-KEDATANGAN-MOBILE` | Mengonfirmasi kedatangan fisik karyawan pada tampilan mobile atasan. | `public/legacy/js/modules/mobile_atasan.js` | 4224 | `mobileAtasanConfirmArrival` |
| `PANDUAN:GANTI-PIN-MOBILE` | Membuka sheet pengaturan dan reset PIN otorisasi darurat pada tampilan mobile atasan. | `public/legacy/js/modules/mobile_atasan.js` | 4397 | `mobileOpenAtasanPinSheet` |
| `PANDUAN:DASHBOARD-KARYAWAN-MOBILE` | Pengontrol utama tampilan mobile karyawan untuk tab dashboard, pengajuan, riwayat, dan formulir. | `public/legacy/js/modules/mobile_karyawan.js` | 237 | `renderMobileKaryawan` |
| `PANDUAN:ALUR-DARI` | Dipanggil dari: public/legacy/js/modules/mobile_app.js -> renderActiveView | `public/legacy/js/modules/mobile_karyawan.js` | 238 | `renderMobileKaryawan` |
| `PANDUAN:DASHBOARD-KARYAWAN-MOBILE` | Merender halaman utama mobile karyawan berisi kartu profil, ringkasan, chart donat, dan izin aktif. | `public/legacy/js/modules/mobile_karyawan.js` | 281 | `renderDashboard` |
| `PANDUAN:PENGAJUAN-MOBILE` | Merender tab Pengajuan Saya pada tampilan mobile (tiket aktif beserta timeline atau tombol buat pengajuan). | `public/legacy/js/modules/mobile_karyawan.js` | 579 | `renderPengajuan` |
| `PANDUAN:PENGAJUAN-MOBILE` | Menyimpan pengajuan baru atau pembaruan tiket dari modal mobile ke penyimpanan dan server. | `public/legacy/js/modules/mobile_karyawan.js` | 3739 | `mobileExecuteSubmitPermit` |
| `PANDUAN:ALUR-LANJUT` | Dilanjutkan ke: public/legacy/js/data/syncApi.js -> pushTicketChangesToMySQL | `public/legacy/js/modules/mobile_karyawan.js` | 3740 | `mobileExecuteSubmitPermit` |
| `PANDUAN:TAP-IN-MOBILE` | Menjalankan aksi Tap In kepulangan dari tampilan mobile karyawan dan mengirim pembaruan status. | `public/legacy/js/modules/mobile_karyawan.js` | 4131 | `mobileExecuteTapIn` |
| `PANDUAN:QR-MOBILE` | Memantau perubahan status tiket secara berkala untuk menutup sheet QR otomatis setelah Scan Out. | `public/legacy/js/modules/mobile_karyawan.js` | 4566 | `startQrScanOutWatcher` |
| `PANDUAN:QR-MOBILE` | Menampilkan modal QR izin keluar versi mobile dengan payload identitas tiket. | `public/legacy/js/modules/mobile_karyawan.js` | 4619 | `mobileOpenQrModal` |
| `PANDUAN:PERPANJANGAN-MOBILE` | Membuka sheet pengajuan perpanjangan waktu kembali pada tampilan mobile karyawan. | `public/legacy/js/modules/mobile_karyawan.js` | 5138 | `mobileOpenPerpanjanganModal` |
| `PANDUAN:DASHBOARD-SECURITY-MOBILE` | Pengontrol utama navigasi Pos Jaga versi mobile (dashboard, scanner, pelacakan, riwayat). | `public/legacy/js/modules/mobile_security.js` | 324 | `renderMobileSecurity` |
| `PANDUAN:ALUR-DARI` | Dipanggil dari: public/legacy/js/modules/mobile_app.js -> renderActiveView | `public/legacy/js/modules/mobile_security.js` | 325 | `renderMobileSecurity` |
| `PANDUAN:DASHBOARD-SECURITY-MOBILE` | Merender halaman dashboard Pos Jaga versi mobile berisi ringkasan gerbang dan karyawan di luar. | `public/legacy/js/modules/mobile_security.js` | 361 | `renderSecurityDashboard` |
| `PANDUAN:SCANNER-QR-MOBILE` | Merender halaman pemindai QR kamera dan input manual kode tiket pada Pos Jaga mobile. | `public/legacy/js/modules/mobile_security.js` | 525 | `renderSecurityScanner` |
| `PANDUAN:SCAN-OUT-MOBILE` | Memproses Scan Out gerbang langsung dari tampilan Pos Jaga mobile dan mengirim pembaruan status. | `public/legacy/js/modules/mobile_security.js` | 1565 | `mobileSecurityDirectScanOut` |
| `PANDUAN:TAP-IN-MOBILE` | Memproses Tap In kepulangan karyawan di gerbang dari tampilan Pos Jaga mobile. | `public/legacy/js/modules/mobile_security.js` | 1737 | `mobileSecurityDirectScanIn` |
| `PANDUAN:SCANNER-QR-MOBILE` | Menjalankan kamera pemindai QR Html5Qrcode pada tampilan Pos Jaga mobile. | `public/legacy/js/modules/mobile_security.js` | 1924 | `mobileStartCameraScanner` |
| `PANDUAN:QR-MODAL` | Membuka modal Digital Pass berisi QR code tiket izin dan tombol perpanjangan/darurat. | `public/legacy/js/modules/modals.js` | 1638 | `openDigitalPassModal` |
| `PANDUAN:TIKET-DETAIL` | Membuka modal detail tiket lengkap beserta tab informasi dan timeline riwayat. | `public/legacy/js/modules/modals.js` | 1880 | `openTicketDetail` |
| `PANDUAN:PEMBATALAN-MODAL` | Membuka modal pembatalan pengajuan izin sebelum karyawan keluar area. | `public/legacy/js/modules/modals.js` | 3201 | `openCancelModal` |
| `PANDUAN:IZIN-DARURAT-TRIGGER` | Menangani pembukaan alur izin darurat dari tombol aksi cepat karyawan. | `public/legacy/js/modules/modals.js` | 3403 | `handleOpenEmergency` |
| `PANDUAN:PERPANJANGAN-MODAL` | Membuka modal pengajuan perpanjangan durasi keluar area beserta alasan dan estimasi kembali. | `public/legacy/js/modules/modals.js` | 5197 | `openExtendDurationModal` |
| `PANDUAN:ANIMASI-VIEW` | Memicu animasi transisi masuk pada elemen halaman atau tab aktif. | `public/legacy/js/modules/motion.js` | 12 | `triggerViewEnter` |
| `PANDUAN:ANIMASI-OBSERVER` | Mengamati perubahan DOM untuk animasi modal dan jumlah counter dashboard secara otomatis. | `public/legacy/js/modules/motion.js` | 93 | `initMotionObservers` |
| `PANDUAN:JAM-SISTEM` | Memperbarui tampilan jam dan tanggal real-time pada header aplikasi. | `public/legacy/js/modules/navigation.js` | 17 | `updateClock` |
| `PANDUAN:NAVIGASI-KARYAWAN` | Mengatur perpindahan tab menu dan tampilan halaman pada dashboard karyawan desktop. | `public/legacy/js/modules/navigation.js` | 88 | `setKaryawanNav` |
| `PANDUAN:NAVIGASI-ATASAN` | Mengatur perpindahan tab menu dan tampilan halaman pada dashboard atasan desktop. | `public/legacy/js/modules/navigation.js` | 140 | `setApproverNav` |
| `PANDUAN:NAVIGASI-SECURITY` | Mengatur perpindahan tab menu dan tampilan halaman pada dashboard pos jaga desktop. | `public/legacy/js/modules/navigation.js` | 216 | `setSecurityNav` |
| `PANDUAN:NAVIGASI-ADMIN` | Mengatur perpindahan tab menu dan tampilan halaman pada dashboard admin desktop. | `public/legacy/js/modules/navigation.js` | 276 | `setAdminNav` |
| `PANDUAN:ROLE-SWITCH` | Mengaktifkan tampilan role pengguna (karyawan, approver, security, admin) setelah login atau perpindahan akun. | `public/legacy/js/modules/navigation.js` | 425 | `switchRole` |
| `PANDUAN:ALUR-DARI` | Dipanggil dari: public/legacy/js/modules/auth.js -> processDeepLinkParams dan applyLoginSession | `public/legacy/js/modules/navigation.js` | 426 | `switchRole` |
| `PANDUAN:NOTIFIKASI-BUAT` | Membuat entri notifikasi baru secara lokal sekaligus mengirim ke POST /api/notifications dan Telegram. | `public/legacy/js/modules/notifications.js` | 187 | `createNotification` |
| `PANDUAN:ALUR-LANJUT` | Dilanjutkan ke: src/app/api/notifications/route.js -> POST | `public/legacy/js/modules/notifications.js` | 188 | `createNotification` |
| `PANDUAN:NOTIFIKASI-SINKRON` | Menggabungkan daftar notifikasi dari server dengan state notifikasi lokal. | `public/legacy/js/modules/notifications.js` | 335 | `mergeServerNotifications` |
| `PANDUAN:NOTIFIKASI-FILTER` | Memeriksa relevansi notifikasi terhadap role dan identitas pengguna aktif. | `public/legacy/js/modules/notifications.js` | 408 | `isNotificationForUser` |
| `PANDUAN:NOTIFIKASI-DROPDOWN` | Membuka atau menutup panel dropdown notifikasi pada header desktop. | `public/legacy/js/modules/notifications.js` | 1218 | `toggleDesktopNotifDropdown` |
| `PANDUAN:NOTIFIKASI-HALAMAN` | Merender daftar notifikasi lengkap beserta tab filter pada tampilan desktop. | `public/legacy/js/modules/notifications.js` | 1284 | `renderDesktopFullNotifikasiPage` |
| `PANDUAN:TIKET-AKTIF` | Mengambil satu tiket izin aktif terbaru milik pengguna yang tidak berstatus selesai atau dibatalkan. | `public/legacy/js/modules/scheduler.js` | 92 | `getActiveTicket` |
| `PANDUAN:PENJADWAL-STATUS` | Penjadwal berkala yang memeriksa keterlambatan kembali (overdue) dan masa berlaku tiket kedaluwarsa. | `public/legacy/js/modules/scheduler.js` | 155 | `checkOverdueAndExpiredTickets` |
| `PANDUAN:DASHBOARD-SECURITY-DESKTOP` | Memperbarui metrik ringkasan Pos Jaga (sedang di luar, siap keluar, scan out, tap in). | `public/legacy/js/modules/security.js` | 274 | `updateSecurityMetrics` |
| `PANDUAN:DASHBOARD-SECURITY-DESKTOP` | Merender halaman dashboard Pos Jaga beserta daftar karyawan di luar area dan aktivitas gerbang. | `public/legacy/js/modules/security.js` | 298 | `renderSecurityDashboard` |
| `PANDUAN:DASHBOARD-SECURITY-DESKTOP` | Pengontrol utama tampilan Pos Jaga desktop (dashboard, scanner, pelacakan, dan riwayat). | `public/legacy/js/modules/security.js` | 852 | `renderSecurityView` |
| `PANDUAN:SCAN-OUT-DESKTOP` | Memverifikasi nomor tiket atau hasil scan QR dan membuka rincian tiket untuk konfirmasi gerbang. | `public/legacy/js/modules/security.js` | 1258 | `executeVerification` |
| `PANDUAN:SCAN-OUT-DESKTOP` | Mencatat Scan Out keluar gerbang, mengubah status tiket menjadi Sedang di Luar atau Selesai, dan menutup modal QR. | `public/legacy/js/modules/security.js` | 1321 | `executeScanOut` |
| `PANDUAN:ALUR-LANJUT` | Dilanjutkan ke: public/legacy/js/data/syncApi.js -> pushTicketChangesToMySQL | `public/legacy/js/modules/security.js` | 1322 | `executeScanOut` |
| `PANDUAN:TAP-IN-DESKTOP` | Memproses Tap In kepulangan karyawan di Pos Jaga beserta status keterlambatan dan verifikasi atasan bila perlu. | `public/legacy/js/modules/security.js` | 1530 | `executeScanIn` |
| `PANDUAN:SCANNER-QR-DESKTOP` | Mengaktifkan kamera perangkat melalui Html5Qrcode untuk memindai QR tiket di terminal Pos Jaga. | `public/legacy/js/modules/security.js` | 1728 | `startCameraScanner` |
| `PANDUAN:SCANNER-QR-DESKTOP` | Memproses teks hasil pemindaian QR kamera atau unggahan berkas dan meneruskannya ke executeVerification. | `public/legacy/js/modules/security.js` | 1862 | `handleCameraQrSuccess` |
| `PANDUAN:STATUS-PILL` | Menghasilkan badge HTML status tiket (menunggu, disetujui, di luar area, terlambat, selesai). | `public/legacy/js/modules/ui.js` | 40 | `getStatusPill` |
| `PANDUAN:UI-TOAST` | Menampilkan notifikasi toast di sisi klien dan meneruskan ke ToastContainer React bila tersedia. | `public/legacy/js/modules/ui.js` | 205 | `showToast` |
| `PANDUAN:HEALTH-API` | Endpoint GET /api/health untuk memeriksa status koneksi PostgreSQL dan kesiapan environment aplikasi. | `src/app/api/health/route.js` | 6 | `GET` |
| `PANDUAN:ALUR-LANJUT` | Dilanjutkan ke: src/lib/db.js -> testDbConnection | `src/app/api/health/route.js` | 7 | `GET` |
| `PANDUAN:NOTIFIKASI` | Mengambil daftar notifikasi dari tabel notifications berdasarkan role dan nip penerima. | `src/app/api/notifications/route.js` | 8 | `GET` |
| `PANDUAN:NOTIFIKASI` | Mengelola penandaan dibaca, pembuatan notifikasi baru plus Telegram, serta penghapusan notifikasi. | `src/app/api/notifications/route.js` | 60 | `POST` |
| `PANDUAN:WEBHOOK-TELEGRAM` | Memvalidasi header X-Telegram-Bot-Api-Secret-Token dan menyaring HTML sebelum membalas pesan Telegram. | `src/app/api/telegram/webhook/route.js` | 32 | `escapeTelegramHtml` |
| `PANDUAN:WEBHOOK-TELEGRAM` | Endpoint POST webhook Telegram untuk menautkan akun via perintah /start dan NIP/username. | `src/app/api/telegram/webhook/route.js` | 52 | `POST` |
| `PANDUAN:ARSIP-TIKET` | Endpoint POST /api/tickets/delete untuk soft-delete riwayat per aktor atau penghapusan permanen oleh admin. | `src/app/api/tickets/delete/route.js` | 7 | `POST` |
| `PANDUAN:ALUR-DARI` | Dipanggil dari: public/legacy/js/data/syncApi.js -> softDeleteTickets | `src/app/api/tickets/delete/route.js` | 8 | `POST` |
| `PANDUAN:SINKRON-API` | Mengambil seluruh tiket beserta timeline, anggota rombongan, perpanjangan, bukti kedatangan, dan soft-delete. | `src/app/api/tickets/route.js` | 16 | `GET` |
| `PANDUAN:ALUR-DARI` | Dipanggil dari: public/legacy/js/data/syncApi.js -> fetchTicketsFromMySQL | `src/app/api/tickets/route.js` | 17 | `GET` |
| `PANDUAN:PENGAJUAN` | Menyimpan tiket baru atau menyinkronkan pembaruan tiket beserta anggota rombongan, timeline, dan notifikasi atasan. | `src/app/api/tickets/route.js` | 284 | `POST` |
| `PANDUAN:ALUR-DARI` | Dipanggil dari: public/legacy/js/data/syncApi.js -> pushTicketChangesToMySQL | `src/app/api/tickets/route.js` | 285 | `POST` |
| `PANDUAN:ROMBONGAN` | Menyimpan atau memperbarui daftar anggota tim dinas pada tabel ticket_members. | `src/app/api/tickets/route.js` | 520 | `if (isGroupDinas && Array.isArray(input.membe` |
| `PANDUAN:TIMELINE` | Menyinkronkan catatan kronologi aktivitas tiket ke tabel ticket_timeline. | `src/app/api/tickets/route.js` | 546 | `currentTimeDisplay` |
| `PANDUAN:PENGAJUAN-KE-ATASAN` | Membuat notifikasi database dan mengirim pesan Telegram ke atasan untuk tiket baru. | `src/app/api/tickets/route.js` | 581 | `isFinalStatus` |
| `PANDUAN:ALUR-LANJUT` | Dilanjutkan ke: src/lib/telegram.js -> sendTelegramNotification | `src/app/api/tickets/route.js` | 582 | `isFinalStatus` |
| `PANDUAN:BUKTI-KEDATANGAN` | Menyimpan foto bukti kedatangan beserta metadata pengunggah ke tabel ticket_arrival_proofs. | `src/app/api/tickets/route.js` | 719 | `if (input.arrivalProofPhoto) {` |
| `PANDUAN:STATUS-TIKET` | Endpoint POST /api/tickets/update untuk memproses transisi status tiket secara transaksional di PostgreSQL. | `src/app/api/tickets/update/route.js` | 13 | `POST` |
| `PANDUAN:ALUR-DARI` | Dipanggil dari: public/legacy/js/data/syncApi.js -> callUpdateTicket | `src/app/api/tickets/update/route.js` | 14 | `POST` |
| `PANDUAN:APPROVAL` | Menyetujui pengajuan izin, mencatat timeline, dan mengirim notifikasi ke karyawan via DB dan Telegram. | `src/app/api/tickets/update/route.js` | 70 | `approve` |
| `PANDUAN:APPROVAL` | Menolak pengajuan izin beserta alasan penolakan dan mengirim notifikasi prioritas tinggi ke karyawan. | `src/app/api/tickets/update/route.js` | 110 | `reject` |
| `PANDUAN:PEMBATALAN` | Membatalkan pengajuan izin dan mencatat alasan pembatalan ke timeline tiket. | `src/app/api/tickets/update/route.js` | 148 | `cancel` |
| `PANDUAN:SCAN-OUT` | Memvalidasi status Disetujui dan mencatat waktu serta gerbang keluar oleh petugas Pos Jaga. | `src/app/api/tickets/update/route.js` | 164 | `scan_out` |
| `PANDUAN:TAP-IN` | Mencatat kepulangan karyawan di gerbang, menghitung status keterlambatan, dan menyelesaikan tiket. | `src/app/api/tickets/update/route.js` | 210 | `tap_in` |
| `PANDUAN:PERPANJANGAN` | Mencatat permohonan perpanjangan waktu kembali di tabel ticket_extensions dan memberi tahu atasan. | `src/app/api/tickets/update/route.js` | 268 | `request_extension` |
| `PANDUAN:PERPANJANGAN` | Menyetujui perpanjangan waktu kembali dan memperbarui kolom estimated_return pada tabel tickets. | `src/app/api/tickets/update/route.js` | 311 | `approve_extension` |
| `PANDUAN:PERPANJANGAN` | Menolak permohonan perpanjangan waktu kembali dan mengirim catatan ke karyawan. | `src/app/api/tickets/update/route.js` | 349 | `reject_extension` |
| `PANDUAN:ROMBONGAN` | Mengubah status keikutsertaan anggota tim dinas menjadi batal pada tabel ticket_members. | `src/app/api/tickets/update/route.js` | 395 | `cancel_member` |
| `PANDUAN:LOGIN-API` | Menyusun objek profil sesi pengguna yang dikirim ke client tanpa menyertakan kolom password. | `src/app/api/users/route.js` | 23 | `buildUserSession` |
| `PANDUAN:OTP-API` | Membuat kode OTP 6 digit acak, mengirimkannya ke Telegram pengguna bila tertaut, dan menyetel cookie tantangan OTP. | `src/app/api/users/route.js` | 49 | `issueOtpResponse` |
| `PANDUAN:ALUR-LANJUT` | Dilanjutkan ke: src/lib/telegram.js -> sendTelegramNotification | `src/app/api/users/route.js` | 50 | `issueOtpResponse` |
| `PANDUAN:KELOLA-USER` | Mengambil daftar master pengguna dari tabel users PostgreSQL berdasarkan filter roleKey atau status. | `src/app/api/users/route.js` | 122 | `GET` |
| `PANDUAN:LOGIN-API` | Endpoint POST /api/users untuk autentikasi, OTP, manajemen akun Admin, tautan Telegram, dan PIN atasan. | `src/app/api/users/route.js` | 183 | `POST` |
| `PANDUAN:LOGIN-API` | Memverifikasi username/NIP/email dan password terhadap database lalu menerbitkan tantangan OTP. | `src/app/api/users/route.js` | 210 | `login` |
| `PANDUAN:ALUR-LANJUT` | Dilanjutkan ke: src/lib/password.js -> verifyPassword | `src/app/api/users/route.js` | 211 | `login` |
| `PANDUAN:OTP-VERIFY` | Memvalidasi kode OTP 6 digit terhadap cookie kujang_otp dan menerbitkan cookie sesi kujang_session. | `src/app/api/users/route.js` | 271 | `verify_otp` |
| `PANDUAN:ALUR-LANJUT` | Dilanjutkan ke: src/lib/session.js -> setSessionCookie | `src/app/api/users/route.js` | 272 | `verify_otp` |
| `PANDUAN:KELOLA-USER` | Menambah pengguna baru atau memperbarui data pengguna di PostgreSQL (khusus peran admin). | `src/app/api/users/route.js` | 316 | `upsert_user` |
| `PANDUAN:KELOLA-USER` | Mengubah status akses akun (Aktif, Nonaktif, atau Dicabut) di tabel users. | `src/app/api/users/route.js` | 423 | `toggle_status` |
| `PANDUAN:KELOLA-USER` | Menghapus baris pengguna secara permanen dari tabel users berdasarkan kujang_id atau nip. | `src/app/api/users/route.js` | 441 | `delete_user` |
| `PANDUAN:TAUTAN-TELEGRAM` | Menyimpan atau melepas telegram_chat_id pada akun pengguna untuk routing notifikasi. | `src/app/api/users/route.js` | 455 | `update_telegram` |
| `PANDUAN:FOTO-PROFIL` | Memperbarui nilai avatar pada tabel users untuk pengguna terkait. | `src/app/api/users/route.js` | 477 | `update_avatar` |
| `PANDUAN:GANTI-PIN` | Mengelola PIN otorisasi darurat atasan (cek status, minta OTP reset, verifikasi OTP, simpan PIN). | `src/app/api/users/route.js` | 496 | `get_pin` |
| `PANDUAN:GANTI-PIN` | Memverifikasi 6 digit PIN atasan untuk otorisasi izin darurat. | `src/app/api/users/route.js` | 670 | `verify_pin` |
| `PANDUAN:ENTRY-POINT` | Mengonfigurasi font, viewport, metadata, serta skrip inisialisasi tema gelap/terang pada root layout Next.js. | `src/app/layout.js` | 35 | `RootLayout` |
| `PANDUAN:ENTRY-POINT` | Halaman utama (/) yang merender LegacyAppShell sebagai pembungkus antarmuka login dan portal perizinan. | `src/app/page.js` | 3 | `HomePage` |
| `PANDUAN:ALUR-LANJUT` | Dilanjutkan ke: src/components/LegacyAppShell.jsx -> LegacyAppShell | `src/app/page.js` | 4 | `HomePage` |
| `PANDUAN:ENTRY-POINT` | Daftar skrip modul client yang dimuat berurutan ke DOM setelah shell utama terpasang. | `src/components/LegacyAppShell.jsx` | 8 | `LEGACY_SCRIPTS` |
| `PANDUAN:ENTRY-POINT` | Memuat satu skrip ke document.body secara sekuensial agar dependensi global window tetap berurutan. | `src/components/LegacyAppShell.jsx` | 38 | `loadScriptSequential` |
| `PANDUAN:ENTRY-POINT` | Komponen shell utama yang memeriksa sesi server (/api/users), memuat modul legacy, dan mengelola tampilan login vs dashboard. | `src/components/LegacyAppShell.jsx` | 56 | `LegacyAppShell` |
| `PANDUAN:LOGIN-KE-DASHBOARD` | Callback ketika login OTP React selesai, menyimpan sesi client dan mengaktifkan dashboard sesuai peran. | `src/components/LegacyAppShell.jsx` | 146 | `handleReactLoginSuccess` |
| `PANDUAN:ALUR-LANJUT` | Dilanjutkan ke: public/legacy/js/modules/auth.js -> completeKujangLogin | `src/components/LegacyAppShell.jsx` | 147 | `handleReactLoginSuccess` |
| `PANDUAN:LOGIN-WEB` | Overlay autentikasi KUJANG ID yang tampil saat authStatus bernilai login | `src/components/LegacyAppShell.jsx` | 168 | `<KujangAuthOverlay visible={showLoginOverlay}` |
| `PANDUAN:ENTRY-POINT` | Kontainer root DOM untuk seluruh tampilan dashboard, navigasi, dan modal aplikasi | `src/components/LegacyAppShell.jsx` | 200 | `<div` |
| `PANDUAN:LOGIN-PROVIDER` | Daftar penyedia identitas portal korporat yang ditampilkan pada layar pemilihan metode masuk. | `src/components/auth/KujangAuthOverlay.jsx` | 6 | `PROVIDERS` |
| `PANDUAN:LOGIN-WEB` | Komponen overlay autentikasi utama React untuk alur pemilihan metode, kredensial, dan verifikasi OTP. | `src/components/auth/KujangAuthOverlay.jsx` | 76 | `KujangAuthOverlay` |
| `PANDUAN:ALUR-DARI` | Dipanggil dari: src/components/LegacyAppShell.jsx -> LegacyAppShell | `src/components/auth/KujangAuthOverlay.jsx` | 77 | `KujangAuthOverlay` |
| `PANDUAN:OTP-STEP` | Menginisialisasi langkah verifikasi OTP dan menampilkan notifikasi pengiriman ke Telegram atau popup lokal. | `src/components/auth/KujangAuthOverlay.jsx` | 142 | `startOtpStep` |
| `PANDUAN:OTP-RESEND` | Meminta penerbitan ulang kode OTP 6 digit ke endpoint POST /api/users (action: resend_otp). | `src/components/auth/KujangAuthOverlay.jsx` | 171 | `handleResendOtp` |
| `PANDUAN:LOGIN-WEB` | Mengirim kredensial username/NIP dan password ke POST /api/users (action: login) lalu melanjutkan ke tahap OTP. | `src/components/auth/KujangAuthOverlay.jsx` | 204 | `handleLoginSubmit` |
| `PANDUAN:ALUR-LANJUT` | Dilanjutkan ke: src/app/api/users/route.js -> POST | `src/components/auth/KujangAuthOverlay.jsx` | 205 | `handleLoginSubmit` |
| `PANDUAN:OTP-VERIFY` | Mengirim 6 digit OTP ke POST /api/users (action: verify_otp) dan memicu onLoginSuccess menuju dashboard. | `src/components/auth/KujangAuthOverlay.jsx` | 244 | `verifyOtpCode` |
| `PANDUAN:ALUR-LANJUT` | Dilanjutkan ke: src/components/LegacyAppShell.jsx -> handleReactLoginSuccess | `src/components/auth/KujangAuthOverlay.jsx` | 245 | `verifyOtpCode` |
| `PANDUAN:LOGIN-WEB` | Kontainer utama kartu login KUJANG ID (pilihan metode, form kredensial, dan input OTP) | `src/components/auth/KujangAuthOverlay.jsx` | 411 | `<div id="kujangAuthOverlay" className="kujang` |
| `PANDUAN:OTP-POPUP` | Popup notifikasi pengiriman kode OTP lokal ketika akun menggunakan jalur fallback | `src/components/auth/KujangAuthOverlay.jsx` | 598 | `{waPopupVisible && pendingAccount && (` |
| `PANDUAN:TOAST-UI` | Memicu CustomEvent 'kujang-toast' agar notifikasi toast React tampil. | `src/components/ui/ToastContainer.jsx` | 7 | `emitToast` |
| `PANDUAN:TOAST-CONTAINER` | Komponen React penampung notifikasi toast dan mendaftarkan window.showToast. | `src/components/ui/ToastContainer.jsx` | 41 | `ToastContainer` |
| `PANDUAN:LOGIN-MASKING` | Memformat nomor telepon untuk tampilan verifikasi OTP dengan menyamarkan digit tengah. | `src/lib/authAccounts.js` | 1 | `maskPhoneNumber` |
| `PANDUAN:DATABASE` | Mengonfigurasi pool koneksi PostgreSQL menggunakan DATABASE_URL atau parameter DB_HOST individual. | `src/lib/db.js` | 30 | `poolConfig` |
| `PANDUAN:DATABASE` | Wrapper pool untuk menyediakan antarmuka getConnection, beginTransaction, commit, dan rollback. | `src/lib/db.js` | 71 | `pool` |
| `PANDUAN:DATABASE` | Menjalankan query SQL berparameter pada pool PostgreSQL dan mengembalikan array baris hasil. | `src/lib/db.js` | 106 | `query` |
| `PANDUAN:DATABASE` | Menguji konektivitas PostgreSQL dan mengambil metadata database serta daftar tabel publik. | `src/lib/db.js` | 115 | `testDbConnection` |
| `PANDUAN:ALUR-DARI` | Dipanggil dari: src/app/api/health/route.js -> GET | `src/lib/db.js` | 116 | `testDbConnection` |
| `PANDUAN:API-RESPONSE` | Helper standar respons JSON NextResponse untuk seluruh route API. | `src/lib/formatters.js` | 8 | `sendResponse` |
| `PANDUAN:FORMATTER-WAKTU` | Konversi input tanggal ke zona waktu WIB (UTC+7). | `src/lib/formatters.js` | 27 | `parseWibDate` |
| `PANDUAN:FORMATTER-TAMPILAN` | Memformat tanggal WIB untuk tampilan antarmuka pengguna dan log. | `src/lib/formatters.js` | 65 | `formatWibDisplay` |
| `PANDUAN:PASSWORD-CHECK` | Memeriksa apakah nilai password di database sudah memakai format hash scrypt. | `src/lib/password.js` | 11 | `isHashedPassword` |
| `PANDUAN:PASSWORD-HASH` | Menghasilkan hash password scrypt dengan salt acak 16-byte untuk penyimpanan aman. | `src/lib/password.js` | 23 | `hashPassword` |
| `PANDUAN:PASSWORD-VERIFY` | Memverifikasi password input terhadap hash scrypt atau teks biasa transisi dengan perbandingan konstan. | `src/lib/password.js` | 36 | `verifyPassword` |
| `PANDUAN:ALUR-DARI` | Dipanggil dari: src/app/api/users/route.js -> POST (action: login) | `src/lib/password.js` | 37 | `verifyPassword` |
| `PANDUAN:SESSION-SECRET` | Mengambil kunci penandatanganan HMAC dari environment variable atau fallback seed konfigurasi lokal. | `src/lib/session.js` | 10 | `getSessionSecret` |
| `PANDUAN:SESSION-TOKEN` | Membuat token sesi bertanda tangan HMAC-SHA256 berisi nip, role, nama, dan waktu kedaluwarsa. | `src/lib/session.js` | 32 | `createSessionToken` |
| `PANDUAN:ALUR-DARI` | Dipanggil dari: src/app/api/users/route.js -> POST (action: verify_otp) | `src/lib/session.js` | 33 | `createSessionToken` |
| `PANDUAN:SESSION-VERIFY` | Memverifikasi tanda tangan HMAC dan masa berlaku token sesi pengguna. | `src/lib/session.js` | 51 | `verifySessionToken` |
| `PANDUAN:SESSION-REQUEST` | Mengekstrak dan memvalidasi cookie sesi httpOnly dari objek NextRequest pada setiap endpoint terproteksi. | `src/lib/session.js` | 86 | `getSessionFromRequest` |
| `PANDUAN:SESSION-COOKIE` | Menyematkan cookie sesi httpOnly ke objek respons NextResponse setelah login terverifikasi. | `src/lib/session.js` | 95 | `setSessionCookie` |
| `PANDUAN:SESSION-LOGOUT` | Menghapus cookie sesi httpOnly saat pengguna keluar dari aplikasi. | `src/lib/session.js` | 111 | `clearSessionCookie` |
| `PANDUAN:OTP-TOKEN` | Membuat token tantangan OTP bertanda tangan HMAC dengan hash SHA-256 kode OTP (berlaku 5 menit). | `src/lib/session.js` | 143 | `createOtpChallengeToken` |
| `PANDUAN:OTP-VERIFY` | Memverifikasi token cookie tantangan OTP terhadap NIP dan kode 6 digit yang dimasukkan pengguna. | `src/lib/session.js` | 155 | `verifyOtpChallengeToken` |
| `PANDUAN:ALUR-DARI` | Dipanggil dari: src/app/api/users/route.js -> POST (action: verify_otp) | `src/lib/session.js` | 156 | `verifyOtpChallengeToken` |
| `PANDUAN:OTP-COOKIE` | Menyimpan dan menghapus cookie tantangan OTP httpOnly pada respons API. | `src/lib/session.js` | 189 | `getOtpTokenFromRequest` |
| `PANDUAN:GANTI-PIN` | Membuat dan memverifikasi token HMAC tantangan OTP serta grant reset PIN tanpa state memori server. | `src/lib/session.js` | 217 | `verifySignedPayload` |
| `PANDUAN:TAUTAN-TELEGRAM` | Mencari chat_id Telegram penerima pada tabel users berdasarkan NIP atau nama. | `src/lib/telegram.js` | 104 | `resolveRecipientChatId` |
| `PANDUAN:NOTIFIKASI-TELEGRAM` | Mengirim pesan notifikasi HTML beserta tombol deep-link via Telegram Bot API. | `src/lib/telegram.js` | 135 | `sendTelegramNotification` |
| `PANDUAN:ALUR-DARI` | Dipanggil dari: src/app/api/tickets/route.js, src/app/api/tickets/update/route.js, src/app/api/notifications/route.js | `src/lib/telegram.js` | 136 | `sendTelegramNotification` |
| `PANDUAN:CSS-LOGIN` | Tata letak overlay login, kartu autentikasi, tombol SSO/OTP, dan tampilan responsif auth. | `src/styles/auth.css` | 6 | `.kujang-auth-overlay {` |
| `PANDUAN:CSS-TEMA` | Token variabel warna Tailwind dan tema gelap aplikasi. | `src/styles/globals.css` | 7 | `:root {` |
| `PANDUAN:CSS-MOBILE` | Gaya antarmuka mobile untuk seluruh peran beserta navigasi bawah dan kartu tiket. | `src/styles/mobile.css` | 7 | `1. VIEWPORT & CONTAINER DISPLAY RULES` |
| `PANDUAN:CSS-ANIMASI` | Keyframes animasi transisi halaman, kartu, dan umpan balik scanner. | `src/styles/motion.css` | 36 | `@keyframes kujangFadeSlideIn {` |
| `PANDUAN:CSS-DARK-THEME` | Palet warna dan penyesuaian tema gelap aplikasi desktop. | `src/styles/style.css` | 203 | `HIGH-PREMIUM ENTERPRISE DARK THEME PALETTE (A` |
| `PANDUAN:CSS-LAYOUT` | Tata letak utama aplikasi desktop (sidebar dan area konten). | `src/styles/style.css` | 2404 | `APP LAYOUT (SIDEBAR + MAIN)` |
| `PANDUAN:CSS-DASHBOARD-SECURITY` | Antarmuka verifikasi QR, pemindai kamera, dan antrean pos jaga. | `src/styles/style.css` | 3530 | `SATAPAM / POS JAGA VERIFICATION INTERFACE` |
| `PANDUAN:CSS-MODAL` | Gaya kotak dialog modal, area gulir konten, dan footer aksi tersemat. | `src/styles/style.css` | 4708 | `MODAL DIALOGS - SCROLL & PINNED FOOTER` |
| `PANDUAN:CSS-DASHBOARD-ADMIN` | Tampilan dashboard administrator, tabel laporan K3, dan kendali gerbang. | `src/styles/style.css` | 6059 | `ADMINISTRATOR PENGAMANAN & K3 (SUPERVISOR & A` |
| `PANDUAN:CSS-IZIN-DARURAT` | Gaya komponen alur darurat (Emergency Pass) dan otorisasi cepat. | `src/styles/style.css` | 7602 | `MODUL ALUR DARURAT (EMERGENCY PASS) & MULTI-A` |
| `PANDUAN:CSS-DASHBOARD-KARYAWAN` | Gaya dashboard karyawan, daftar pengajuan saya, dan riwayat izin. | `src/styles/style.css` | 7770 | `FIGMA REDESIGN STYLES (Karyawan Dashboard, Pe` |
| `PANDUAN:CSS-RESPONSIVE-MOBILE` | Penyesuaian tata letak responsif perangkat seluler pada stylesheet utama. | `src/styles/style.css` | 10062 | `MOBILE RESPONSIVE SUITE (SMARTPHONES: ANDROID` |
| `PANDUAN:CSS-NOTIFIKASI` | Gaya pusat pemberitahuan dan dropdown notifikasi pada mode terang dan gelap. | `src/styles/style.css` | 13250 | `NOTIFICATION SYSTEM - DARK MODE ADAPTATIONS (` |
| `PANDUAN:CSS-PENGAJUAN` | Tampilan halaman penuh formulir pengajuan izin keluar area. | `src/styles/style.css` | 14582 | `FULL PAGE PERMIT APPLICATION FORM (PENGAJUAN ` |

---

## 4. Penjelasan Alur Langkah Demi Langkah

### 4.1. Login Web dan Mobile Sampai Dashboard
1. Pengunjung membuka rute `/` pada `src/app/page.js` -> `HomePage`, yang merender `src/components/LegacyAppShell.jsx` -> `LegacyAppShell`.
2. `LegacyAppShell` memeriksa sesi aktif server ke `GET /api/users` (`action=session`) dan memuat seluruh skrip modul client dari daftar `LEGACY_SCRIPTS` secara berurutan.
3. Ketika `authStatus` bernilai `login`, komponen `src/components/auth/KujangAuthOverlay.jsx` -> `KujangAuthOverlay` tampil di atas shell.
4. Pengguna memilih metode portal korporat lalu mengisi kredensial; `handleLoginSubmit` mengirim `POST /api/users` (`action: 'login'`) ke `src/app/api/users/route.js` -> `POST`.
5. Server memverifikasi password melalui `src/lib/password.js` -> `verifyPassword`, menerbitkan kode OTP 6 digit via `issueOtpResponse`, mengirim pesan ke Telegram bila tertaut (`src/lib/telegram.js` -> `sendTelegramNotification`), dan menyetel cookie `kujang_otp` (`src/lib/session.js` -> `setOtpCookie`).
6. Pengguna memasukkan 6 digit OTP; `verifyOtpCode` mengirim `POST /api/users` (`action: 'verify_otp'`). Server memvalidasi kode melalui `verifyOtpChallengeToken`, menyematkan cookie sesi `kujang_session` melalui `setSessionCookie`, dan mengembalikan profil pengguna.
7. Callback `handleReactLoginSuccess` pada `LegacyAppShell.jsx` meneruskan sesi ke `public/legacy/js/modules/auth.js` -> `completeKujangLogin` -> `completeLogin`, yang memanggil `public/legacy/js/modules/navigation.js` -> `switchRole` (serta inisialisasi router mobile pada `public/legacy/js/modules/mobile_app.js` -> `initMobileApp` dan `renderActiveView`) hingga dashboard sesuai peran (`karyawan`, `approver`, `approver2`, `security`, atau `admin`) tampil.

### 4.2. Pengajuan Izin Sampai Muncul di Atasan
1. Pada desktop, `public/legacy/js/modules/karyawan.js` -> `renderPengajuanSayaView` menampilkan formulir reguler (`#formNewRequest`), termasuk pemilihan anggota rombongan dinas (`initGroupDinasMembersForm`) dan lampiran surat perintah dinas (`handleSuratPerintahUpload`). Pada mobile, alur ditangani `public/legacy/js/modules/mobile_karyawan.js` -> `mobileExecuteSubmitPermit`.
2. Saat pengajuan disimpan melalui `public/legacy/js/data/mockData.js` -> `saveTickets`, pembungkus `initSaveTicketsHook` pada `public/legacy/js/data/syncApi.js` memanggil `pushTicketChangesToMySQL` untuk mengirim tiket ke `POST /api/tickets` (via rewrite `/perizinan/api/create_ticket.php`).
3. Handler `POST` pada `src/app/api/tickets/route.js` menyimpan baris ke tabel `tickets`, daftar anggota ke `ticket_members`, kronologi ke `ticket_timeline`, serta memicu notifikasi database dan Telegram ke atasan terkait melalui `sendTelegramNotification`.
4. Polling periodik `startBackgroundPolling` -> `fetchTicketsFromMySQL` pada `syncApi.js` memperbarui daftar tiket pada dashboard atasan (`public/legacy/js/modules/approver.js` -> `renderApproverView` dan `public/legacy/js/modules/mobile_atasan.js` -> `renderAtasanAntrean`).

### 4.3. Persetujuan Sampai QR Diterima Karyawan
1. Atasan meninjau antrean lalu menekan tombol setuju atau tolak melalui `approver.js` -> `openApproveModal` -> `confirmApproveDecision` (atau `mobile_atasan.js` -> `mobileOpenAtasanApproveModal` -> `mobileAtasanExecuteDecision` pada mobile).
2. Client mengirim pembaruan status ke `syncApi.js` -> `callUpdateTicket`, yang meneruskan payload ke `src/app/api/tickets/update/route.js` -> `POST` (`action: 'approve'` atau `'reject'`).
3. Server memperbarui status tiket menjadi `Disetujui` atau `Ditolak`, mencatat baris ke `ticket_timeline`, serta mengirim notifikasi ke karyawan melalui tabel `notifications` dan Telegram.
4. Setelah status menjadi `Disetujui`, karyawan membuka Tiket Izin Digital QR melalui `public/legacy/js/modules/modals.js` -> `openDigitalPassModal` (desktop) atau `public/legacy/js/modules/mobile_karyawan.js` -> `mobileOpenQrModal` (mobile), sedangkan watcher periodik `startQrScanOutWatcher` memantau perubahan status saat pemindaian di gerbang.

### 4.4. Scan Out dan Tap In di Pos Jaga
1. Petugas Pos Jaga membuka halaman pemindai QR (`public/legacy/js/modules/security.js` -> `startCameraScanner` atau `public/legacy/js/modules/mobile_security.js` -> `mobileStartCameraScanner`) atau memasukkan ID tiket secara manual.
2. Hasil pemindaian diteruskan ke `handleCameraQrSuccess` -> `executeVerification` untuk memverifikasi keabsahan dan status `Disetujui` pada tiket.
3. Saat petugas mengonfirmasi keluar gerbang (`executeScanOut` di desktop atau `mobileSecurityDirectScanOut` di mobile), client menyinkronkan perubahan ke server melalui `syncApi.js` -> `callUpdateTicket` (`action: 'scan_out'`) / `pushTicketChangesToMySQL`. Status tiket berubah menjadi `Sedang di Luar` (atau `Selesai` untuk jenis Pulang Mendahului) dan modal QR pada perangkat karyawan tertutup otomatis.
4. Ketika karyawan kembali ke kawasan pabrik, Tap In dicatat oleh petugas Pos Jaga melalui `security.js` -> `executeScanIn` atau `mobile_security.js` -> `mobileSecurityDirectScanIn` (maupun alur Tap In mandiri/dinas via `karyawan.js` -> `executeTapInGate` dan `mobile_karyawan.js` -> `mobileExecuteTapIn`), yang diteruskan ke `src/app/api/tickets/update/route.js` (`action: 'tap_in'`) untuk menghitung keterlambatan dan menyelesaikan tiket.

### 4.5. Perpanjangan Waktu Keluar Area
1. Karyawan yang berstatus `Sedang di Luar` atau `Terlambat` mengajukan tambahan waktu melalui `modals.js` -> `openExtendDurationModal` (desktop) atau `mobile_karyawan.js` -> `mobileOpenPerpanjanganModal` (mobile).
2. Permohonan disimpan ke tabel `ticket_extensions` melalui `tickets/update/route.js` (`action: 'request_extension'`) atau sinkronisasi `tickets/route.js`, disertai pengiriman notifikasi prioritas tinggi ke atasan.
3. Atasan memutuskan permohonan pada `approver.js` -> `approveExtensionRequest` (desktop) atau `mobile_atasan.js` -> `mobileAtasanExecuteExtension` (mobile), memanggil `action: 'approve_extension'` atau `'reject_extension'` pada `tickets/update/route.js` untuk memperbarui `estimated_return` pada tiket.

### 4.6. Izin Darurat (Emergency Pass)
1. Karyawan memilih tab atau tombol Izin Darurat (`karyawan.js` -> `switchFullPermitTab` atau `modals.js` -> `handleOpenEmergency`), menghasilkan tiket dengan status `Menunggu Otorisasi Darurat`.
2. Pembukaan kunci QR darurat ditangani oleh `public/legacy/js/modules/emergency.js` -> `openEmergencyUnlockModal` dengan tiga jalur otorisasi: persetujuan langsung di aplikasi atasan, verifikasi 6 digit PIN atasan (`verifyAtasanPinForTicket` -> `POST /api/users` `action: 'verify_pin'`), pemindaian QR permintaan darurat oleh atasan (`renderKaryawanEmergencyRequestQr`, `startApproverEmergencyQrScanner`, `handleApproverEmergencyQrDecoded`), atau kode OTP darurat (`generateEmergencyPasscode`, `verifyEmergencyPasscode`).
3. Pengelolaan dan reset PIN otorisasi atasan diproses melalui `approver.js` -> `openApproverPinModal` atau `mobile_atasan.js` -> `mobileOpenAtasanPinSheet`, yang terhubung ke `src/app/api/users/route.js` (`get_pin`, `request_pin_reset_otp`, `verify_pin_reset_otp`, `reset_pin_with_otp`, `update_pin`) dengan token cookie HMAC dari `src/lib/session.js`.
4. Ketika otorisasi darurat berhasil, `emergency.js` -> `unlockEmergencyTicket` membuka kunci QR dan mengubah status tiket menjadi `Disetujui`.

### 4.7. Pengajuan Rombongan / Tim Dinas dan Pengunduran Anggota
1. Pada formulir pengajuan kategori dinas, karyawan dapat menambahkan daftar rekan tim melalui `karyawan.js` -> `initGroupDinasMembersForm`.
2. Saat disimpan ke `src/app/api/tickets/route.js` -> `POST`, daftar anggota disimpan pada tabel `ticket_members`.
3. Jika salah satu anggota berhalangan sebelum atau selama penugasan, pembatalan keikutsertaan diproses oleh `karyawan.js` -> `cancelMemberParticipation` dan diteruskan ke `src/app/api/tickets/update/route.js` (`action: 'cancel_member'`) untuk memperbarui status baris anggota di `ticket_members` menjadi `batal`.

### 4.8. Pengalihan Atasan (Plt) dan Bukti Kedatangan Fisik
1. Ketersediaan dan penentuan atasan pengalihan harian dikelola oleh `mockData.js` -> `getPrimaryApprover` dan `getActiveApprovers`, serta tombol pengaturan penerimaan pengalihan pada `approver.js` -> `toggleApproverReassignOptOut`.
2. Filter antrean pengalihan pada sisi atasan ditangani oleh `approver.js` -> `isTicketAssignedToCurrentApprover` dan `isTicketReassignedFromCurrentApprover`.
3. Untuk kedatangan yang memerlukan konfirmasi kehadiran fisik di ruangan kerja, atasan dapat mengonfirmasi atau meminta bukti foto tambahan melalui `approver.js` -> `confirmArrivalByApprover` dan `rejectArrivalByApprover` (`mobile_atasan.js` -> `mobileAtasanConfirmArrival` di mobile).
4. Bila ditolak atau diminta bukti fisik, karyawan mengunggah foto berstempel waktu WIB melalui `karyawan.js` -> `openUploadArrivalProofModal` -> `submitArrivalProofToApprover`, yang disimpan oleh `src/app/api/tickets/route.js` ke tabel `ticket_arrival_proofs`.

### 4.9. Notifikasi, Telegram, dan Webhook
1. Di sisi client, `public/legacy/js/modules/notifications.js` -> `createNotification` mencatat notifikasi lokal lalu mengirimkannya ke `src/app/api/notifications/route.js` -> `POST`.
2. `mergeServerNotifications` dan `isNotificationForUser` menyaring notifikasi dari `GET /api/notifications` sesuai peran dan NIP aktif, lalu menampilkannya di `toggleDesktopNotifDropdown` dan `renderDesktopFullNotifikasiPage`.
3. Di sisi server, `src/lib/telegram.js` -> `sendTelegramNotification` mencocokkan `telegram_chat_id` penerima melalui `resolveRecipientChatId` (atau fallback grup/channel terkonfigurasi) dan mengirim pesan berformat HTML beserta tombol tautan aplikasi.
4. Untuk menautkan akun pengguna secara mandiri, bot Telegram mengirim pembaruan `/start <identitas>` ke `src/app/api/telegram/webhook/route.js` -> `POST`, yang memvalidasi secret header webhook sebelum memperbarui kolom `telegram_chat_id` di tabel `users`.

### 4.10. Laporan K3, Grafik, dan Ekspor PDF / Excel
1. Statistik dan grafik visual seluruh peran dirender oleh `public/legacy/js/modules/charts.js` (`renderKaryawanDonutChart`, `renderApproverBarChart`, `renderAdminTrafficChart`, `renderAdminDeptChart`).
2. Dashboard Administrator K3 dikelola `public/legacy/js/modules/admin.js` (`renderAdminDashboard`, `renderAdminStatusTracking`, `renderAdminAudit`, `renderAdminReports`, `renderAdminUsers`) untuk desktop serta `mobile_app.js` -> `renderMobileAdmin` untuk mobile.
3. Ekspor Excel/CSV dijalankan oleh `admin.js` -> `exportAdminExcel` (serta handler ekspor di `public/legacy/js/app.js`) menggunakan pustaka SheetJS (`xlsx`).
4. Pratinjau laporan resmi berlogo korporat, pengunduhan PDF langsung, dan pencetakan browser dijalankan oleh `public/legacy/js/modules/export_pdf.js` -> `openExportPdfModal`, `executeDirectDownloadPdf`, dan `executePrintExportPdf`.

### 4.11. Penjadwal Status Otomatis dan Arsip Riwayat
1. Interval penjadwal pada `public/legacy/js/app.js` memanggil `public/legacy/js/modules/scheduler.js` -> `checkOverdueAndExpiredTickets` secara berkala untuk mengevaluasi tiket yang melewati batas waktu kembali (`Terlambat`) atau melewati jadwal keluar (`Kedaluwarsa`).
2. Penghapusan riwayat per pengguna bersifat non-destruktif terhadap tabel utama melalui `karyawan.js` -> `deleteEmpTicket` (desktop) dan `mobile_app.js` -> `mobileClearRiwayat` (mobile), yang mengirim permintaan `soft_delete` melalui `syncApi.js` -> `softDeleteTickets` ke `src/app/api/tickets/delete/route.js` untuk disimpan di tabel `ticket_soft_deletes`.

---

## 5. Peta `legacyBodyHtml.js`

Berkas `src/lib/legacyBodyHtml.js` menyimpan markup HTML statis aplikasi dalam satu string terenkapsulasi (`LEGACY_BODY_HTML`) yang dirender ke DOM oleh `src/components/LegacyAppShell.jsx`.

### 5.1. Kontainer Utama, Navigasi, dan Halaman Peran

| Kategori | ID Elemen Utama | Fungsi Tampilan |
|---|---|---|
| Shell Desktop & Sidebar | `#desktopAppContainer`, `#navKaryawanGroup`, `#navApproverGroup`, `#navSecurityGroup`, `#navAdminGroup` | Pembungkus utama desktop serta grup menu navigasi per peran. |
| Halaman Karyawan | `#viewKaryawan`, `#karyawanDashboardPage`, `#karyawanPengajuanPage`, `#karyawanRiwayatPage`, `#formNewRequest` | Dashboard ringkasan karyawan, halaman pengajuan/tiket aktif, formulir pengajuan penuh, dan riwayat izin. |
| Halaman Atasan | `#viewApprover`, `#approverDashboardPage`, `#approverAntrianPage`, `#approverPelacakanPage`, `#approverRiwayatPage` | Dashboard tim atasan, antrean persetujuan (reguler/darurat/pengalihan), pelacakan, dan arsip keputusan. |
| Halaman Pos Jaga | `#viewSecurity`, `#securityDashboardPage`, `#securityScannerPage`, `#securityPelacakanPage`, `#securityRiwayatPage` | Dashboard gerbang, terminal pemindai QR kamera & input manual, pemantauan personel di luar, dan log pos 1–3. |
| Halaman Admin K3 | `#viewAdmin`, `#adminDashboardPage`, `#adminAuditPage`, `#adminReportPage`, `#adminUsersPage` | Monitoring headcount & 7 status tiket, audit trail & investigasi, rekapitulasi K3, serta manajemen pengguna KUJANG ID. |
| Halaman Notifikasi | `#viewNotifikasi`, `#desktopNotifDropdown`, `#desktopNotifBadge` | Dropdown pemberitahuan header serta halaman penuh pusat notifikasi desktop. |
| Shell Mobile | `#mobileAppContainer`, `#mobileMainContent`, `#mobileBottomNav`, `#mobileActionSheet`, `#mobileRoleSheet` | Kontainer isolasi mobile, navigasi bawah dinamis, panel dropdown notifikasi mobile, dan action sheet. |

### 5.2. Daftar Modal Utama

| ID Modal | Kegunaan |
|---|---|
| `#modalNewRequest`, `#modalEmergency`, `#modalConfirmSummary` | Modal pengajuan izin reguler, formulir cepat darurat, dan ringkasan konfirmasi pengiriman. |
| `#modalApproveDecision`, `#modalRejectDecision`, `#modalRejectArrivalReason` | Dialog keputusan persetujuan, penolakan izin, dan alasan verifikasi kedatangan oleh atasan. |
| `#modalTicketDetail`, `#modalDocViewer`, `#modalDigitalPassQR` | Modal detail informasi & timeline tiket, lightbox pratinjau surat perintah dinas, serta Tiket Izin Digital QR. |
| `#modalCancelRequest`, `#modalSimulasiTapIn`, `#modalUploadArrivalProof` | Dialog pembatalan izin, pencatatan Tap In gerbang, dan unggah foto bukti kedatangan karyawan. |
| `#modalEmergencyUnlock`, `#modalApproverPinSetting` | Modal pembukaan kunci QR darurat (3 metode otorisasi) dan pengaturan PIN otorisasi atasan. |
| `#modalScanMethodPicker`, `#modalExtendDuration`, `#modalPendingExtensionDetail`, `#modalRejectExtension` | Pemilihan metode pemindaian QR serta pengajuan, peninjauan, dan penolakan perpanjangan waktu. |
| `#modalAdminUserAccess`, `#modalExportPdfPreview` | Formulir tambah/ubah akun KUJANG ID Admin serta pratinjau dokumen PDF cetak resmi A4. |
| `#modalNoticeAlert`, `#modalDeleteConfirm`, `#modalLogoutConfirm` | Dialog pemberitahuan sistem, konfirmasi hapus riwayat, dan konfirmasi keluar sesi. |

### 5.3. Cara Mencari Elemen di `legacyBodyHtml.js`
1. Buka pencarian global editor (`Ctrl+Shift+F`) lalu cari nama ID elemen (misalnya `modalDigitalPassQR` atau `adminAuditPage`) untuk menemukan fungsi JavaScript di `public/legacy/js/modules/` yang mengisi atau mengontrol elemen tersebut.
2. Untuk mencari tata letak tampilan tertentu tanpa membaca satu baris panjang di `legacyBodyHtml.js`, gunakan perintah pencarian teks atau ekspresi reguler pada ID kontainer/modal yang tercantum pada tabel di atas.

---

## 6. Indeks Topik

| Topik | Kata Kunci Pencarian | Lokasi |
|---|---|---|
| Entry point root dan konfigurasi tema | `PANDUAN:ENTRY-POINT` | `src/app/layout.js:35` |
| Shell aplikasi Next.js dan pemuatan skrip | `PANDUAN:ENTRY-POINT` | `src/components/LegacyAppShell.jsx:56` |
| Halaman login desktop dan verifikasi OTP React | `PANDUAN:LOGIN-WEB` | `src/components/auth/KujangAuthOverlay.jsx:76` |
| API autentikasi, manajemen user, OTP, dan PIN | `PANDUAN:LOGIN-API` | `src/app/api/users/route.js:183` |
| Penandatanganan cookie sesi dan token OTP HMAC | `PANDUAN:SESSION-TOKEN` | `src/lib/session.js:32` |
| Hashing dan verifikasi password scrypt | `PANDUAN:PASSWORD-HASH` | `src/lib/password.js:23` |
| Perpindahan tampilan peran (Role Switcher) | `PANDUAN:ROLE-SWITCH` | `public/legacy/js/modules/navigation.js:425` |
| Sinkronisasi dua arah client dan polling API | `PANDUAN:SINKRON-API` | `public/legacy/js/data/syncApi.js:100` |
| Endpoint GET dan POST pengajuan tiket PostgreSQL | `PANDUAN:PENGAJUAN` | `src/app/api/tickets/route.js:284` |
| Transisi status tiket (approve, scan out, tap in, extend) | `PANDUAN:STATUS-TIKET` | `src/app/api/tickets/update/route.js:13` |
| Dashboard dan pengajuan karyawan desktop | `PANDUAN:DASHBOARD-KARYAWAN-DESKTOP` | `public/legacy/js/modules/karyawan.js:1352` |
| Dashboard dan pengajuan karyawan mobile | `PANDUAN:DASHBOARD-KARYAWAN-MOBILE` | `public/legacy/js/modules/mobile_karyawan.js:237` |
| Antrean persetujuan atasan desktop | `PANDUAN:APPROVAL-DESKTOP` | `public/legacy/js/modules/approver.js:2067` |
| Antrean persetujuan atasan mobile | `PANDUAN:APPROVAL-MOBILE` | `public/legacy/js/modules/mobile_atasan.js:1286` |
| Pemindai QR, Scan Out, dan Tap In Pos Jaga desktop | `PANDUAN:SCAN-OUT-DESKTOP` | `public/legacy/js/modules/security.js:1321` |
| Pemindai QR, Scan Out, dan Tap In Pos Jaga mobile | `PANDUAN:SCAN-OUT-MOBILE` | `public/legacy/js/modules/mobile_security.js:1565` |
| Alur izin darurat dan pembukaan kunci QR | `PANDUAN:IZIN-DARURAT-BUKA` | `public/legacy/js/modules/emergency.js:155` |
| Pengaturan dan reset PIN otorisasi atasan | `PANDUAN:GANTI-PIN` | `src/app/api/users/route.js:496` |
| Modal Tiket Digital QR dan Detail Tiket | `PANDUAN:QR-MODAL` | `public/legacy/js/modules/modals.js:1638` |
| Perpanjangan waktu keluar area | `PANDUAN:PERPANJANGAN-MODAL` | `public/legacy/js/modules/modals.js:5197` |
| Pengajuan tim dinas rombongan | `PANDUAN:ROMBONGAN-DESKTOP` | `public/legacy/js/modules/karyawan.js:131` |
| Unggah dan verifikasi bukti kedatangan fisik | `PANDUAN:BUKTI-KEDATANGAN-DESKTOP` | `public/legacy/js/modules/karyawan.js:3896` |
| Dashboard Admin K3, audit trail, dan kelola user | `PANDUAN:DASHBOARD-ADMIN-DESKTOP` | `public/legacy/js/modules/admin.js:253` |
| Ekspor PDF resmi dan Excel/CSV laporan K3 | `PANDUAN:EKSPOR-PDF-PREVIEW` | `public/legacy/js/modules/export_pdf.js:135` |
| Notifikasi aplikasi, Telegram Bot API, dan webhook | `PANDUAN:NOTIFIKASI-TELEGRAM` | `src/lib/telegram.js:135` |
| Penjadwal pemeriksaan keterlambatan dan kedaluwarsa | `PANDUAN:PENJADWAL-STATUS` | `public/legacy/js/modules/scheduler.js:155` |
| Skema tabel PostgreSQL dan data awal | `PANDUAN:DATABASE-TABEL` | `database/supabase_postgres_schema_and_seed.sql:108` |
| Pengaturan gaya visual utama dan mobile CSS | `PANDUAN:CSS-MOBILE` | `src/styles/mobile.css:7` |

---

## 7. Catatan Pengembangan Lanjutan

Untuk meningkatkan kesiapan operasional jangka panjang pada fase implementasi penuh berikutnya, beberapa langkah strategis yang direkomendasikan antara lain:

1. **Integrasi Single Sign-On (SSO) Perusahaan:** Menyambungkan komponen `KujangAuthOverlay` ke Identity Provider resmi PT Pupuk Kujang melalui protokol OIDC atau SAML 2.0 serta mengintegrasikan pengiriman OTP lewat gateway email/pesan korporat terverifikasi.
2. **Pemisahan Modul dan Modernisasi Bertahap:** Memecah modul antarmuka pada `public/legacy/js/` dan `src/lib/legacyBodyHtml.js` menjadi komponen React dan TypeScript per domain fungsional agar pemeliharaan jangka panjang, *code splitting*, dan pemeriksaan tipe statis berjalan optimal.
3. **Optimasi Performa dan Skalabilitas Penyimpanan:** Memindahkan berkas lampiran surat perintah serta foto bukti kedatangan ke Object Storage (seperti S3 atau Supabase Storage), menambahkan paginasi server-side pada `GET /api/tickets`, dan mengganti polling periodik dengan *delta sync* atau SSE.
4. **Penguatan Keamanan dan Tata Kelola Audit:** Menerapkan pembatasan laju permintaan (*rate limiting*) berbasis Redis pada endpoint autentikasi, *append-only audit log* untuk aktivitas sensitif, *Content Security Policy (CSP)* ketat, serta verifikasi tanda tangan kriptografis pada muatan QR Code gerbang.
5. **Pengujian Otomatis dan Alur CI/CD:** Menambahkan *unit test*, *API integration test*, dan pengujian E2E multi-aktor (Playwright/Vitest) pada alur GitHub Actions bersama *schema migration tool* berversi untuk menjaga konsistensi lintas environment pengembangan, staging, dan produksi.
