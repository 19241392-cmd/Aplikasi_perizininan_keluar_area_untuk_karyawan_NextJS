-- ===================================================================
-- SAKTI GatePass (Sistem Perizinan Keluar Area - PT Pupuk Kujang)
-- Skema & Data Awal untuk MySQL Lokal (Laragon / phpMyAdmin)
-- Jalankan file ini via tab Import / SQL di phpMyAdmin atau MySQL CLI
-- ===================================================================

CREATE DATABASE IF NOT EXISTS `db_perizinan_kujang`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `db_perizinan_kujang`;

CREATE TABLE IF NOT EXISTS `gates` (
  `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `code` VARCHAR(50) NOT NULL UNIQUE,
  `name` VARCHAR(100) NOT NULL,
  `location` VARCHAR(150) DEFAULT NULL,
  `status` ENUM('Aktif', 'Nonaktif') NOT NULL DEFAULT 'Aktif',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `notifications` (
  `id` VARCHAR(100) NOT NULL PRIMARY KEY,
  `recipient_role` VARCHAR(50) NOT NULL,
  `recipient_nip` VARCHAR(50) DEFAULT NULL,
  `recipient_name` VARCHAR(150) DEFAULT NULL,
  `actor_source` VARCHAR(100) DEFAULT 'system',
  `type` VARCHAR(50) DEFAULT 'info',
  `priority` ENUM('normal', 'high') DEFAULT 'normal',
  `title` VARCHAR(255) NOT NULL,
  `message` TEXT NOT NULL,
  `ticket_id` VARCHAR(50) DEFAULT NULL,
  `event_id` VARCHAR(100) DEFAULT NULL,
  `is_read` TINYINT NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_notif_recipient` (`recipient_role`, `recipient_nip`),
  INDEX `idx_notif_is_read` (`is_read`),
  INDEX `idx_notif_created` (`created_at`),
  INDEX `idx_notif_event_id` (`event_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ticket_arrival_proofs` (
  `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `ticket_id` VARCHAR(50) NOT NULL,
  `photo_url` LONGTEXT NOT NULL,
  `caption` TEXT,
  `uploaded_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_proof_ticket` (`ticket_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ticket_extensions` (
  `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `ticket_id` VARCHAR(50) NOT NULL,
  `new_estimated_return` DATETIME NOT NULL,
  `extension_reason` TEXT NOT NULL,
  `status` ENUM('Menunggu Persetujuan', 'Disetujui', 'Ditolak', 'Dibatalkan', 'Diselesaikan') NOT NULL DEFAULT 'Menunggu Persetujuan',
  `approver_nip` VARCHAR(50) DEFAULT NULL,
  `approver_name` VARCHAR(150) DEFAULT NULL,
  `approver_note` TEXT,
  `requested_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `decided_at` DATETIME DEFAULT NULL,
  INDEX `idx_ext_ticket` (`ticket_id`),
  INDEX `idx_ext_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ticket_members` (
  `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `ticket_id` VARCHAR(50) NOT NULL,
  `nip` VARCHAR(50) NOT NULL,
  `name` VARCHAR(150) NOT NULL,
  `department` VARCHAR(150) DEFAULT NULL,
  `role` VARCHAR(50) DEFAULT 'Anggota',
  `status` VARCHAR(50) DEFAULT 'aktif',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_members_ticket` (`ticket_id`),
  INDEX `idx_members_nip` (`nip`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ticket_soft_deletes` (
  `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `ticket_id` VARCHAR(50) NOT NULL,
  `deleted_by_role` VARCHAR(50) NOT NULL,
  `deleted_by_nip` VARCHAR(50) NOT NULL,
  `deleted_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `uk_ticket_actor` (`ticket_id`, `deleted_by_role`, `deleted_by_nip`),
  INDEX `idx_softdel_ticket` (`ticket_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ticket_timeline` (
  `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `ticket_id` VARCHAR(50) NOT NULL,
  `event` VARCHAR(150) NOT NULL,
  `event_time` VARCHAR(100) NOT NULL,
  `actor_by` VARCHAR(150) NOT NULL,
  `description` TEXT,
  `gate` VARCHAR(100) DEFAULT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_timeline_ticket` (`ticket_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `tickets` (
  `id` VARCHAR(50) NOT NULL PRIMARY KEY,
  `applicant_nip` VARCHAR(50) NOT NULL,
  `applicant_name` VARCHAR(150) NOT NULL,
  `applicant_phone` VARCHAR(50) DEFAULT NULL,
  `department` VARCHAR(150) NOT NULL,
  `category` ENUM('Dinas Kantor', 'Urusan Pribadi') NOT NULL DEFAULT 'Dinas Kantor',
  `type` ENUM('Kembali ke Area', 'Pulang Mendahului', 'Tidak Kembali (Pulang)') NOT NULL DEFAULT 'Kembali ke Area',
  `destination` TEXT NOT NULL,
  `reason` TEXT NOT NULL,
  `transport_mode` VARCHAR(100) DEFAULT 'Kendaraan dinas',
  `vehicle_plate` VARCHAR(50) DEFAULT NULL,
  `planned_exit` DATETIME NOT NULL,
  `estimated_return` DATETIME DEFAULT NULL,
  `status` VARCHAR(80) NOT NULL DEFAULT 'Menunggu Persetujuan',
  `is_emergency` TINYINT NOT NULL DEFAULT 0,
  `is_group_dinas` TINYINT NOT NULL DEFAULT 0,
  `is_late` TINYINT NOT NULL DEFAULT 0,
  `late_minutes` INT NOT NULL DEFAULT 0,
  `approver_nip` VARCHAR(50) DEFAULT NULL,
  `approver_name` VARCHAR(150) DEFAULT NULL,
  `approver_title` VARCHAR(150) DEFAULT NULL,
  `approver_note` TEXT,
  `approved_at` DATETIME DEFAULT NULL,
  `rejection_reason` TEXT,
  `cancellation_reason` TEXT,
  `emergency_authorizer_nip` VARCHAR(50) DEFAULT NULL,
  `emergency_authorizer_name` VARCHAR(150) DEFAULT NULL,
  `emergency_authorizer_phone` VARCHAR(50) DEFAULT NULL,
  `emergency_authorization_note` TEXT,
  `emergency_verified_at` DATETIME DEFAULT NULL,
  `scan_out_gate` VARCHAR(100) DEFAULT NULL,
  `security_officer_out` VARCHAR(150) DEFAULT NULL,
  `scan_out_time` VARCHAR(100) DEFAULT NULL,
  `scan_in_gate` VARCHAR(100) DEFAULT NULL,
  `security_officer_in` VARCHAR(150) DEFAULT NULL,
  `scan_in_time` VARCHAR(100) DEFAULT NULL,
  `document_name` VARCHAR(255) DEFAULT NULL,
  `document_url` LONGTEXT,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `tap_in_time` VARCHAR(100) DEFAULT NULL,
  `tap_in_member` VARCHAR(150) DEFAULT NULL,
  `tap_in_nip` VARCHAR(50) DEFAULT NULL,
  `arrival_reported_time` VARCHAR(100) DEFAULT NULL,
  `arrival_reported_at` VARCHAR(100) DEFAULT NULL,
  `time_frozen` TINYINT DEFAULT 0,
  INDEX `idx_tickets_applicant` (`applicant_nip`),
  INDEX `idx_tickets_approver` (`approver_nip`),
  INDEX `idx_tickets_status` (`status`),
  INDEX `idx_tickets_category` (`category`),
  INDEX `idx_tickets_created_at` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `users` (
  `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `kujang_id` VARCHAR(50) NOT NULL UNIQUE,
  `nip` VARCHAR(50) NOT NULL UNIQUE,
  `username` VARCHAR(50) NOT NULL UNIQUE,
  `name` VARCHAR(150) NOT NULL,
  `email` VARCHAR(150) NOT NULL,
  `phone` VARCHAR(50) DEFAULT NULL,
  `password` VARCHAR(255) NOT NULL DEFAULT 'KujangDemo!2026',
  `department` VARCHAR(150) NOT NULL,
  `title` VARCHAR(150) NOT NULL,
  `role` VARCHAR(80) NOT NULL,
  `role_key` VARCHAR(50) NOT NULL,
  `approver_level` INT DEFAULT 1,
  `direct_supervisor` VARCHAR(150) DEFAULT NULL,
  `supervisor` VARCHAR(150) DEFAULT NULL,
  `status` ENUM('Aktif', 'Nonaktif', 'Dicabut') NOT NULL DEFAULT 'Aktif',
  `avatar` VARCHAR(255) DEFAULT '👷‍♂️',
  `badge_color` VARCHAR(20) DEFAULT '#059669',
  `registered_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `last_login` VARCHAR(100) DEFAULT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `emergency_pin` VARCHAR(20) DEFAULT NULL,
  `telegram_chat_id` VARCHAR(64) DEFAULT NULL,
  INDEX `idx_users_role_key` (`role_key`),
  INDEX `idx_users_nip` (`nip`),
  INDEX `idx_users_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ===================================================================
-- DATA AWAL (SEED)
-- ===================================================================

INSERT IGNORE INTO `gates` (`id`, `code`, `name`, `location`, `status`) VALUES
(1, 'POS-1', 'Pos 1 Gerbang Utama', 'Akses Utama Karyawan & Kendaraan Dinas', 'Aktif'),
(2, 'POS-2', 'Pos 2 Gerbang Barat', 'Akses Area Pabrik & Poliklinik', 'Aktif'),
(3, 'POS-3', 'Pos 3 Gerbang Timur', 'Akses Gudang & Logistik', 'Aktif');

INSERT IGNORE INTO `users` (`id`, `kujang_id`, `nip`, `username`, `name`, `email`, `phone`, `password`, `department`, `title`, `role`, `role_key`, `approver_level`, `direct_supervisor`, `supervisor`, `status`, `avatar`, `badge_color`, `registered_at`, `last_login`, `created_at`, `updated_at`, `emergency_pin`) VALUES
(1, 'KJG-991024', 'PK-2024-8841', 'karyawan', 'Budi Pratama, S.T.', 'budi.pratama@pupuk-kujang.co.id', '0812-8841-0001', 'KujangDemo!2026', 'Departemen Rekayasa & Pemeliharaan', 'Staf Rekayasa Mesin', 'Karyawan', 'karyawan', 1, 'Ir. Hendra Gunawan, M.T.', 'Ir. Hendra Gunawan, M.T.', 'Aktif', '👷‍♂️', '#059669', '2026-10-15 08:00:00', 'Hari ini, 09:21 WIB', '2026-11-23 11:21:49', '2026-12-10 09:21:57', NULL),
(2, 'KJG-991025', 'PK-2024-8842', 'karyawan2', 'Arthur Morgan, S.Tr.T.', 'arthur.morgan@pupuk-kujang.co.id', '0812-8841-0006', 'KujangDemo!2026', 'Departemen Rekayasa & Pemeliharaan', 'Staf Instrumentasi & Otomasi Pabrik', 'Karyawan', 'karyawan2', 1, 'Ir. Hendra Gunawan, M.T.', 'Ir. Hendra Gunawan, M.T.', 'Aktif', '🤠', '#059669', '2026-10-20 08:00:00', 'Hari ini, 08:30 WIB', '2026-11-23 11:21:49', '2026-11-23 11:21:49', NULL),
(3, 'KJG-991026', 'PK-2024-8845', 'moreno', 'Moreno Ardiansyah, S.T.', 'moreno.ardiansyah@pupuk-kujang.co.id', '0812-8845-0010', 'KujangDemo!2026', 'Departemen Rekayasa & Pemeliharaan', 'Staf Rekayasa Pemeliharaan', 'Karyawan', 'karyawan', 1, 'Ir. Hendra Gunawan, M.T.', 'Ir. Hendra Gunawan, M.T.', 'Aktif', '👨‍🔧', '#059669', '2026-10-28 08:00:00', 'Hari ini, 08:15 WIB', '2026-11-23 11:21:49', '2026-11-23 11:21:49', NULL),
(4, 'KJG-991027', 'PK-2024-8846', 'gusti', 'Gusti Pratama, S.Tr.T.', 'gusti.pratama@pupuk-kujang.co.id', '0812-8846-0011', 'KujangDemo!2026', 'Departemen Rekayasa & Pemeliharaan', 'Staf Instrumentasi Lapangan', 'Karyawan', 'karyawan', 1, 'Dewi Sartika, S.T., M.M.', 'Dewi Sartika, S.T., M.M.', 'Aktif', '👷‍♂️', '#059669', '2026-11-02 08:00:00', 'Hari ini, 08:20 WIB', '2026-11-23 11:21:49', '2026-11-23 11:21:49', NULL),
(5, 'KJG-991028', 'PK-2024-8847', 'bima', 'Bima Arya Nugraha, S.T.', 'bima.arya@pupuk-kujang.co.id', '0812-8847-0012', 'KujangDemo!2026', 'Departemen Rekayasa & Pemeliharaan', 'Staf Sistem Kontrol Pabrik', 'Karyawan', 'karyawan', 1, 'Dewi Sartika, S.T., M.M.', 'Dewi Sartika, S.T., M.M.', 'Aktif', '👨‍💻', '#059669', '2026-11-08 08:00:00', 'Hari ini, 08:25 WIB', '2026-11-23 11:21:49', '2026-11-23 11:21:49', NULL),
(6, 'KJG-881201', 'PK-2015-1002', 'atasan1', 'Ir. Hendra Gunawan, M.T.', 'hendra.gunawan@pupuk-kujang.co.id', '0813-1122-0002', 'KujangDemo!2026', 'Departemen Rekayasa & Pemeliharaan', 'Manager Rekayasa & Pemeliharaan', 'Atasan 1 (Manager)', 'approver', 1, NULL, NULL, 'Aktif', '👔', '#0f766e', '2026-09-01 08:00:00', 'Hari ini, 07:45 WIB', '2026-11-23 11:21:49', '2026-12-09 08:04:55', '112121'),
(7, 'KJG-881202', 'PK-2012-0845', 'atasan2', 'Dewi Sartika, S.T., M.M.', 'dewi.sartika@pupuk-kujang.co.id', '0813-3344-0003', 'KujangDemo!2026', 'Departemen Rekayasa & Pemeliharaan', 'Supervisor Operasional Lapangan (Plt. Manager)', 'Atasan 2 (Supervisor / Plt)', 'approver2', 2, NULL, NULL, 'Aktif', '👩‍💼', '#0369a1', '2026-09-15 08:00:00', 'Hari ini, 08:05 WIB', '2026-11-23 11:21:49', '2026-12-07 08:31:51', '131313'),
(8, 'KJG-774419', 'SEC-2018-042', 'posjaga', 'Sertu Agus', 'pos1.security@pupuk-kujang.co.id', '0815-5566-0004', 'KujangDemo!2026', 'Departemen Pengamanan & K3', 'Petugas Pengamanan Pos 1', 'Petugas Pengamanan (Pos 1)', 'security', 1, NULL, NULL, 'Aktif', '👮', '#1d4ed8', '2026-10-05 08:00:00', 'Hari ini, 06:00 WIB', '2026-11-23 11:21:49', '2026-11-23 11:21:49', NULL),
(9, 'KJG-774420', 'SEC-2019-088', 'posjaga2', 'Kopral Dani', 'pos2.security@pupuk-kujang.co.id', '0815-5566-0008', 'KujangDemo!2026', 'Departemen Pengamanan & K3', 'Petugas Pengamanan Pos 2', 'Petugas Pengamanan (Pos 2)', 'security', 1, NULL, NULL, 'Aktif', '👮‍♂️', '#1d4ed8', '2026-10-06 08:00:00', 'Kemarin, 22:00 WIB', '2026-11-23 11:21:49', '2026-11-23 11:21:49', NULL),
(10, 'KJG-774421', 'SEC-2020-105', 'posjaga3', 'Praka Ilham', 'pos3.security@pupuk-kujang.co.id', '0815-5566-0010', 'KujangDemo!2026', 'Departemen Pengamanan & K3', 'Petugas Pengamanan Pos 3', 'Petugas Pengamanan (Pos 3)', 'security', 1, NULL, NULL, 'Aktif', '👮‍♂️', '#1d4ed8', '2026-10-07 08:00:00', 'Hari ini, 07:00 WIB', '2026-11-23 11:21:49', '2026-11-23 11:21:49', NULL),
(11, 'KJG-661009', 'ADM-2016-019', 'admin', 'Bambang Sutrisno, S.T.', 'bambang.sutrisno@pupuk-kujang.co.id', '0811-7788-0005', 'KujangDemo!2026', 'Departemen Pengamanan & K3', 'Supervisi Pengamanan & K3', 'Administrator Pengamanan & K3', 'admin', 1, NULL, NULL, 'Aktif', '🛡️', '#7c3aed', '2026-10-01 08:00:00', 'Hari ini, 08:00 WIB', '2026-11-23 11:21:49', '2026-11-23 11:21:49', NULL),
(12, 'KJG-991055', 'PK-2022-7719', 'siti', 'Siti Rahmawati, S.Tr.', 'siti.rahmawati@pupuk-kujang.co.id', '0812-7719-0022', 'KujangDemo!2026', 'Departemen Produksi Amonia-1A', 'Operator Lapangan Amonia-1A', 'Karyawan', 'karyawan', 1, 'Dr. Ahmad Subagja, M.M.', 'Dr. Ahmad Subagja, M.M.', 'Aktif', '/img/avatars/default.svg', '#059669', '2026-11-12 08:00:00', 'Kemarin, 14:15 WIB', '2026-11-23 11:21:49', '2026-12-03 14:32:48', NULL),
(13, 'KJG-881299', 'PK-2012-0543', 'ahmad', 'Dr. Ahmad Subagja, M.M.', 'ahmad.subagja@pupuk-kujang.co.id', '0813-1122-0099', 'KujangDemo!2026', 'Departemen Produksi Amonia-1A', 'Manager Produksi Amonia-1A', 'Atasan 1 (Manager)', 'approver', 1, NULL, NULL, 'Aktif', '👔', '#0f766e', '2026-09-20 08:00:00', 'Hari ini, 08:30 WIB', '2026-11-23 11:21:49', '2026-12-04 13:44:11', '121212');

INSERT IGNORE INTO `tickets` (`id`, `applicant_nip`, `applicant_name`, `applicant_phone`, `department`, `category`, `type`, `destination`, `reason`, `transport_mode`, `vehicle_plate`, `planned_exit`, `estimated_return`, `status`, `is_emergency`, `is_group_dinas`, `is_late`, `late_minutes`, `approver_nip`, `approver_name`, `approver_title`, `approver_note`, `approved_at`, `rejection_reason`, `cancellation_reason`, `emergency_authorizer_nip`, `emergency_authorizer_name`, `emergency_authorizer_phone`, `emergency_authorization_note`, `emergency_verified_at`, `scan_out_gate`, `security_officer_out`, `scan_out_time`, `scan_in_gate`, `security_officer_in`, `scan_in_time`, `document_name`, `document_url`, `created_at`, `updated_at`, `tap_in_time`, `tap_in_member`, `tap_in_nip`, `arrival_reported_time`, `arrival_reported_at`, `time_frozen`) VALUES
('IZ-20261002-001', 'PK-2024-8841', 'Budi Pratama, S.T.', NULL, 'Departemen Rekayasa & Pemeliharaan', 'Urusan Pribadi', 'Kembali ke Area', 'Poliklinik Darurat Medika', 'Penanganan alergi mendadak saat jam kerja', 'Kendaraan pribadi', NULL, '2026-11-09 09:00:00', '2026-11-09 11:40:00', 'Selesai', 1, 0, 0, 0, 'PK-2015-1002', 'Ir. Hendra Gunawan, M.T.', NULL, 'Izin darurat disetujui.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, '2026-12-07 11:25:39', 'Pos 2 Gerbang Barat', 'Kopral Dani (Pos 2)', '02 Okt 2026, 09.55 WIB (Pos 1)', NULL, NULL, '02 Okt 2026, 11.40 WIB (Pos 1)', NULL, NULL, '2026-12-07 11:25:39', '2026-12-09 08:44:42', NULL, NULL, NULL, NULL, NULL, 0),
('IZ-20261005-001', 'PK-2024-8841', 'Budi Pratama, S.T.', NULL, 'Departemen Rekayasa & Pemeliharaan', 'Dinas Kantor', 'Kembali ke Area', 'Balai Besar Uji Bahan Bandung', 'Pengujian sampel metalurgi pipa retak', 'Kendaraan dinas', NULL, '2026-11-17 08:00:00', '2026-11-17 10:30:00', 'Selesai', 0, 0, 0, 0, 'PK-2015-1002', 'Ir. Hendra Gunawan, M.T.', NULL, 'Disetujui.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Pos 1 Gerbang Utama', 'Sertu Agus (Pos 1)', '05 Okt 2026, 08.10 WIB (Pos 1)', NULL, NULL, '05 Okt 2026, 15.45 WIB (Pos 1)', NULL, NULL, '2026-12-07 11:25:39', '2026-12-09 08:44:42', NULL, NULL, NULL, NULL, NULL, 0),
('IZ-20261007-004', 'PK-2024-8841', 'Budi Pratama, S.T.', NULL, 'Departemen Rekayasa & Pemeliharaan', 'Dinas Kantor', 'Kembali ke Area', 'Gudang Logistik Ciampei', 'Pengecekan spesifikasi valve dan seal cadangan', 'Kendaraan dinas', NULL, '2026-11-25 09:00:00', '2026-11-25 11:30:00', 'Selesai', 0, 0, 0, 0, 'PK-2015-1002', 'Ir. Hendra Gunawan, M.T.', NULL, 'Disetujui. Selesai tepat waktu.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Pos 3 Gerbang Timur', 'Praka Ilham (Pos 3)', '07 Okt 2026, 09.00 WIB (Pos 3 Gerbang Timur)', NULL, NULL, '07 Okt 2026, 11.50 WIB (Pos 3 Gerbang Timur)', NULL, NULL, '2026-12-07 11:25:39', '2026-12-09 08:44:42', NULL, NULL, NULL, NULL, NULL, 0),
('IZ-20261009-002', 'PK-2024-8841', 'Budi Pratama, S.T.', NULL, 'Departemen Rekayasa & Pemeliharaan', 'Urusan Pribadi', 'Pulang Mendahului', 'Rumah (keperluan keluarga)', 'Urusan keluarga mendesak di rumah', 'Kendaraan pribadi', NULL, '2026-12-03 10:00:00', '2026-12-03 12:00:00', 'Selesai', 0, 0, 0, 0, 'PK-2015-1002', 'Ir. Hendra Gunawan, M.T.', NULL, 'Disetujui. Semoga urusan keluarga lekas terselesaikan dengan baik.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Pos 1 Gerbang Utama', NULL, '06 Nov 2026, 10.05 WIB (Pos 1 Gerbang Utama)', NULL, NULL, NULL, NULL, NULL, '2026-12-07 11:25:39', '2026-12-09 08:44:42', NULL, NULL, NULL, NULL, NULL, 0),
('IZ-20261012-005', 'PK-2024-8841', 'Budi Pratama, S.T.', NULL, 'Departemen Rekayasa & Pemeliharaan', 'Dinas Kantor', 'Kembali ke Area', 'Kantor Distributor Bekasi', 'Serah terima invoice dan dokumen garansi komponen teknis', 'Kendaraan dinas', NULL, '2026-12-04 13:00:00', '2026-12-04 15:30:00', 'Selesai', 0, 1, 1, 15, 'PK-2015-1002', 'Ir. Hendra Gunawan, M.T.', NULL, 'Kembali terlambat 10 menit dikarenakan kepadatan jalur arteri Cikampek.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Pos 1 Gerbang Utama', 'Sertu Agus (Pos 1)', '12 Okt 2026, 10.04 WIB (Pos 1)', NULL, NULL, '12 Okt 2026, 12.10 WIB (Pos 1)', NULL, NULL, '2026-12-07 11:25:39', '2026-12-09 08:44:42', NULL, NULL, NULL, NULL, NULL, 0),
('IZ-20261014-003', 'PK-2024-8841', 'Budi Pratama, S.T.', NULL, 'Departemen Rekayasa & Pemeliharaan', 'Urusan Pribadi', 'Kembali ke Area', 'RSUD Karawang', 'Pemeriksaan laboratorium lanjutan', 'Kendaraan pribadi', NULL, '2026-12-05 09:00:00', '2026-12-05 11:00:00', 'Selesai', 0, 0, 0, 0, 'PK-2015-1002', 'Ir. Hendra Gunawan, M.T.', NULL, 'Disetujui.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Pos 2 Gerbang Barat', 'Kopral Dani (Pos 2)', '14 Okt 2026, 13.02 WIB (Pos 2 Gerbang Barat)', NULL, NULL, '14 Okt 2026, 14.25 WIB (Pos 2 Gerbang Barat)', NULL, NULL, '2026-12-07 11:25:39', '2026-12-09 08:44:42', NULL, NULL, NULL, NULL, NULL, 0),
('IZ-20261016-006', 'PK-2024-8841', 'Budi Pratama, S.T.', NULL, 'Departemen Rekayasa & Pemeliharaan', 'Dinas Kantor', 'Kembali ke Area', 'Pelabuhan Cirebon', 'Pemeriksaan pengapalan kargo suku cadang pompa industri', 'Kendaraan dinas', NULL, '2026-12-07 08:30:00', '2026-12-07 10:45:00', 'Selesai', 1, 0, 0, 0, 'PK-2015-1002', 'Ir. Hendra Gunawan, M.T.', NULL, 'Disetujui. Selesai tepat waktu.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, '2026-12-07 11:25:39', 'Pos 1 Gerbang Utama', 'Sertu Agus (Pos 1)', '16 Okt 2026, 09.05 WIB (Pos 1)', NULL, NULL, '16 Okt 2026, 10.55 WIB (Pos 1)', NULL, NULL, '2026-12-07 11:25:39', '2026-12-09 08:44:42', NULL, NULL, NULL, NULL, NULL, 0),
('IZ-20261019-013', 'PK-2024-8841', 'Budi Pratama, S.T.', NULL, 'Departemen Rekayasa & Pemeliharaan', 'Dinas Kantor', 'Kembali ke Area', 'PT Rekayasa Industri, Cikampek', 'Koordinasi perbaikan pompa P-204', 'Kendaraan dinas', NULL, '2026-12-07 10:00:00', '2026-12-07 13:00:00', 'Selesai', 0, 0, 0, 0, 'PK-2015-1002', 'Ir. Hendra Gunawan, M.T.', 'Manajer Rekayasa & Pemeliharaan', 'Disetujui. Koordinasikan hasil pemeriksaan setelah kembali.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Pos 1 Gerbang Utama', 'Sertu Agus (Pos 1)', '19 Okt 2026, 10.05 WIB (Pos 1 Gerbang Utama)', NULL, NULL, '19 Okt 2026, 12.50 WIB (Pos 1 Gerbang Utama)', NULL, NULL, '2026-12-07 11:25:38', '2026-12-09 08:44:42', NULL, NULL, NULL, NULL, NULL, 0);

INSERT IGNORE INTO `ticket_members` (`id`, `ticket_id`, `nip`, `name`, `department`, `role`, `status`, `created_at`) VALUES
(1, 'IZ-20261012-005', 'PK-2024-8842', 'Arthur Morgan, S.Tr.T.', 'Departemen Rekayasa & Pemeliharaan', 'Anggota', 'aktif', '2026-11-23 11:21:49');

INSERT IGNORE INTO `ticket_timeline` (`id`, `ticket_id`, `event`, `event_time`, `actor_by`, `description`, `gate`, `created_at`) VALUES
(352, 'IZ-20261002-001', 'Pengajuan Darurat', '02 Okt 2026, 09.50 WIB', 'Budi Pratama', 'Pengajuan darurat poliklinik.', NULL, '2026-12-01 14:46:09'),
(354, 'IZ-20261002-001', 'Otorisasi Atasan', '02 Okt 2026, 09.52 WIB', 'Ir. Hendra Gunawan, M.T.', 'Otorisasi darurat.', NULL, '2026-12-01 14:46:09'),
(356, 'IZ-20261002-001', 'Scan Out', '02 Okt 2026, 09.55 WIB', 'Pos 1', 'Keluar area.', NULL, '2026-12-01 14:46:09'),
(357, 'IZ-20261002-001', 'Tap In', '02 Okt 2026, 11.40 WIB', 'Pos 1', 'Kembali ke area.', NULL, '2026-12-01 14:46:09'),
(350, 'IZ-20261005-001', 'Pengajuan Dibuat', '05 Okt 2026, 07.15 WIB', 'Budi Pratama', 'Izin dinas.', NULL, '2026-12-01 14:46:09'),
(351, 'IZ-20261005-001', 'Disetujui', '05 Okt 2026, 07.30 WIB', 'Ir. Hendra Gunawan, M.T.', 'Disetujui.', NULL, '2026-12-01 14:46:09'),
(353, 'IZ-20261005-001', 'Scan Out', '05 Okt 2026, 08.10 WIB', 'Pos 1', 'Keluar area.', NULL, '2026-12-01 14:46:09'),
(355, 'IZ-20261005-001', 'Tap In', '05 Okt 2026, 15.45 WIB', 'Pos 1', 'Kembali tepat waktu.', NULL, '2026-12-01 14:46:09'),
(25, 'IZ-20261007-004', 'Pengajuan Dibuat', '07 Okt 2026, 08.20 WIB', 'Budi Pratama, S.T.', 'Izin dinas.', NULL, '2026-11-23 11:21:49'),
(26, 'IZ-20261007-004', 'Disetujui', '07 Okt 2026, 08.40 WIB', 'Ir. Hendra Gunawan, M.T.', 'Disetujui.', NULL, '2026-11-23 11:21:49'),
(27, 'IZ-20261007-004', 'Scan Out', '07 Okt 2026, 09.00 WIB', 'Praka Ilham (Pos 3)', 'Keluar gerbang timur.', 'Pos 3 Gerbang Timur', '2026-11-23 11:21:49'),
(28, 'IZ-20261007-004', 'Tap In', '07 Okt 2026, 11.50 WIB', 'Praka Ilham (Pos 3)', 'Kembali tepat waktu.', 'Pos 3 Gerbang Timur', '2026-11-23 11:21:49'),
(22, 'IZ-20261009-002', 'Pengajuan Dibuat', '06 Nov 2026, 09.40 WIB', 'Budi Pratama, S.T.', 'Pengajuan izin pulang mendahului.', NULL, '2026-11-23 11:21:49'),
(23, 'IZ-20261009-002', 'Disetujui Atasan', '06 Nov 2026, 09.50 WIB', 'Ir. Hendra Gunawan, M.T.', 'Disetujui untuk pulang mendahului.', NULL, '2026-11-23 11:21:49'),
(24, 'IZ-20261009-002', 'Scan Out Pos Jaga', '06 Nov 2026, 10.05 WIB', 'Pos 1 Gerbang Utama', 'Scan kartu keluar gerbang oleh petugas keamanan.', 'Pos 1 Gerbang Utama', '2026-11-23 11:21:49'),
(18, 'IZ-20261012-005', 'Pengajuan Dibuat', '12 Okt 2026, 09.00 WIB', 'Budi Pratama, S.T.', 'Izin dinas rombongan.', NULL, '2026-11-23 11:21:49'),
(19, 'IZ-20261012-005', 'Disetujui', '12 Okt 2026, 09.20 WIB', 'Ir. Hendra Gunawan, M.T.', 'Disetujui.', NULL, '2026-11-23 11:21:49'),
(20, 'IZ-20261012-005', 'Scan Out', '12 Okt 2026, 10.04 WIB', 'Pos 1', 'Keluar area.', 'Pos 1 Gerbang Utama', '2026-11-23 11:21:49'),
(21, 'IZ-20261012-005', 'Tap In Terlambat', '12 Okt 2026, 12.10 WIB', 'Pos 1', 'Karyawan kembali 10 menit melewati estimasi 12.00 WIB.', 'Pos 1 Gerbang Utama', '2026-11-23 11:21:49'),
(14, 'IZ-20261014-003', 'Pengajuan Dibuat', '14 Okt 2026, 11.30 WIB', 'Budi Pratama, S.T.', 'Izin urusan pribadi.', NULL, '2026-11-23 11:21:49'),
(15, 'IZ-20261014-003', 'Disetujui', '14 Okt 2026, 11.45 WIB', 'Ir. Hendra Gunawan, M.T.', 'Disetujui.', NULL, '2026-11-23 11:21:49'),
(16, 'IZ-20261014-003', 'Scan Out', '14 Okt 2026, 13.02 WIB', 'Kopral Dani (Pos 2)', 'Keluar gerbang barat.', 'Pos 2 Gerbang Barat', '2026-11-23 11:21:49'),
(17, 'IZ-20261014-003', 'Tap In', '14 Okt 2026, 14.25 WIB', 'Kopral Dani (Pos 2)', 'Kembali tepat waktu.', 'Pos 2 Gerbang Barat', '2026-11-23 11:21:49'),
(10, 'IZ-20261016-006', 'Pengajuan Dibuat', '16 Okt 2026, 08.15 WIB', 'Budi Pratama, S.T.', 'Pengajuan izin dinas darurat.', NULL, '2026-11-23 11:21:49'),
(11, 'IZ-20261016-006', 'Disetujui', '16 Okt 2026, 08.30 WIB', 'Ir. Hendra Gunawan, M.T.', 'Disetujui.', NULL, '2026-11-23 11:21:49'),
(12, 'IZ-20261016-006', 'Scan Out', '16 Okt 2026, 09.05 WIB', 'Pos 1', 'Karyawan keluar.', 'Pos 1 Gerbang Utama', '2026-11-23 11:21:49'),
(13, 'IZ-20261016-006', 'Tap In', '16 Okt 2026, 10.55 WIB', 'Pos 1', 'Kembali ke area tepat waktu.', 'Pos 1 Gerbang Utama', '2026-11-23 11:21:49'),
(33, 'IZ-20261016-006', 'Tap In Kartu (Kembali Terlambat)', '23 Nov 2026, 14.50 WIB', 'Sertu Agus (Pos 1) (Pos 1 Gerbang Utama)', 'Karyawan tiba kembali di kawasan pabrik melalui Pos 1 Gerbang Utama MELEWATI estimasi waktu kembali (Terlambat). Petugas: Sertu Agus. QR code dinonaktifkan permanen.', 'Pos 1 Gerbang Utama', '2026-11-23 14:50:52'),
(34, 'IZ-20261016-006', 'Tap In Kartu (Kembali Terlambat)', '23 Nov 2026, 14.51 WIB', 'Sertu Agus (Pos 1) (Pos 1 Gerbang Utama)', 'Karyawan tiba kembali di kawasan pabrik melalui Pos 1 Gerbang Utama MELEWATI estimasi waktu kembali (Terlambat). Petugas: Sertu Agus. QR code dinonaktifkan permanen.', 'Pos 1 Gerbang Utama', '2026-11-23 14:51:01'),
(35, 'IZ-20261016-006', 'Tap In Kartu (Kembali Terlambat)', '23 Nov 2026, 14.54 WIB', 'Sertu Agus (Pos 1) (Pos 1 Gerbang Utama)', 'Karyawan tiba kembali di kawasan pabrik melalui Pos 1 Gerbang Utama MELEWATI estimasi waktu kembali (Terlambat). Petugas: Sertu Agus. QR code dinonaktifkan permanen.', 'Pos 1 Gerbang Utama', '2026-11-23 14:54:16'),
(6, 'IZ-20261019-013', 'Pengajuan diajukan', '19 Okt 2026, 09.20 WIB', 'Budi Pratama, S.T.', 'Dinas Kantor — Kembali ke Area', NULL, '2026-11-23 11:21:49'),
(7, 'IZ-20261019-013', 'Disetujui oleh atasan', '19 Okt 2026, 09.35 WIB', 'Ir. Hendra Gunawan, M.T. — Manajer Rekayasa & Pemeliharaan', 'Disetujui. Koordinasikan hasil pemeriksaan setelah kembali.', NULL, '2026-11-23 11:21:49'),
(8, 'IZ-20261019-013', 'Scan Out tercatat', '19 Okt 2026, 10.05 WIB', 'Sertu Agus (Pos 1)', 'Pos 1 — Karyawan meninggalkan area', 'Pos 1 Gerbang Utama', '2026-11-23 11:21:49'),
(9, 'IZ-20261019-013', 'Tap In tercatat', '19 Okt 2026, 12.50 WIB', 'Sertu Agus (Pos 1)', 'Pos 1 — Karyawan kembali ke area pabrik', 'Pos 1 Gerbang Utama', '2026-11-23 11:21:49');
