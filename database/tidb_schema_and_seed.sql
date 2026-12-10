-- SAKTI GatePass — Skema & Data Awal untuk TiDB Cloud (MySQL 8 Compatible)
CREATE DATABASE IF NOT EXISTS `db_perizinan_kujang`;
USE `db_perizinan_kujang`;

CREATE TABLE IF NOT EXISTS `gates` (
  `id` int NOT NULL AUTO_INCREMENT,
  `code` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `location` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `status` enum('Aktif','Nonaktif') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Aktif',
  `created_at` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `code` (`code`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `notifications` (
  `id` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `recipient_role` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `recipient_nip` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `recipient_name` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `actor_source` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT 'system',
  `type` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT 'info',
  `priority` enum('normal','high') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT 'normal',
  `title` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `message` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `ticket_id` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `event_id` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `is_read` tinyint(1) NOT NULL DEFAULT '0',
  `created_at` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_notif_recipient` (`recipient_role`,`recipient_nip`),
  KEY `idx_notif_is_read` (`is_read`),
  KEY `idx_notif_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ticket_arrival_proofs` (
  `id` int NOT NULL AUTO_INCREMENT,
  `ticket_id` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `photo_url` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `caption` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `uploaded_at` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_proof_ticket` (`ticket_id`)
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ticket_extensions` (
  `id` int NOT NULL AUTO_INCREMENT,
  `ticket_id` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `new_estimated_return` datetime NOT NULL,
  `extension_reason` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` enum('Menunggu Persetujuan','Disetujui','Ditolak','Dibatalkan') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Menunggu Persetujuan',
  `approver_nip` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `approver_name` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `approver_note` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `requested_at` datetime DEFAULT CURRENT_TIMESTAMP,
  `decided_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_ext_ticket` (`ticket_id`),
  KEY `idx_ext_status` (`status`)
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ticket_members` (
  `id` int NOT NULL AUTO_INCREMENT,
  `ticket_id` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `nip` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `department` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `role` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT 'Anggota',
  `status` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT 'aktif',
  `created_at` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_members_ticket` (`ticket_id`),
  KEY `idx_members_nip` (`nip`)
) ENGINE=InnoDB AUTO_INCREMENT=14 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ticket_soft_deletes` (
  `id` int NOT NULL AUTO_INCREMENT,
  `ticket_id` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `deleted_by_role` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `deleted_by_nip` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `deleted_at` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_ticket_actor` (`ticket_id`,`deleted_by_role`,`deleted_by_nip`),
  KEY `idx_softdel_ticket` (`ticket_id`)
) ENGINE=InnoDB AUTO_INCREMENT=5310 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ticket_timeline` (
  `id` int NOT NULL AUTO_INCREMENT,
  `ticket_id` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `event` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `event_time` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `actor_by` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `gate` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_timeline_ticket` (`ticket_id`)
) ENGINE=InnoDB AUTO_INCREMENT=595 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `tickets` (
  `id` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `applicant_nip` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `applicant_name` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `applicant_phone` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `department` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `category` enum('Dinas Kantor','Urusan Pribadi') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Dinas Kantor',
  `type` enum('Kembali ke Area','Pulang Mendahului') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Kembali ke Area',
  `destination` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `reason` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `transport_mode` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT 'Kendaraan dinas',
  `vehicle_plate` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `planned_exit` datetime NOT NULL,
  `estimated_return` datetime NOT NULL,
  `status` varchar(80) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Menunggu Persetujuan',
  `is_emergency` tinyint(1) NOT NULL DEFAULT '0',
  `is_group_dinas` tinyint(1) NOT NULL DEFAULT '0',
  `is_late` tinyint(1) NOT NULL DEFAULT '0',
  `late_minutes` int NOT NULL DEFAULT '0',
  `approver_nip` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `approver_name` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `approver_title` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `approver_note` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `approved_at` datetime DEFAULT NULL,
  `rejection_reason` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `cancellation_reason` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `emergency_authorizer_nip` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `emergency_authorizer_name` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `emergency_authorizer_phone` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `emergency_authorization_note` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `emergency_verified_at` datetime DEFAULT NULL,
  `scan_out_gate` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `security_officer_out` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `scan_out_time` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `scan_in_gate` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `security_officer_in` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `scan_in_time` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `document_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `document_url` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `created_at` datetime DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `tap_in_time` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `tap_in_member` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `tap_in_nip` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `arrival_reported_time` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `arrival_reported_at` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `time_frozen` tinyint(1) DEFAULT '0',
  PRIMARY KEY (`id`),
  KEY `idx_tickets_applicant` (`applicant_nip`),
  KEY `idx_tickets_approver` (`approver_nip`),
  KEY `idx_tickets_status` (`status`),
  KEY `idx_tickets_category` (`category`),
  KEY `idx_tickets_created_at` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `users` (
  `id` int NOT NULL AUTO_INCREMENT,
  `kujang_id` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `nip` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `username` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `email` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `phone` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `password` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT '123',
  `department` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `title` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `role` varchar(80) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `role_key` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `approver_level` int DEFAULT '1',
  `direct_supervisor` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `supervisor` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `status` enum('Aktif','Nonaktif','Dicabut') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Aktif',
  `avatar` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT '├░┼©ÔÇÿ┬¿├óÔé¼┬ì├░┼©ÔÇÖ┬╝',
  `badge_color` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT '#059669',
  `registered_at` datetime DEFAULT CURRENT_TIMESTAMP,
  `last_login` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `emergency_pin` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `kujang_id` (`kujang_id`),
  UNIQUE KEY `nip` (`nip`),
  UNIQUE KEY `username` (`username`),
  KEY `idx_users_role_key` (`role_key`),
  KEY `idx_users_nip` (`nip`),
  KEY `idx_users_status` (`status`)
) ENGINE=InnoDB AUTO_INCREMENT=14 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO `users` (`id`, `kujang_id`, `nip`, `username`, `name`, `email`, `phone`, `password`, `department`, `title`, `role`, `role_key`, `approver_level`, `direct_supervisor`, `supervisor`, `status`, `avatar`, `badge_color`, `registered_at`, `last_login`, `created_at`, `updated_at`, `emergency_pin`) VALUES (1, 'KJG-991024', 'PK-2024-8841', 'karyawan', 'Budi Pratama, S.T.', 'budi.pratama@pupuk-kujang.co.id', '0812-8841-0001', '123', 'Departemen Rekayasa & Pemeliharaan', 'Staf Rekayasa Mesin', 'Karyawan', 'karyawan', 1, 'Ir. Hendra Gunawan, M.T.', 'Ir. Hendra Gunawan, M.T.', 'Aktif', '├░┼©ÔÇÿ┬¿├óÔé¼┬ì├░┼©ÔÇÖ┬╝', '#059669', '2026-10-15 08:00:00', 'Hari ini, 09:21 WIB', '2026-11-23 11:21:49', '2026-12-10 09:21:57', NULL);
INSERT IGNORE INTO `users` (`id`, `kujang_id`, `nip`, `username`, `name`, `email`, `phone`, `password`, `department`, `title`, `role`, `role_key`, `approver_level`, `direct_supervisor`, `supervisor`, `status`, `avatar`, `badge_color`, `registered_at`, `last_login`, `created_at`, `updated_at`, `emergency_pin`) VALUES (2, 'KJG-991025', 'PK-2024-8842', 'karyawan2', 'Arthur Morgan, S.Tr.T.', 'arthur.morgan@pupuk-kujang.co.id', '0812-8841-0006', '123', 'Departemen Rekayasa & Pemeliharaan', 'Staf Instrumentasi & Otomasi Pabrik', 'Karyawan', 'karyawan2', 1, 'Ir. Hendra Gunawan, M.T.', 'Ir. Hendra Gunawan, M.T.', 'Aktif', '├░┼©┬ñ┬á', '#059669', '2026-10-20 08:00:00', 'Hari ini, 08:30 WIB', '2026-11-23 11:21:49', '2026-11-23 11:21:49', NULL);
INSERT IGNORE INTO `users` (`id`, `kujang_id`, `nip`, `username`, `name`, `email`, `phone`, `password`, `department`, `title`, `role`, `role_key`, `approver_level`, `direct_supervisor`, `supervisor`, `status`, `avatar`, `badge_color`, `registered_at`, `last_login`, `created_at`, `updated_at`, `emergency_pin`) VALUES (3, 'KJG-991026', 'PK-2024-8845', 'moreno', 'Moreno Ardiansyah, S.T.', 'moreno.ardiansyah@pupuk-kujang.co.id', '0812-8845-0010', '123', 'Departemen Rekayasa & Pemeliharaan', 'Staf Rekayasa Pemeliharaan', 'Karyawan', 'karyawan', 1, 'Ir. Hendra Gunawan, M.T.', 'Ir. Hendra Gunawan, M.T.', 'Aktif', '├░┼©ÔÇÿ┬¿├óÔé¼┬ì├░┼©ÔÇØ┬º', '#059669', '2026-10-28 08:00:00', 'Hari ini, 08:15 WIB', '2026-11-23 11:21:49', '2026-11-23 11:21:49', NULL);
INSERT IGNORE INTO `users` (`id`, `kujang_id`, `nip`, `username`, `name`, `email`, `phone`, `password`, `department`, `title`, `role`, `role_key`, `approver_level`, `direct_supervisor`, `supervisor`, `status`, `avatar`, `badge_color`, `registered_at`, `last_login`, `created_at`, `updated_at`, `emergency_pin`) VALUES (4, 'KJG-991027', 'PK-2024-8846', 'gusti', 'Gusti Pratama, S.Tr.T.', 'gusti.pratama@pupuk-kujang.co.id', '0812-8846-0011', '123', 'Departemen Rekayasa & Pemeliharaan', 'Staf Instrumentasi Lapangan', 'Karyawan', 'karyawan', 1, 'Dewi Sartika, S.T., M.M.', 'Dewi Sartika, S.T., M.M.', 'Aktif', '├░┼©ÔÇÿ┬¿├óÔé¼┬ì├░┼©ÔÇÖ┬╝', '#059669', '2026-11-02 08:00:00', 'Hari ini, 08:20 WIB', '2026-11-23 11:21:49', '2026-11-23 11:21:49', NULL);
INSERT IGNORE INTO `users` (`id`, `kujang_id`, `nip`, `username`, `name`, `email`, `phone`, `password`, `department`, `title`, `role`, `role_key`, `approver_level`, `direct_supervisor`, `supervisor`, `status`, `avatar`, `badge_color`, `registered_at`, `last_login`, `created_at`, `updated_at`, `emergency_pin`) VALUES (5, 'KJG-991028', 'PK-2024-8847', 'bima', 'Bima Arya Nugraha, S.T.', 'bima.arya@pupuk-kujang.co.id', '0812-8847-0012', '123', 'Departemen Rekayasa & Pemeliharaan', 'Staf Sistem Kontrol Pabrik', 'Karyawan', 'karyawan', 1, 'Dewi Sartika, S.T., M.M.', 'Dewi Sartika, S.T., M.M.', 'Aktif', '├░┼©ÔÇÿ┬À├óÔé¼┬ì├óÔäóÔÇÜ├»┬©┬Å', '#059669', '2026-11-08 08:00:00', 'Hari ini, 08:25 WIB', '2026-11-23 11:21:49', '2026-11-23 11:21:49', NULL);
INSERT IGNORE INTO `users` (`id`, `kujang_id`, `nip`, `username`, `name`, `email`, `phone`, `password`, `department`, `title`, `role`, `role_key`, `approver_level`, `direct_supervisor`, `supervisor`, `status`, `avatar`, `badge_color`, `registered_at`, `last_login`, `created_at`, `updated_at`, `emergency_pin`) VALUES (6, 'KJG-881201', 'PK-2015-1002', 'atasan1', 'Ir. Hendra Gunawan, M.T.', 'hendra.gunawan@pupuk-kujang.co.id', '0813-1122-0002', '123', 'Departemen Rekayasa & Pemeliharaan', 'Manager Rekayasa & Pemeliharaan', 'Atasan 1 (Manager)', 'approver', 1, NULL, NULL, 'Aktif', '├░┼©ÔÇÿÔÇØ', '#0f766e', '2026-09-01 08:00:00', 'Hari ini, 07:45 WIB', '2026-11-23 11:21:49', '2026-12-09 08:04:55', '112121');
INSERT IGNORE INTO `users` (`id`, `kujang_id`, `nip`, `username`, `name`, `email`, `phone`, `password`, `department`, `title`, `role`, `role_key`, `approver_level`, `direct_supervisor`, `supervisor`, `status`, `avatar`, `badge_color`, `registered_at`, `last_login`, `created_at`, `updated_at`, `emergency_pin`) VALUES (7, 'KJG-881202', 'PK-2012-0845', 'atasan2', 'Dewi Sartika, S.T., M.M.', 'dewi.sartika@pupuk-kujang.co.id', '0813-3344-0003', '123', 'Departemen Rekayasa & Pemeliharaan', 'Supervisor Operasional Lapangan (Plt. Manager)', 'Atasan 2 (Supervisor / Plt)', 'approver2', 2, NULL, NULL, 'Aktif', '├░┼©ÔÇÿ┬®├óÔé¼┬ì├░┼©ÔÇÖ┬╝', '#0369a1', '2026-09-15 08:00:00', 'Hari ini, 08:05 WIB', '2026-11-23 11:21:49', '2026-12-07 08:31:51', '131313');
INSERT IGNORE INTO `users` (`id`, `kujang_id`, `nip`, `username`, `name`, `email`, `phone`, `password`, `department`, `title`, `role`, `role_key`, `approver_level`, `direct_supervisor`, `supervisor`, `status`, `avatar`, `badge_color`, `registered_at`, `last_login`, `created_at`, `updated_at`, `emergency_pin`) VALUES (8, 'KJG-774419', 'SEC-2018-042', 'posjaga', 'Sertu Agus', 'pos1.security@pupuk-kujang.co.id', '0815-5566-0004', '123', 'Departemen Pengamanan & K3', 'Petugas Pengamanan Pos 1', 'Petugas Pengamanan (Pos 1)', 'security', 1, NULL, NULL, 'Aktif', '├░┼©ÔÇÿ┬«', '#1d4ed8', '2026-10-05 08:00:00', 'Hari ini, 06:00 WIB', '2026-11-23 11:21:49', '2026-11-23 11:21:49', NULL);
INSERT IGNORE INTO `users` (`id`, `kujang_id`, `nip`, `username`, `name`, `email`, `phone`, `password`, `department`, `title`, `role`, `role_key`, `approver_level`, `direct_supervisor`, `supervisor`, `status`, `avatar`, `badge_color`, `registered_at`, `last_login`, `created_at`, `updated_at`, `emergency_pin`) VALUES (9, 'KJG-774420', 'SEC-2019-088', 'posjaga2', 'Kopral Dani', 'pos2.security@pupuk-kujang.co.id', '0815-5566-0008', '123', 'Departemen Pengamanan & K3', 'Petugas Pengamanan Pos 2', 'Petugas Pengamanan (Pos 2)', 'security', 1, NULL, NULL, 'Aktif', '├░┼©ÔÇÿ┬«├óÔé¼┬ì├óÔäóÔÇÜ├»┬©┬Å', '#1d4ed8', '2026-10-06 08:00:00', 'Kemarin, 22:00 WIB', '2026-11-23 11:21:49', '2026-11-23 11:21:49', NULL);
INSERT IGNORE INTO `users` (`id`, `kujang_id`, `nip`, `username`, `name`, `email`, `phone`, `password`, `department`, `title`, `role`, `role_key`, `approver_level`, `direct_supervisor`, `supervisor`, `status`, `avatar`, `badge_color`, `registered_at`, `last_login`, `created_at`, `updated_at`, `emergency_pin`) VALUES (10, 'KJG-774421', 'SEC-2020-105', 'posjaga3', 'Praka Ilham', 'pos3.security@pupuk-kujang.co.id', '0815-5566-0010', '123', 'Departemen Pengamanan & K3', 'Petugas Pengamanan Pos 3', 'Petugas Pengamanan (Pos 3)', 'security', 1, NULL, NULL, 'Aktif', '├░┼©ÔÇÿ┬«├óÔé¼┬ì├óÔäóÔÇÜ├»┬©┬Å', '#1d4ed8', '2026-10-07 08:00:00', 'Hari ini, 07:00 WIB', '2026-11-23 11:21:49', '2026-11-23 11:21:49', NULL);
INSERT IGNORE INTO `users` (`id`, `kujang_id`, `nip`, `username`, `name`, `email`, `phone`, `password`, `department`, `title`, `role`, `role_key`, `approver_level`, `direct_supervisor`, `supervisor`, `status`, `avatar`, `badge_color`, `registered_at`, `last_login`, `created_at`, `updated_at`, `emergency_pin`) VALUES (11, 'KJG-661009', 'ADM-2016-019', 'admin', 'Bambang Sutrisno, S.T.', 'bambang.sutrisno@pupuk-kujang.co.id', '0811-7788-0005', '123', 'Departemen Pengamanan & K3', 'Supervisi Pengamanan & K3', 'Administrator Pengamanan & K3', 'admin', 1, NULL, NULL, 'Aktif', '├░┼©ÔÇ║┬í├»┬©┬Å', '#7c3aed', '2026-10-01 08:00:00', 'Hari ini, 08:00 WIB', '2026-11-23 11:21:49', '2026-11-23 11:21:49', NULL);
INSERT IGNORE INTO `users` (`id`, `kujang_id`, `nip`, `username`, `name`, `email`, `phone`, `password`, `department`, `title`, `role`, `role_key`, `approver_level`, `direct_supervisor`, `supervisor`, `status`, `avatar`, `badge_color`, `registered_at`, `last_login`, `created_at`, `updated_at`, `emergency_pin`) VALUES (12, 'KJG-991055', 'PK-2022-7719', 'siti', 'Siti Rahmawati, S.Tr.', 'siti.rahmawati@pupuk-kujang.co.id', '0812-7719-0022', '123', 'Departemen Produksi Amonia-1A', 'Operator Lapangan Amonia-1A', 'Karyawan', 'karyawan', 1, 'Dr. Ahmad Subagja, M.M.', 'Dr. Ahmad Subagja, M.M.', 'Aktif', '/img/avatars/default.svg', '#059669', '2026-11-12 08:00:00', 'Kemarin, 14:15 WIB', '2026-11-23 11:21:49', '2026-12-03 14:32:48', NULL);
INSERT IGNORE INTO `users` (`id`, `kujang_id`, `nip`, `username`, `name`, `email`, `phone`, `password`, `department`, `title`, `role`, `role_key`, `approver_level`, `direct_supervisor`, `supervisor`, `status`, `avatar`, `badge_color`, `registered_at`, `last_login`, `created_at`, `updated_at`, `emergency_pin`) VALUES (13, 'KJG-881299', 'PK-2012-0543', 'ahmad', 'Dr. Ahmad Subagja, M.M.', 'ahmad.subagja@pupuk-kujang.co.id', '0813-1122-0099', '123', 'Departemen Produksi Amonia-1A', 'Manager Produksi Amonia-1A', 'Atasan 1 (Manager)', 'approver', 1, NULL, NULL, 'Aktif', '├░┼©ÔÇÿÔÇØ', '#0f766e', '2026-09-20 08:00:00', 'Hari ini, 08:30 WIB', '2026-11-23 11:21:49', '2026-12-04 13:44:11', '121212');

INSERT IGNORE INTO `tickets` (`id`, `applicant_nip`, `applicant_name`, `applicant_phone`, `department`, `category`, `type`, `destination`, `reason`, `transport_mode`, `vehicle_plate`, `planned_exit`, `estimated_return`, `status`, `is_emergency`, `is_group_dinas`, `is_late`, `late_minutes`, `approver_nip`, `approver_name`, `approver_title`, `approver_note`, `approved_at`, `rejection_reason`, `cancellation_reason`, `emergency_authorizer_nip`, `emergency_authorizer_name`, `emergency_authorizer_phone`, `emergency_authorization_note`, `emergency_verified_at`, `scan_out_gate`, `security_officer_out`, `scan_out_time`, `scan_in_gate`, `security_officer_in`, `scan_in_time`, `document_name`, `document_url`, `created_at`, `updated_at`, `tap_in_time`, `tap_in_member`, `tap_in_nip`, `arrival_reported_time`, `arrival_reported_at`, `time_frozen`) VALUES ('IZ-20261002-001', 'PK-2024-8841', 'Budi Pratama, S.T.', NULL, 'Departemen Rekayasa & Pemeliharaan', 'Urusan Pribadi', 'Kembali ke Area', 'Poliklinik Darurat Medika', 'Penanganan alergi mendadak saat jam kerja', 'Kendaraan pribadi', NULL, '2026-11-09 09:00:00', '2026-11-09 11:40:00', 'Selesai', 1, 0, 0, 0, 'PK-2015-1002', 'Ir. Hendra Gunawan, M.T.', NULL, 'Izin darurat disetujui.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, '2026-12-07 11:25:39', 'Pos 2 Gerbang Barat', 'Kopral Dani (Pos 2)', '02 Okt 2026, 09.55 WIB (Pos 1)', NULL, NULL, '02 Okt 2026, 11.40 WIB (Pos 1)', NULL, NULL, '2026-12-07 11:25:39', '2026-12-09 08:44:42', NULL, NULL, NULL, NULL, NULL, 0);
INSERT IGNORE INTO `tickets` (`id`, `applicant_nip`, `applicant_name`, `applicant_phone`, `department`, `category`, `type`, `destination`, `reason`, `transport_mode`, `vehicle_plate`, `planned_exit`, `estimated_return`, `status`, `is_emergency`, `is_group_dinas`, `is_late`, `late_minutes`, `approver_nip`, `approver_name`, `approver_title`, `approver_note`, `approved_at`, `rejection_reason`, `cancellation_reason`, `emergency_authorizer_nip`, `emergency_authorizer_name`, `emergency_authorizer_phone`, `emergency_authorization_note`, `emergency_verified_at`, `scan_out_gate`, `security_officer_out`, `scan_out_time`, `scan_in_gate`, `security_officer_in`, `scan_in_time`, `document_name`, `document_url`, `created_at`, `updated_at`, `tap_in_time`, `tap_in_member`, `tap_in_nip`, `arrival_reported_time`, `arrival_reported_at`, `time_frozen`) VALUES ('IZ-20261005-001', 'PK-2024-8841', 'Budi Pratama, S.T.', NULL, 'Departemen Rekayasa & Pemeliharaan', 'Dinas Kantor', 'Kembali ke Area', 'Balai Besar Uji Bahan Bandung', 'Pengujian sampel metalurgi pipa retak', 'Kendaraan dinas', NULL, '2026-11-17 08:00:00', '2026-11-17 10:30:00', 'Selesai', 0, 0, 0, 0, 'PK-2015-1002', 'Ir. Hendra Gunawan, M.T.', NULL, 'Disetujui.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Pos 1 Gerbang Utama', 'Sertu Agus (Pos 1)', '05 Okt 2026, 08.10 WIB (Pos 1)', NULL, NULL, '05 Okt 2026, 15.45 WIB (Pos 1)', NULL, NULL, '2026-12-07 11:25:39', '2026-12-09 08:44:42', NULL, NULL, NULL, NULL, NULL, 0);
INSERT IGNORE INTO `tickets` (`id`, `applicant_nip`, `applicant_name`, `applicant_phone`, `department`, `category`, `type`, `destination`, `reason`, `transport_mode`, `vehicle_plate`, `planned_exit`, `estimated_return`, `status`, `is_emergency`, `is_group_dinas`, `is_late`, `late_minutes`, `approver_nip`, `approver_name`, `approver_title`, `approver_note`, `approved_at`, `rejection_reason`, `cancellation_reason`, `emergency_authorizer_nip`, `emergency_authorizer_name`, `emergency_authorizer_phone`, `emergency_authorization_note`, `emergency_verified_at`, `scan_out_gate`, `security_officer_out`, `scan_out_time`, `scan_in_gate`, `security_officer_in`, `scan_in_time`, `document_name`, `document_url`, `created_at`, `updated_at`, `tap_in_time`, `tap_in_member`, `tap_in_nip`, `arrival_reported_time`, `arrival_reported_at`, `time_frozen`) VALUES ('IZ-20261007-004', 'PK-2024-8841', 'Budi Pratama, S.T.', NULL, 'Departemen Rekayasa & Pemeliharaan', 'Dinas Kantor', 'Kembali ke Area', 'Gudang Logistik Ciampei', 'Pengecekan spesifikasi valve dan seal cadangan', 'Kendaraan dinas', NULL, '2026-11-25 09:00:00', '2026-11-25 11:30:00', 'Selesai', 0, 0, 0, 0, 'PK-2015-1002', 'Ir. Hendra Gunawan, M.T.', NULL, 'Disetujui. Selesai tepat waktu.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Pos 3 Gerbang Timur', 'Praka Ilham (Pos 3)', '07 Okt 2026, 09.00 WIB (Pos 3 Gerbang Timur)', NULL, NULL, '07 Okt 2026, 11.50 WIB (Pos 3 Gerbang Timur)', NULL, NULL, '2026-12-07 11:25:39', '2026-12-09 08:44:42', NULL, NULL, NULL, NULL, NULL, 0);
INSERT IGNORE INTO `tickets` (`id`, `applicant_nip`, `applicant_name`, `applicant_phone`, `department`, `category`, `type`, `destination`, `reason`, `transport_mode`, `vehicle_plate`, `planned_exit`, `estimated_return`, `status`, `is_emergency`, `is_group_dinas`, `is_late`, `late_minutes`, `approver_nip`, `approver_name`, `approver_title`, `approver_note`, `approved_at`, `rejection_reason`, `cancellation_reason`, `emergency_authorizer_nip`, `emergency_authorizer_name`, `emergency_authorizer_phone`, `emergency_authorization_note`, `emergency_verified_at`, `scan_out_gate`, `security_officer_out`, `scan_out_time`, `scan_in_gate`, `security_officer_in`, `scan_in_time`, `document_name`, `document_url`, `created_at`, `updated_at`, `tap_in_time`, `tap_in_member`, `tap_in_nip`, `arrival_reported_time`, `arrival_reported_at`, `time_frozen`) VALUES ('IZ-20261009-002', 'PK-2024-8841', 'Budi Pratama, S.T.', NULL, 'Departemen Rekayasa & Pemeliharaan', 'Urusan Pribadi', 'Pulang Mendahului', 'Rumah (keperluan keluarga)', 'Urusan keluarga mendesak di rumah', 'Kendaraan pribadi', NULL, '2026-12-03 10:00:00', '2026-12-03 12:00:00', 'Selesai', 0, 0, 0, 0, 'PK-2015-1002', 'Ir. Hendra Gunawan, M.T.', NULL, 'Disetujui. Semoga urusan keluarga lekas terselesaikan dengan baik.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Pos 1 Gerbang Utama', NULL, '06 Nov 2026, 10.05 WIB (Pos 1 Gerbang Utama)', NULL, NULL, NULL, NULL, NULL, '2026-12-07 11:25:39', '2026-12-09 08:44:42', NULL, NULL, NULL, NULL, NULL, 0);
INSERT IGNORE INTO `tickets` (`id`, `applicant_nip`, `applicant_name`, `applicant_phone`, `department`, `category`, `type`, `destination`, `reason`, `transport_mode`, `vehicle_plate`, `planned_exit`, `estimated_return`, `status`, `is_emergency`, `is_group_dinas`, `is_late`, `late_minutes`, `approver_nip`, `approver_name`, `approver_title`, `approver_note`, `approved_at`, `rejection_reason`, `cancellation_reason`, `emergency_authorizer_nip`, `emergency_authorizer_name`, `emergency_authorizer_phone`, `emergency_authorization_note`, `emergency_verified_at`, `scan_out_gate`, `security_officer_out`, `scan_out_time`, `scan_in_gate`, `security_officer_in`, `scan_in_time`, `document_name`, `document_url`, `created_at`, `updated_at`, `tap_in_time`, `tap_in_member`, `tap_in_nip`, `arrival_reported_time`, `arrival_reported_at`, `time_frozen`) VALUES ('IZ-20261012-005', 'PK-2024-8841', 'Budi Pratama, S.T.', NULL, 'Departemen Rekayasa & Pemeliharaan', 'Dinas Kantor', 'Kembali ke Area', 'Kantor Distributor Bekasi', 'Serah terima invoice dan dokumen garansi komponen teknis', 'Kendaraan dinas', NULL, '2026-12-04 13:00:00', '2026-12-04 15:30:00', 'Selesai', 0, 1, 1, 15, 'PK-2015-1002', 'Ir. Hendra Gunawan, M.T.', NULL, 'Kembali terlambat 10 menit dikarenakan kepadatan jalur arteri Cikampek.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Pos 1 Gerbang Utama', 'Sertu Agus (Pos 1)', '12 Okt 2026, 10.04 WIB (Pos 1)', NULL, NULL, '12 Okt 2026, 12.10 WIB (Pos 1)', NULL, NULL, '2026-12-07 11:25:39', '2026-12-09 08:44:42', NULL, NULL, NULL, NULL, NULL, 0);
INSERT IGNORE INTO `tickets` (`id`, `applicant_nip`, `applicant_name`, `applicant_phone`, `department`, `category`, `type`, `destination`, `reason`, `transport_mode`, `vehicle_plate`, `planned_exit`, `estimated_return`, `status`, `is_emergency`, `is_group_dinas`, `is_late`, `late_minutes`, `approver_nip`, `approver_name`, `approver_title`, `approver_note`, `approved_at`, `rejection_reason`, `cancellation_reason`, `emergency_authorizer_nip`, `emergency_authorizer_name`, `emergency_authorizer_phone`, `emergency_authorization_note`, `emergency_verified_at`, `scan_out_gate`, `security_officer_out`, `scan_out_time`, `scan_in_gate`, `security_officer_in`, `scan_in_time`, `document_name`, `document_url`, `created_at`, `updated_at`, `tap_in_time`, `tap_in_member`, `tap_in_nip`, `arrival_reported_time`, `arrival_reported_at`, `time_frozen`) VALUES ('IZ-20261014-003', 'PK-2024-8841', 'Budi Pratama, S.T.', NULL, 'Departemen Rekayasa & Pemeliharaan', 'Urusan Pribadi', 'Kembali ke Area', 'RSUD Karawang', 'Pemeriksaan laboratorium lanjutan', 'Kendaraan pribadi', NULL, '2026-12-05 09:00:00', '2026-12-05 11:00:00', 'Selesai', 0, 0, 0, 0, 'PK-2015-1002', 'Ir. Hendra Gunawan, M.T.', NULL, 'Disetujui.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Pos 2 Gerbang Barat', 'Kopral Dani (Pos 2)', '14 Okt 2026, 13.02 WIB (Pos 2 Gerbang Barat)', NULL, NULL, '14 Okt 2026, 14.25 WIB (Pos 2 Gerbang Barat)', NULL, NULL, '2026-12-07 11:25:39', '2026-12-09 08:44:42', NULL, NULL, NULL, NULL, NULL, 0);
INSERT IGNORE INTO `tickets` (`id`, `applicant_nip`, `applicant_name`, `applicant_phone`, `department`, `category`, `type`, `destination`, `reason`, `transport_mode`, `vehicle_plate`, `planned_exit`, `estimated_return`, `status`, `is_emergency`, `is_group_dinas`, `is_late`, `late_minutes`, `approver_nip`, `approver_name`, `approver_title`, `approver_note`, `approved_at`, `rejection_reason`, `cancellation_reason`, `emergency_authorizer_nip`, `emergency_authorizer_name`, `emergency_authorizer_phone`, `emergency_authorization_note`, `emergency_verified_at`, `scan_out_gate`, `security_officer_out`, `scan_out_time`, `scan_in_gate`, `security_officer_in`, `scan_in_time`, `document_name`, `document_url`, `created_at`, `updated_at`, `tap_in_time`, `tap_in_member`, `tap_in_nip`, `arrival_reported_time`, `arrival_reported_at`, `time_frozen`) VALUES ('IZ-20261016-006', 'PK-2024-8841', 'Budi Pratama, S.T.', NULL, 'Departemen Rekayasa & Pemeliharaan', 'Dinas Kantor', 'Kembali ke Area', 'Pelabuhan Cirebon', 'Pemeriksaan pengapalan kargo suku cadang pompa industri', 'Kendaraan dinas', NULL, '2026-12-07 08:30:00', '2026-12-07 10:45:00', 'Selesai', 1, 0, 0, 0, 'PK-2015-1002', 'Ir. Hendra Gunawan, M.T.', NULL, 'Disetujui. Selesai tepat waktu.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, '2026-12-07 11:25:39', 'Pos 1 Gerbang Utama', 'Sertu Agus (Pos 1)', '16 Okt 2026, 09.05 WIB (Pos 1)', NULL, NULL, '16 Okt 2026, 10.55 WIB (Pos 1)', NULL, NULL, '2026-12-07 11:25:39', '2026-12-09 08:44:42', NULL, NULL, NULL, NULL, NULL, 0);
INSERT IGNORE INTO `tickets` (`id`, `applicant_nip`, `applicant_name`, `applicant_phone`, `department`, `category`, `type`, `destination`, `reason`, `transport_mode`, `vehicle_plate`, `planned_exit`, `estimated_return`, `status`, `is_emergency`, `is_group_dinas`, `is_late`, `late_minutes`, `approver_nip`, `approver_name`, `approver_title`, `approver_note`, `approved_at`, `rejection_reason`, `cancellation_reason`, `emergency_authorizer_nip`, `emergency_authorizer_name`, `emergency_authorizer_phone`, `emergency_authorization_note`, `emergency_verified_at`, `scan_out_gate`, `security_officer_out`, `scan_out_time`, `scan_in_gate`, `security_officer_in`, `scan_in_time`, `document_name`, `document_url`, `created_at`, `updated_at`, `tap_in_time`, `tap_in_member`, `tap_in_nip`, `arrival_reported_time`, `arrival_reported_at`, `time_frozen`) VALUES ('IZ-20261019-013', 'PK-2024-8841', 'Budi Pratama, S.T.', NULL, 'Departemen Rekayasa & Pemeliharaan', 'Dinas Kantor', 'Kembali ke Area', 'PT Rekayasa Industri, Cikampek', 'Koordinasi perbaikan pompa P-204', 'Kendaraan dinas', NULL, '2026-12-07 10:00:00', '2026-12-07 13:00:00', 'Selesai', 0, 0, 0, 0, 'PK-2015-1002', 'Ir. Hendra Gunawan, M.T.', 'Manajer Rekayasa & Pemeliharaan', 'Disetujui. Koordinasikan hasil pemeriksaan setelah kembali.', NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Pos 1 Gerbang Utama', 'Sertu Agus (Pos 1)', '19 Okt 2026, 10.05 WIB (Pos 1 Gerbang Utama)', NULL, NULL, '19 Okt 2026, 12.50 WIB (Pos 1 Gerbang Utama)', NULL, NULL, '2026-12-07 11:25:38', '2026-12-09 08:44:42', NULL, NULL, NULL, NULL, NULL, 0);

INSERT IGNORE INTO `ticket_members` (`id`, `ticket_id`, `nip`, `name`, `department`, `role`, `status`, `created_at`) VALUES (1, 'IZ-20261012-005', 'PK-2024-8842', 'Arthur Morgan, S.Tr.T.', 'Departemen Rekayasa & Pemeliharaan', 'Anggota', 'aktif', '2026-11-23 11:21:49');

INSERT IGNORE INTO `ticket_timeline` (`id`, `ticket_id`, `event`, `event_time`, `actor_by`, `description`, `gate`, `created_at`) VALUES (352, 'IZ-20261002-001', 'Pengajuan Darurat', '02 Okt 2026, 09.50 WIB', 'Budi Pratama', 'Pengajuan darurat poliklinik.', NULL, '2026-12-01 14:46:09');
INSERT IGNORE INTO `ticket_timeline` (`id`, `ticket_id`, `event`, `event_time`, `actor_by`, `description`, `gate`, `created_at`) VALUES (354, 'IZ-20261002-001', 'Otorisasi Atasan', '02 Okt 2026, 09.52 WIB', 'Ir. Hendra Gunawan, M.T.', 'Otorisasi darurat.', NULL, '2026-12-01 14:46:09');
INSERT IGNORE INTO `ticket_timeline` (`id`, `ticket_id`, `event`, `event_time`, `actor_by`, `description`, `gate`, `created_at`) VALUES (356, 'IZ-20261002-001', 'Scan Out', '02 Okt 2026, 09.55 WIB', 'Pos 1', 'Keluar area.', NULL, '2026-12-01 14:46:09');
INSERT IGNORE INTO `ticket_timeline` (`id`, `ticket_id`, `event`, `event_time`, `actor_by`, `description`, `gate`, `created_at`) VALUES (357, 'IZ-20261002-001', 'Tap In', '02 Okt 2026, 11.40 WIB', 'Pos 1', 'Kembali ke area.', NULL, '2026-12-01 14:46:09');
INSERT IGNORE INTO `ticket_timeline` (`id`, `ticket_id`, `event`, `event_time`, `actor_by`, `description`, `gate`, `created_at`) VALUES (350, 'IZ-20261005-001', 'Pengajuan Dibuat', '05 Okt 2026, 07.15 WIB', 'Budi Pratama', 'Izin dinas.', NULL, '2026-12-01 14:46:09');
INSERT IGNORE INTO `ticket_timeline` (`id`, `ticket_id`, `event`, `event_time`, `actor_by`, `description`, `gate`, `created_at`) VALUES (351, 'IZ-20261005-001', 'Disetujui', '05 Okt 2026, 07.30 WIB', 'Ir. Hendra Gunawan, M.T.', 'Disetujui.', NULL, '2026-12-01 14:46:09');
INSERT IGNORE INTO `ticket_timeline` (`id`, `ticket_id`, `event`, `event_time`, `actor_by`, `description`, `gate`, `created_at`) VALUES (353, 'IZ-20261005-001', 'Scan Out', '05 Okt 2026, 08.10 WIB', 'Pos 1', 'Keluar area.', NULL, '2026-12-01 14:46:09');
INSERT IGNORE INTO `ticket_timeline` (`id`, `ticket_id`, `event`, `event_time`, `actor_by`, `description`, `gate`, `created_at`) VALUES (355, 'IZ-20261005-001', 'Tap In', '05 Okt 2026, 15.45 WIB', 'Pos 1', 'Kembali tepat waktu.', NULL, '2026-12-01 14:46:09');
INSERT IGNORE INTO `ticket_timeline` (`id`, `ticket_id`, `event`, `event_time`, `actor_by`, `description`, `gate`, `created_at`) VALUES (25, 'IZ-20261007-004', 'Pengajuan Dibuat', '07 Okt 2026, 08.20 WIB', 'Budi Pratama, S.T.', 'Izin dinas.', NULL, '2026-11-23 11:21:49');
INSERT IGNORE INTO `ticket_timeline` (`id`, `ticket_id`, `event`, `event_time`, `actor_by`, `description`, `gate`, `created_at`) VALUES (26, 'IZ-20261007-004', 'Disetujui', '07 Okt 2026, 08.40 WIB', 'Ir. Hendra Gunawan, M.T.', 'Disetujui.', NULL, '2026-11-23 11:21:49');
INSERT IGNORE INTO `ticket_timeline` (`id`, `ticket_id`, `event`, `event_time`, `actor_by`, `description`, `gate`, `created_at`) VALUES (27, 'IZ-20261007-004', 'Scan Out', '07 Okt 2026, 09.00 WIB', 'Praka Ilham (Pos 3)', 'Keluar gerbang timur.', 'Pos 3 Gerbang Timur', '2026-11-23 11:21:49');
INSERT IGNORE INTO `ticket_timeline` (`id`, `ticket_id`, `event`, `event_time`, `actor_by`, `description`, `gate`, `created_at`) VALUES (28, 'IZ-20261007-004', 'Tap In', '07 Okt 2026, 11.50 WIB', 'Praka Ilham (Pos 3)', 'Kembali tepat waktu.', 'Pos 3 Gerbang Timur', '2026-11-23 11:21:49');
INSERT IGNORE INTO `ticket_timeline` (`id`, `ticket_id`, `event`, `event_time`, `actor_by`, `description`, `gate`, `created_at`) VALUES (22, 'IZ-20261009-002', 'Pengajuan Dibuat', '06 Nov 2026, 09.40 WIB', 'Budi Pratama, S.T.', 'Pengajuan izin pulang mendahului.', NULL, '2026-11-23 11:21:49');
INSERT IGNORE INTO `ticket_timeline` (`id`, `ticket_id`, `event`, `event_time`, `actor_by`, `description`, `gate`, `created_at`) VALUES (23, 'IZ-20261009-002', 'Disetujui Atasan', '06 Nov 2026, 09.50 WIB', 'Ir. Hendra Gunawan, M.T.', 'Disetujui untuk pulang mendahului.', NULL, '2026-11-23 11:21:49');
INSERT IGNORE INTO `ticket_timeline` (`id`, `ticket_id`, `event`, `event_time`, `actor_by`, `description`, `gate`, `created_at`) VALUES (24, 'IZ-20261009-002', 'Scan Out Pos Jaga', '06 Nov 2026, 10.05 WIB', 'Pos 1 Gerbang Utama', 'Scan kartu keluar gerbang oleh petugas keamanan.', 'Pos 1 Gerbang Utama', '2026-11-23 11:21:49');
INSERT IGNORE INTO `ticket_timeline` (`id`, `ticket_id`, `event`, `event_time`, `actor_by`, `description`, `gate`, `created_at`) VALUES (18, 'IZ-20261012-005', 'Pengajuan Dibuat', '12 Okt 2026, 09.00 WIB', 'Budi Pratama, S.T.', 'Izin dinas rombongan.', NULL, '2026-11-23 11:21:49');
INSERT IGNORE INTO `ticket_timeline` (`id`, `ticket_id`, `event`, `event_time`, `actor_by`, `description`, `gate`, `created_at`) VALUES (19, 'IZ-20261012-005', 'Disetujui', '12 Okt 2026, 09.20 WIB', 'Ir. Hendra Gunawan, M.T.', 'Disetujui.', NULL, '2026-11-23 11:21:49');
INSERT IGNORE INTO `ticket_timeline` (`id`, `ticket_id`, `event`, `event_time`, `actor_by`, `description`, `gate`, `created_at`) VALUES (20, 'IZ-20261012-005', 'Scan Out', '12 Okt 2026, 10.04 WIB', 'Pos 1', 'Keluar area.', 'Pos 1 Gerbang Utama', '2026-11-23 11:21:49');
INSERT IGNORE INTO `ticket_timeline` (`id`, `ticket_id`, `event`, `event_time`, `actor_by`, `description`, `gate`, `created_at`) VALUES (21, 'IZ-20261012-005', 'Tap In Terlambat', '12 Okt 2026, 12.10 WIB', 'Pos 1', 'Karyawan kembali 10 menit melewati estimasi 12.00 WIB.', 'Pos 1 Gerbang Utama', '2026-11-23 11:21:49');
INSERT IGNORE INTO `ticket_timeline` (`id`, `ticket_id`, `event`, `event_time`, `actor_by`, `description`, `gate`, `created_at`) VALUES (14, 'IZ-20261014-003', 'Pengajuan Dibuat', '14 Okt 2026, 11.30 WIB', 'Budi Pratama, S.T.', 'Izin urusan pribadi.', NULL, '2026-11-23 11:21:49');
INSERT IGNORE INTO `ticket_timeline` (`id`, `ticket_id`, `event`, `event_time`, `actor_by`, `description`, `gate`, `created_at`) VALUES (15, 'IZ-20261014-003', 'Disetujui', '14 Okt 2026, 11.45 WIB', 'Ir. Hendra Gunawan, M.T.', 'Disetujui.', NULL, '2026-11-23 11:21:49');
INSERT IGNORE INTO `ticket_timeline` (`id`, `ticket_id`, `event`, `event_time`, `actor_by`, `description`, `gate`, `created_at`) VALUES (16, 'IZ-20261014-003', 'Scan Out', '14 Okt 2026, 13.02 WIB', 'Kopral Dani (Pos 2)', 'Keluar gerbang barat.', 'Pos 2 Gerbang Barat', '2026-11-23 11:21:49');
INSERT IGNORE INTO `ticket_timeline` (`id`, `ticket_id`, `event`, `event_time`, `actor_by`, `description`, `gate`, `created_at`) VALUES (17, 'IZ-20261014-003', 'Tap In', '14 Okt 2026, 14.25 WIB', 'Kopral Dani (Pos 2)', 'Kembali tepat waktu.', 'Pos 2 Gerbang Barat', '2026-11-23 11:21:49');
INSERT IGNORE INTO `ticket_timeline` (`id`, `ticket_id`, `event`, `event_time`, `actor_by`, `description`, `gate`, `created_at`) VALUES (10, 'IZ-20261016-006', 'Pengajuan Dibuat', '16 Okt 2026, 08.15 WIB', 'Budi Pratama, S.T.', 'Pengajuan izin dinas darurat.', NULL, '2026-11-23 11:21:49');
INSERT IGNORE INTO `ticket_timeline` (`id`, `ticket_id`, `event`, `event_time`, `actor_by`, `description`, `gate`, `created_at`) VALUES (11, 'IZ-20261016-006', 'Disetujui', '16 Okt 2026, 08.30 WIB', 'Ir. Hendra Gunawan, M.T.', 'Disetujui.', NULL, '2026-11-23 11:21:49');
INSERT IGNORE INTO `ticket_timeline` (`id`, `ticket_id`, `event`, `event_time`, `actor_by`, `description`, `gate`, `created_at`) VALUES (12, 'IZ-20261016-006', 'Scan Out', '16 Okt 2026, 09.05 WIB', 'Pos 1', 'Karyawan keluar.', 'Pos 1 Gerbang Utama', '2026-11-23 11:21:49');
INSERT IGNORE INTO `ticket_timeline` (`id`, `ticket_id`, `event`, `event_time`, `actor_by`, `description`, `gate`, `created_at`) VALUES (13, 'IZ-20261016-006', 'Tap In', '16 Okt 2026, 10.55 WIB', 'Pos 1', 'Kembali ke area tepat waktu.', 'Pos 1 Gerbang Utama', '2026-11-23 11:21:49');
INSERT IGNORE INTO `ticket_timeline` (`id`, `ticket_id`, `event`, `event_time`, `actor_by`, `description`, `gate`, `created_at`) VALUES (33, 'IZ-20261016-006', 'Tap In Kartu (Kembali Terlambat)', '23 Nov 2026, 14.50 WIB', 'Sertu Agus (Pos 1) (Pos 1 Gerbang Utama)', 'Karyawan tiba kembali di kawasan pabrik melalui Pos 1 Gerbang Utama MELEWATI estimasi waktu kembali (Terlambat). Petugas: Sertu Agus. QR code dinonaktifkan permanen.', 'Pos 1 Gerbang Utama', '2026-11-23 14:50:52');
INSERT IGNORE INTO `ticket_timeline` (`id`, `ticket_id`, `event`, `event_time`, `actor_by`, `description`, `gate`, `created_at`) VALUES (34, 'IZ-20261016-006', 'Tap In Kartu (Kembali Terlambat)', '23 Nov 2026, 14.51 WIB', 'Sertu Agus (Pos 1) (Pos 1 Gerbang Utama)', 'Karyawan tiba kembali di kawasan pabrik melalui Pos 1 Gerbang Utama MELEWATI estimasi waktu kembali (Terlambat). Petugas: Sertu Agus. QR code dinonaktifkan permanen.', 'Pos 1 Gerbang Utama', '2026-11-23 14:51:01');
INSERT IGNORE INTO `ticket_timeline` (`id`, `ticket_id`, `event`, `event_time`, `actor_by`, `description`, `gate`, `created_at`) VALUES (35, 'IZ-20261016-006', 'Tap In Kartu (Kembali Terlambat)', '23 Nov 2026, 14.54 WIB', 'Sertu Agus (Pos 1) (Pos 1 Gerbang Utama)', 'Karyawan tiba kembali di kawasan pabrik melalui Pos 1 Gerbang Utama MELEWATI estimasi waktu kembali (Terlambat). Petugas: Sertu Agus. QR code dinonaktifkan permanen.', 'Pos 1 Gerbang Utama', '2026-11-23 14:54:16');
INSERT IGNORE INTO `ticket_timeline` (`id`, `ticket_id`, `event`, `event_time`, `actor_by`, `description`, `gate`, `created_at`) VALUES (6, 'IZ-20261019-013', 'Pengajuan diajukan', '19 Okt 2026, 09.20 WIB', 'Budi Pratama, S.T.', 'Dinas Kantor ├óÔé¼ÔÇØ Kembali ke Area', NULL, '2026-11-23 11:21:49');
INSERT IGNORE INTO `ticket_timeline` (`id`, `ticket_id`, `event`, `event_time`, `actor_by`, `description`, `gate`, `created_at`) VALUES (7, 'IZ-20261019-013', 'Disetujui oleh atasan', '19 Okt 2026, 09.35 WIB', 'Ir. Hendra Gunawan, M.T. ├óÔé¼ÔÇØ Manajer Rekayasa & Pemeliharaan', 'Disetujui. Koordinasikan hasil pemeriksaan setelah kembali.', NULL, '2026-11-23 11:21:49');
INSERT IGNORE INTO `ticket_timeline` (`id`, `ticket_id`, `event`, `event_time`, `actor_by`, `description`, `gate`, `created_at`) VALUES (8, 'IZ-20261019-013', 'Scan Out tercatat', '19 Okt 2026, 10.05 WIB', 'Sertu Agus (Pos 1)', 'Pos 1 ├óÔé¼ÔÇØ Karyawan meninggalkan area', 'Pos 1 Gerbang Utama', '2026-11-23 11:21:49');
INSERT IGNORE INTO `ticket_timeline` (`id`, `ticket_id`, `event`, `event_time`, `actor_by`, `description`, `gate`, `created_at`) VALUES (9, 'IZ-20261019-013', 'Tap In tercatat', '19 Okt 2026, 12.50 WIB', 'Sertu Agus (Pos 1)', 'Pos 1 ├óÔé¼ÔÇØ Karyawan kembali ke area pabrik', 'Pos 1 Gerbang Utama', '2026-11-23 11:21:49');
