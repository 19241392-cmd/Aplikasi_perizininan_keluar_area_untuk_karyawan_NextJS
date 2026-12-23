import { pool, query, isMysql } from '@/lib/db';
import {
  sendResponse,
  formatWibDisplay,
  toMysqlDatetime,
  parseWibDate,
  generateNotifId,
} from '@/lib/formatters';
import { sendTelegramNotification } from '@/lib/telegram';
import { getSessionFromRequest, unauthorizedResponse } from '@/lib/session';

export const dynamic = 'force-dynamic';

const FINAL_STATUSES = ['Selesai', 'Selesai (Terlambat)', 'Dibatalkan', 'Ditolak', 'Kedaluwarsa'];
const PENDING_STATUSES = ['Menunggu Persetujuan', 'Menunggu Otorisasi Darurat'];
const OUTSIDE_STATUSES = ['Sedang di Luar', 'Terlambat'];

function isApproverRole(role) {
  return role === 'approver' || role === 'approver2';
}

function isEmployeeRole(role) {
  return role === 'karyawan' || role === 'karyawan2';
}

export async function GET(request) {
  const session = getSessionFromRequest(request);
  if (!session) return unauthorizedResponse();

  try {
    const { searchParams } = new URL(request.url);
    const ticketId = searchParams.get('id')?.trim() || null;

    let sql = 'SELECT * FROM tickets';
    const clauses = [];
    const params = [];

    if (ticketId) {
      params.push(ticketId);
      clauses.push(`id = $${params.length}`);
    }

    if (session.role === 'admin' || session.role === 'security') {
      // Admin & Security memerlukan visibilitas penuh untuk audit dan pemeriksaan gerbang
    } else if (isApproverRole(session.role)) {
      params.push(session.nip);
      const nipIdx = params.length;
      const sessionName = String(session.nama || '').trim();
      const approverClauses = [
        `approver_nip = $${nipIdx}`,
        `emergency_authorizer_nip = $${nipIdx}`,
      ];
      if (sessionName) {
        params.push(sessionName);
        const nameIdx = params.length;
        // Izinkan atasan langsung tetap membaca tiket bawahannya (untuk tab "Pantau Pengalihan" & tembusan tim dinas)
        approverClauses.push(
          `(approver_nip IS NULL AND LOWER(approver_name) = LOWER($${nameIdx}))`,
          `EXISTS (SELECT 1 FROM users u WHERE u.nip = tickets.applicant_nip AND (LOWER(COALESCE(u.direct_supervisor, '')) = LOWER($${nameIdx}) OR LOWER(COALESCE(u.supervisor, '')) = LOWER($${nameIdx})))`,
          `EXISTS (SELECT 1 FROM ticket_members tm JOIN users mu ON mu.nip = tm.nip WHERE tm.ticket_id = tickets.id AND (LOWER(COALESCE(mu.direct_supervisor, '')) = LOWER($${nameIdx}) OR LOWER(COALESCE(mu.supervisor, '')) = LOWER($${nameIdx})))`
        );
      }
      clauses.push(`(${approverClauses.join(' OR ')})`);
    } else {
      // Karyawan hanya boleh melihat tiket miliknya sendiri atau tiket dinas bersama yang melibatkannya
      params.push(session.nip);
      const nipIdx = params.length;
      clauses.push(
        `(applicant_nip = $${nipIdx} OR EXISTS (SELECT 1 FROM ticket_members tm WHERE tm.ticket_id = tickets.id AND tm.nip = $${nipIdx}))`
      );
    }

    if (clauses.length > 0) {
      sql += ' WHERE ' + clauses.join(' AND ');
    }
    sql += ' ORDER BY created_at DESC';

    const rawTickets = await query(sql, params);
    if (rawTickets.length === 0) {
      return sendResponse(true, [], 'Tidak ada tiket ditemukan');
    }

    const ticketIds = rawTickets.map((t) => t.id);
    const placeholders = ticketIds.map((_, i) => `$${i + 1}`).join(',');

    const [allTimelines, allMembers, allExtensions, allProofs, allSoft] = await Promise.all([
      query(`SELECT * FROM ticket_timeline WHERE ticket_id IN (${placeholders}) ORDER BY id ASC`, ticketIds),
      query(`SELECT * FROM ticket_members WHERE ticket_id IN (${placeholders}) ORDER BY id ASC`, ticketIds),
      query(`SELECT * FROM ticket_extensions WHERE ticket_id IN (${placeholders}) ORDER BY id DESC`, ticketIds),
      query(`SELECT * FROM ticket_arrival_proofs WHERE ticket_id IN (${placeholders}) ORDER BY id DESC`, ticketIds),
      query(`SELECT * FROM ticket_soft_deletes WHERE ticket_id IN (${placeholders})`, ticketIds),
    ]);

    const timelineMap = {};
    for (const tl of allTimelines) {
      if (!timelineMap[tl.ticket_id]) timelineMap[tl.ticket_id] = [];
      timelineMap[tl.ticket_id].push({
        event: tl.event,
        time: tl.event_time,
        by: tl.actor_by,
        desc: tl.description,
        gate: tl.gate,
      });
    }

    const membersMap = {};
    for (const m of allMembers) {
      if (!membersMap[m.ticket_id]) membersMap[m.ticket_id] = [];
      membersMap[m.ticket_id].push({
        nip: m.nip,
        name: m.name,
        department: m.department,
        role: m.role,
        status: m.status,
      });
    }

    const extensionsMap = {};
    const pendingExtMap = {};
    for (const ext of allExtensions) {
      if (!extensionsMap[ext.ticket_id]) extensionsMap[ext.ticket_id] = [];
      extensionsMap[ext.ticket_id].push(ext);
      if (ext.status === 'Menunggu Persetujuan' && !pendingExtMap[ext.ticket_id]) {
        pendingExtMap[ext.ticket_id] = {
          id: ext.id,
          newEstimatedReturn: ext.new_estimated_return,
          reason: ext.extension_reason,
          status: ext.status,
          requestedAt: ext.requested_at,
        };
      }
    }

    const proofsMap = {};
    for (const p of allProofs) {
      if (!proofsMap[p.ticket_id]) {
        let meta = {};
        if (p.caption && typeof p.caption === 'string' && p.caption.trim().startsWith('{')) {
          try {
            meta = JSON.parse(p.caption);
          } catch {
            meta = { note: p.caption };
          }
        } else if (p.caption) {
          meta = { note: p.caption };
        }
        proofsMap[p.ticket_id] = {
          photoUrl: p.photo_url,
          by: meta.by || null,
          at: meta.at || null,
          note: meta.note || null,
        };
      }
    }

    const softDeletesMap = {};
    for (const sd of allSoft) {
      const tId = sd.ticket_id;
      if (!softDeletesMap[tId]) {
        softDeletesMap[tId] = {
          deletedByKaryawan: false,
          deletedByKaryawanNips: [],
          deletedByApprover1: false,
          deletedByApprover2: false,
          deletedByApproverNips: [],
          deletedBySecurity: false,
          deletedFromAudit: false,
        };
      }
      const r = String(sd.deleted_by_role || '').trim().toLowerCase();
      const sdNip = String(sd.deleted_by_nip || '').trim();
      if (r === 'karyawan' || r === 'karyawan2') {
        if (sdNip && !softDeletesMap[tId].deletedByKaryawanNips.includes(sdNip)) {
          softDeletesMap[tId].deletedByKaryawanNips.push(sdNip);
        }
        if (!sdNip) softDeletesMap[tId].deletedByKaryawan = true;
      } else if (r === 'approver' || r === 'approver2') {
        if (sdNip && !softDeletesMap[tId].deletedByApproverNips.includes(sdNip)) {
          softDeletesMap[tId].deletedByApproverNips.push(sdNip);
        }
        if (r === 'approver2' || sdNip === 'PK-2012-0845') {
          softDeletesMap[tId].deletedByApprover2 = true;
        } else {
          softDeletesMap[tId].deletedByApprover1 = true;
        }
      } else if (r === 'security') {
        softDeletesMap[tId].deletedBySecurity = true;
      } else if (r === 'admin' || r === 'audit') {
        softDeletesMap[tId].deletedFromAudit = true;
      }
    }

    const formattedTickets = rawTickets.map((row) => {
      const id = row.id;
      const soft = softDeletesMap[id] || {
        deletedByKaryawan: false,
        deletedByKaryawanNips: [],
        deletedByApprover1: false,
        deletedByApprover2: false,
        deletedByApproverNips: [],
        deletedBySecurity: false,
        deletedFromAudit: false,
      };
      const isDeletedByApplicant =
        soft.deletedByKaryawan ||
        (Boolean(row.applicant_nip) && soft.deletedByKaryawanNips.includes(row.applicant_nip));

      const createdDt = row.created_at ? formatWibDisplay(row.created_at) : '';

      let curStatus = row.status;
      let sOut = row.scan_out_time;
      let sIn = row.scan_in_time;
      let scanOutGate = row.scan_out_gate;
      let securityOfficerOut = row.security_officer_out;
      let scanInGate = row.scan_in_gate;
      let securityOfficerIn = row.security_officer_in;
      let tapInTime = row.tap_in_time || null;

      if (sIn && !FINAL_STATUSES.includes(curStatus)) {
        curStatus = 'Selesai';
      } else if (
        sOut &&
        !sIn &&
        ['Menunggu Persetujuan', 'Disetujui', 'Menunggu Otorisasi Darurat'].includes(curStatus)
      ) {
        curStatus = 'Sedang di Luar';
      } else if (['Menunggu Persetujuan', 'Disetujui', 'Menunggu Otorisasi Darurat'].includes(curStatus)) {
        sOut = null;
        scanOutGate = null;
        securityOfficerOut = null;
        sIn = null;
        scanInGate = null;
        securityOfficerIn = null;
        tapInTime = null;
      }

      const canHaveExtension = curStatus === 'Sedang di Luar' || curStatus === 'Terlambat';
      const hasPendingExt = canHaveExtension && Boolean(pendingExtMap[id]);
      const exts = extensionsMap[id] || [];

      return {
        id: row.id,
        applicantNip: row.applicant_nip,
        applicantName: row.applicant_name,
        applicantPhone: row.applicant_phone,
        department: row.department,
        category: row.category,
        type: row.type,
        destination: row.destination,
        reason: row.reason,
        transportMode: row.transport_mode,
        vehiclePlate: row.vehicle_plate,
        plannedExit: row.planned_exit,
        estimatedReturn: row.estimated_return,
        status: curStatus,
        isEmergency: Boolean(row.is_emergency),
        isGroupDinas: Boolean(row.is_group_dinas),
        isLate: Boolean(row.is_late),
        lateMinutes: Number(row.late_minutes || 0),
        approverNip: row.approver_nip,
        approverName: row.approver_name,
        approverTitle: row.approver_title,
        approverNote: row.approver_note,
        selectedMethod: (() => {
          const note = String(row.approver_note || '').toLowerCase();
          if (note.includes('tunjukkan qr') || note.includes('scan qr') || note.includes('menunjukkan qr') || note.includes('facescan')) {
            return 'facescan';
          }
          if (note.includes('pin pribadi') || note.includes('pin otorisasi') || note.includes('[pin]') || note.includes('kode pin')) {
            return 'pin';
          }
          return 'app';
        })(),
        approvedAt: row.approved_at,
        rejectionReason: row.rejection_reason,
        cancellationReason: row.cancellation_reason,
        emergencyAuthorizerNip: row.emergency_authorizer_nip,
        emergencyAuthorizerName: row.emergency_authorizer_name,
        emergencyAuthorizerPhone: row.emergency_authorizer_phone,
        emergencyAuthorizationNote: row.emergency_authorization_note,
        emergencyVerifiedAt: row.emergency_verified_at,
        scanOutGate,
        securityOfficerOut,
        scanOutTime: sOut,
        scanInGate,
        securityOfficerIn,
        scanInTime: sIn,
        tapInTime,
        tapInMember: row.tap_in_member || null,
        tapInNip: row.tap_in_nip || null,
        arrivalReportedTime: row.arrival_reported_time || null,
        arrivalReportedAt: row.arrival_reported_at || null,
        timeFrozen: Boolean(row.time_frozen),
        documentName: row.document_name,
        documentUrl: row.document_url,
        createdAt: createdDt || row.created_at,
        rawCreatedAt: row.created_at,
        updatedAt: row.updated_at,
        timeline: timelineMap[id] || [],
        members: membersMap[id] || [],
        pendingExtension: hasPendingExt ? pendingExtMap[id] : null,
        hasExtensionPending: hasPendingExt,
        extensionRequestedTime: hasPendingExt ? pendingExtMap[id].newEstimatedReturn : null,
        extensionReason: hasPendingExt ? pendingExtMap[id].reason : null,
        extensionCount: exts.filter((x) => x.status === 'Disetujui').length,
        extensionApproved: exts.some((x) => x.status === 'Disetujui'),
        arrivalProofPhoto: proofsMap[id]?.photoUrl || null,
        arrivalProofSubmitted: curStatus !== 'Menunggu Bukti Kedatangan' && Boolean(proofsMap[id]?.photoUrl),
        arrivalProofBy: proofsMap[id]?.by || null,
        arrivalProofAt: proofsMap[id]?.at || null,
        arrivalProofNote: proofsMap[id]?.note || null,
        deletedByKaryawan: isDeletedByApplicant,
        deletedByKaryawanNips: soft.deletedByKaryawanNips,
        deletedByApprover1: soft.deletedByApprover1,
        deletedByApprover2: soft.deletedByApprover2,
        deletedByApproverNips: soft.deletedByApproverNips,
        deletedBySecurity: soft.deletedBySecurity,
        deletedFromAudit: soft.deletedFromAudit,
      };
    });

    return sendResponse(true, formattedTickets, 'Data tiket berhasil dimuat');
  } catch (error) {
    return sendResponse(false, null, 'Terjadi kesalahan server: ' + error.message, 500);
  }
}

export async function POST(request) {
  const session = getSessionFromRequest(request);
  if (!session) return unauthorizedResponse();

  let input = {};
  try {
    input = await request.json();
  } catch {
    return sendResponse(false, null, 'Data input JSON tidak boleh kosong', 400);
  }

  if (!input || Object.keys(input).length === 0) {
    return sendResponse(false, null, 'Data input JSON tidak boleh kosong', 400);
  }

  const applicantNip = String(input.applicantNip || '').trim();
  const applicantName = String(input.applicantName || '').trim();
  const department = String(input.department || '').trim();
  const category = String(input.category || 'Dinas Kantor').trim();
  const type = String(input.type || 'Kembali ke Area').trim();
  const destination = String(input.destination || '').trim();
  const reason = String(input.reason || '').trim();
  const plannedExit = String(input.plannedExit || '').trim();
  const estimatedReturn = String(input.estimatedReturn || '').trim();

  const isPulangAwal = type === 'Pulang Mendahului' || type === 'Tidak Kembali (Pulang)';
  if (!applicantNip || !applicantName || !destination || !reason || !plannedExit || (!isPulangAwal && !estimatedReturn)) {
    return sendResponse(false, null, 'Harap lengkapi semua data wajib pengajuan izin', 400);
  }

  let ticketId = input.id ? String(input.id).trim() : '';
  if (!ticketId) {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const randNum = Math.floor(100 + Math.random() * 900);
    ticketId = `TK-${y}${m}${d}-${randNum}`;
  }

  const isEmergency = input.isEmergency ? 1 : 0;
  const isGroupDinas = input.isGroupDinas ? 1 : 0;
  if (isEmergency && input.selectedMethod === 'pin' && (!input.approverNote || !String(input.approverNote).toLowerCase().includes('pin'))) {
    input.approverNote = `[Izin Darurat - QR Terkunci]: Menunggu otorisasi PIN pribadi Atasan (${input.approverName || 'Atasan'}) secara tatap muka.`;
  } else if (isEmergency && input.selectedMethod === 'facescan' && (!input.approverNote || !String(input.approverNote).toLowerCase().includes('scan qr'))) {
    input.approverNote = `[Izin Darurat - QR Terkunci]: Menunggu Atasan (${input.approverName || 'Atasan'}) memindai QR Permohonan Darurat (facescan).`;
  }
  let status = input.status
    ? String(input.status)
    : isEmergency
      ? 'Menunggu Otorisasi Darurat'
      : 'Menunggu Persetujuan';

  let scanOutGate = input.scanOutGate ?? null;
  let securityOfficerOut = input.securityOfficerOut ?? null;
  let scanOutTime = input.scanOutTime ?? null;
  let scanInGate = input.scanInGate ?? null;
  let securityOfficerIn = input.securityOfficerIn ?? null;
  let scanInTime = input.scanInTime ?? null;
  let tapInTime = input.tapInTime ?? null;

  if (['Menunggu Persetujuan', 'Disetujui', 'Menunggu Otorisasi Darurat'].includes(status)) {
    scanOutGate = null;
    securityOfficerOut = null;
    scanOutTime = null;
    scanInGate = null;
    securityOfficerIn = null;
    scanInTime = null;
    tapInTime = null;
  } else if (status === 'Sedang di Luar' || status === 'Terlambat') {
    scanInGate = null;
    securityOfficerIn = null;
    scanInTime = null;
    tapInTime = null;
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [existsRows] = await conn.execute('SELECT * FROM tickets WHERE id = $1 LIMIT 1', [ticketId]);
    const existing = existsRows[0] || null;
    const ticketAlreadyExists = Boolean(existing);

    if (input.updateOnly && !ticketAlreadyExists) {
      await conn.commit();
      return sendResponse(
        true,
        { ticketId, skippedDeleted: true },
        'Tiket sudah tidak ada di database (dihapus), dilewati.'
      );
    }

    if (!ticketAlreadyExists) {
      // Tiket baru: hanya admin yang boleh membuat atas nama NIP lain atau langsung menetapkan status final/aktif
      if (session.role !== 'admin') {
        if (applicantNip !== session.nip) {
          await conn.rollback();
          return sendResponse(false, null, 'Akses ditolak: Anda hanya dapat membuat pengajuan atas nama NIP sendiri.', 403);
        }
        status = isEmergency ? 'Menunggu Otorisasi Darurat' : 'Menunggu Persetujuan';
        scanOutGate = null;
        securityOfficerOut = null;
        scanOutTime = null;
        scanInGate = null;
        securityOfficerIn = null;
        scanInTime = null;
        tapInTime = null;
      }
    } else if (session.role !== 'admin') {
      // Tiket sudah ada: verifikasi otorisasi berdasarkan peran & kepemilikan
      const isApplicant = existing.applicant_nip === session.nip;
      const isAssignedApprover =
        isApproverRole(session.role) &&
        (existing.approver_nip === session.nip ||
          (!existing.approver_nip &&
            existing.approver_name &&
            String(existing.approver_name).toLowerCase() === String(session.nama || '').toLowerCase()));
      const isSecurity = session.role === 'security';

      let isMember = false;
      if (!isApplicant && isEmployeeRole(session.role)) {
        const [mRows] = await conn.execute(
          'SELECT id FROM ticket_members WHERE ticket_id = $1 AND nip = $2 LIMIT 1',
          [ticketId, session.nip]
        );
        isMember = mRows.length > 0;
      }

      if (!isApplicant && !isMember && !isAssignedApprover && !isSecurity) {
        await conn.rollback();
        return sendResponse(false, null, 'Akses ditolak: Anda tidak berwenang mengubah tiket ini.', 403);
      }

      // Cegah eskalasi status tanpa hak akses
      if (status !== existing.status) {
        if (isEmployeeRole(session.role)) {
          const allowedEmpTransition =
            (isApplicant &&
              status === 'Dibatalkan' &&
              [...PENDING_STATUSES, 'Disetujui'].includes(existing.status) &&
              !existing.scan_out_time) ||
            (isApplicant &&
              status === 'Kedaluwarsa' &&
              [...PENDING_STATUSES, 'Disetujui'].includes(existing.status) &&
              !existing.scan_out_time) ||
            ((isApplicant || isMember) &&
              ['Menunggu Verifikasi Atasan', 'Terlambat'].includes(status) &&
              OUTSIDE_STATUSES.includes(existing.status)) ||
            ((isApplicant || isMember) &&
              status === 'Menunggu Verifikasi Atasan' &&
              existing.status === 'Menunggu Bukti Kedatangan') ||
            (isApplicant &&
              PENDING_STATUSES.includes(status) &&
              PENDING_STATUSES.includes(existing.status));
          if (!allowedEmpTransition) {
            await conn.rollback();
            return sendResponse(
              false,
              null,
              `Akses ditolak: Karyawan tidak dapat mengubah status tiket dari '${existing.status}' ke '${status}'.`,
              403
            );
          }
        } else if (isAssignedApprover) {
          const allowedApproverTransition =
            (['Disetujui', 'Ditolak'].includes(status) && PENDING_STATUSES.includes(existing.status)) ||
            (['Selesai', 'Menunggu Bukti Kedatangan'].includes(status) &&
              existing.status === 'Menunggu Verifikasi Atasan') ||
            (status === 'Terlambat' && existing.status === 'Sedang di Luar') ||
            (status === 'Kedaluwarsa' &&
              [...PENDING_STATUSES, 'Disetujui'].includes(existing.status) &&
              !existing.scan_out_time);
          if (!allowedApproverTransition) {
            await conn.rollback();
            return sendResponse(
              false,
              null,
              `Akses ditolak: Transisi status dari '${existing.status}' ke '${status}' tidak valid untuk Atasan.`,
              403
            );
          }
        } else if (isSecurity) {
          const allowedSecTransition =
            (status === 'Sedang di Luar' && existing.status === 'Disetujui') ||
            (status === 'Selesai' && OUTSIDE_STATUSES.includes(existing.status)) ||
            (status === 'Terlambat' && existing.status === 'Sedang di Luar') ||
            (status === 'Menunggu Verifikasi Atasan' && OUTSIDE_STATUSES.includes(existing.status));
          if (!allowedSecTransition) {
            await conn.rollback();
            return sendResponse(
              false,
              null,
              `Akses ditolak: Transisi status dari '${existing.status}' ke '${status}' tidak valid untuk Pos Jaga.`,
              403
            );
          }
        }
      }

      // Karyawan tidak boleh memanipulasi data gerbang / keputusan atasan pada tiket yang sudah ada
      if (isEmployeeRole(session.role) && !isAssignedApprover && !isSecurity) {
        scanOutGate = existing.scan_out_gate;
        securityOfficerOut = existing.security_officer_out;
        scanOutTime = existing.scan_out_time;
        scanInGate = existing.scan_in_gate;
        securityOfficerIn = existing.security_officer_in;
        scanInTime = existing.scan_in_time;
        input.approverNip = PENDING_STATUSES.includes(existing.status)
          ? (input.approverNip ?? existing.approver_nip)
          : existing.approver_nip;
        input.approverName = PENDING_STATUSES.includes(existing.status)
          ? (input.approverName ?? existing.approver_name)
          : existing.approver_name;
        input.approverTitle = PENDING_STATUSES.includes(existing.status)
          ? (input.approverTitle ?? existing.approver_title)
          : existing.approver_title;
      }
    }

    if (
      ticketAlreadyExists &&
      (status === 'Kedaluwarsa' || status === 'Kadaluwarsa') &&
      existsRows[0].status !== 'Kedaluwarsa' &&
      existsRows[0].status !== 'Kadaluwarsa' &&
      existsRows[0].planned_exit
    ) {
      const serverNow = new Date();
      const serverPlannedExit = parseWibDate(existsRows[0].planned_exit);
      if (!Number.isNaN(serverPlannedExit.getTime())) {
        const nowWib = formatWibDisplay(serverNow).slice(0, 11);
        const exitWib = formatWibDisplay(serverPlannedExit).slice(0, 11);
        const isSameServerDay = nowWib === exitWib;
        const minAllowedExpireMs = isSameServerDay
          ? serverPlannedExit.getTime() + 24 * 60 * 60 * 1000
          : serverPlannedExit.getTime();
        if (serverNow.getTime() <= minAllowedExpireMs) {
          await conn.commit();
          return sendResponse(
            true,
            { id: ticketId, status: existsRows[0].status, skippedPrematureExpire: true },
            'Kedaluwarsa prematur ditolak karena belum melewati batas waktu server'
          );
        }
      }
    }

    await conn.execute(
      `INSERT INTO tickets (
        id, applicant_nip, applicant_name, applicant_phone, department,
        category, type, destination, reason, transport_mode, vehicle_plate,
        planned_exit, estimated_return, status, is_emergency, is_group_dinas,
        approver_nip, approver_name, approver_title, approver_note,
        emergency_authorizer_nip, emergency_authorizer_name, emergency_authorizer_phone,
        emergency_authorization_note, emergency_verified_at,
        scan_out_gate, security_officer_out, scan_out_time,
        scan_in_gate, security_officer_in, scan_in_time,
        tap_in_time, tap_in_member, tap_in_nip,
        arrival_reported_time, arrival_reported_at, time_frozen,
        document_name, document_url, created_at
      ) VALUES (
        $1, $2, $3, $4, $5,
        $6, $7, $8, $9, $10, $11,
        $12, $13, $14, $15, $16,
        $17, $18, $19, $20,
        $21, $22, $23,
        $24, $25,
        $26, $27, $28,
        $29, $30, $31,
        $32, $33, $34,
        $35, $36, $37,
        $38, $39, NOW()
      )
      ${isMysql ? `ON DUPLICATE KEY UPDATE
        category = VALUES(category),
        type = VALUES(type),
        destination = VALUES(destination),
        reason = VALUES(reason),
        planned_exit = VALUES(planned_exit),
        estimated_return = VALUES(estimated_return),
        status = VALUES(status),
        approver_nip = COALESCE(VALUES(approver_nip), approver_nip),
        approver_name = COALESCE(VALUES(approver_name), approver_name),
        approver_title = COALESCE(VALUES(approver_title), approver_title),
        approver_note = COALESCE(VALUES(approver_note), approver_note),
        scan_out_gate = CASE WHEN VALUES(status) IN ('Menunggu Persetujuan', 'Disetujui', 'Menunggu Otorisasi Darurat') THEN NULL ELSE COALESCE(VALUES(scan_out_gate), scan_out_gate) END,
        security_officer_out = CASE WHEN VALUES(status) IN ('Menunggu Persetujuan', 'Disetujui', 'Menunggu Otorisasi Darurat') THEN NULL ELSE COALESCE(VALUES(security_officer_out), security_officer_out) END,
        scan_out_time = CASE WHEN VALUES(status) IN ('Menunggu Persetujuan', 'Disetujui', 'Menunggu Otorisasi Darurat') THEN NULL ELSE COALESCE(VALUES(scan_out_time), scan_out_time) END,
        scan_in_gate = CASE WHEN VALUES(status) IN ('Menunggu Persetujuan', 'Disetujui', 'Sedang di Luar', 'Terlambat') THEN NULL ELSE COALESCE(VALUES(scan_in_gate), scan_in_gate) END,
        security_officer_in = CASE WHEN VALUES(status) IN ('Menunggu Persetujuan', 'Disetujui', 'Sedang di Luar', 'Terlambat') THEN NULL ELSE COALESCE(VALUES(security_officer_in), security_officer_in) END,
        scan_in_time = CASE WHEN VALUES(status) IN ('Menunggu Persetujuan', 'Disetujui', 'Sedang di Luar', 'Terlambat') THEN NULL ELSE COALESCE(VALUES(scan_in_time), scan_in_time) END,
        tap_in_time = CASE WHEN VALUES(status) IN ('Menunggu Persetujuan', 'Disetujui', 'Sedang di Luar', 'Terlambat') THEN NULL ELSE COALESCE(VALUES(tap_in_time), tap_in_time) END,
        tap_in_member = COALESCE(VALUES(tap_in_member), tap_in_member),
        tap_in_nip = COALESCE(VALUES(tap_in_nip), tap_in_nip),
        arrival_reported_time = COALESCE(VALUES(arrival_reported_time), arrival_reported_time),
        arrival_reported_at = COALESCE(VALUES(arrival_reported_at), arrival_reported_at),
        time_frozen = VALUES(time_frozen),
        updated_at = NOW()` : `ON CONFLICT (id) DO UPDATE SET
        category = EXCLUDED.category,
        type = EXCLUDED.type,
        destination = EXCLUDED.destination,
        reason = EXCLUDED.reason,
        planned_exit = EXCLUDED.planned_exit,
        estimated_return = EXCLUDED.estimated_return,
        status = EXCLUDED.status,
        approver_nip = COALESCE(EXCLUDED.approver_nip, tickets.approver_nip),
        approver_name = COALESCE(EXCLUDED.approver_name, tickets.approver_name),
        approver_title = COALESCE(EXCLUDED.approver_title, tickets.approver_title),
        approver_note = COALESCE(EXCLUDED.approver_note, tickets.approver_note),
        scan_out_gate = CASE WHEN EXCLUDED.status IN ('Menunggu Persetujuan', 'Disetujui', 'Menunggu Otorisasi Darurat') THEN NULL ELSE COALESCE(EXCLUDED.scan_out_gate, tickets.scan_out_gate) END,
        security_officer_out = CASE WHEN EXCLUDED.status IN ('Menunggu Persetujuan', 'Disetujui', 'Menunggu Otorisasi Darurat') THEN NULL ELSE COALESCE(EXCLUDED.security_officer_out, tickets.security_officer_out) END,
        scan_out_time = CASE WHEN EXCLUDED.status IN ('Menunggu Persetujuan', 'Disetujui', 'Menunggu Otorisasi Darurat') THEN NULL ELSE COALESCE(EXCLUDED.scan_out_time, tickets.scan_out_time) END,
        scan_in_gate = CASE WHEN EXCLUDED.status IN ('Menunggu Persetujuan', 'Disetujui', 'Sedang di Luar', 'Terlambat') THEN NULL ELSE COALESCE(EXCLUDED.scan_in_gate, tickets.scan_in_gate) END,
        security_officer_in = CASE WHEN EXCLUDED.status IN ('Menunggu Persetujuan', 'Disetujui', 'Sedang di Luar', 'Terlambat') THEN NULL ELSE COALESCE(EXCLUDED.security_officer_in, tickets.security_officer_in) END,
        scan_in_time = CASE WHEN EXCLUDED.status IN ('Menunggu Persetujuan', 'Disetujui', 'Sedang di Luar', 'Terlambat') THEN NULL ELSE COALESCE(EXCLUDED.scan_in_time, tickets.scan_in_time) END,
        tap_in_time = CASE WHEN EXCLUDED.status IN ('Menunggu Persetujuan', 'Disetujui', 'Sedang di Luar', 'Terlambat') THEN NULL ELSE COALESCE(EXCLUDED.tap_in_time, tickets.tap_in_time) END,
        tap_in_member = COALESCE(EXCLUDED.tap_in_member, tickets.tap_in_member),
        tap_in_nip = COALESCE(EXCLUDED.tap_in_nip, tickets.tap_in_nip),
        arrival_reported_time = COALESCE(EXCLUDED.arrival_reported_time, tickets.arrival_reported_time),
        arrival_reported_at = COALESCE(EXCLUDED.arrival_reported_at, tickets.arrival_reported_at),
        time_frozen = EXCLUDED.time_frozen,
        updated_at = NOW()`}`,
      [
        ticketId,
        applicantNip,
        applicantName,
        input.applicantPhone ?? null,
        department,
        category,
        type,
        destination,
        reason,
        input.transportMode || 'Kendaraan dinas',
        input.vehiclePlate ?? null,
        toMysqlDatetime(plannedExit),
        estimatedReturn ? toMysqlDatetime(estimatedReturn) : null,
        status,
        isEmergency,
        isGroupDinas,
        input.approverNip ?? null,
        input.approverName ?? null,
        input.approverTitle ?? null,
        input.approverNote ?? null,
        input.emergencyAuthorizerNip ?? null,
        input.emergencyAuthorizerName ?? null,
        input.emergencyAuthorizerPhone ?? null,
        input.emergencyAuthorizationNote ?? null,
        isEmergency ? toMysqlDatetime(new Date()) : null,
        scanOutGate,
        securityOfficerOut,
        scanOutTime,
        scanInGate,
        securityOfficerIn,
        scanInTime,
        tapInTime,
        input.tapInMember ?? null,
        input.tapInNip ?? null,
        input.arrivalReportedTime ?? null,
        input.arrivalReportedAt ?? null,
        input.timeFrozen ? 1 : 0,
        input.documentName ?? null,
        input.documentUrl ?? null,
      ]
    );

    // Members
    if (isGroupDinas && Array.isArray(input.members)) {
      for (const mbr of input.members) {
        if (!mbr?.nip || !mbr?.name) continue;
        const mbrStatus = ['batal', 'cancelled'].includes(String(mbr.status || '').toLowerCase())
          ? 'batal'
          : 'aktif';
        const [chk] = await conn.execute(
          'SELECT id FROM ticket_members WHERE ticket_id = $1 AND nip = $2',
          [ticketId, mbr.nip]
        );
        if (chk.length > 0) {
          await conn.execute(
            'UPDATE ticket_members SET status = $1, name = $2, department = $3, role = $4 WHERE ticket_id = $5 AND nip = $6',
            [mbrStatus, mbr.name, mbr.department || department, mbr.role || 'Anggota', ticketId, mbr.nip]
          );
        } else {
          await conn.execute(
            'INSERT INTO ticket_members (ticket_id, nip, name, department, role, status) VALUES ($1, $2, $3, $4, $5, $6)',
            [ticketId, mbr.nip, mbr.name, mbr.department || department, mbr.role || 'Anggota', mbrStatus]
          );
        }
      }
    }

    // Timeline
    const currentTimeDisplay = formatWibDisplay(new Date());
    if (Array.isArray(input.timeline) && input.timeline.length > 0) {
      for (const tl of input.timeline) {
        const evName = tl.event || '';
        const evTime = tl.time || currentTimeDisplay;
        const [chkTl] = await conn.execute(
          'SELECT id FROM ticket_timeline WHERE ticket_id = $1 AND event = $2 AND event_time = $3',
          [ticketId, evName, evTime]
        );
        if (chkTl.length === 0) {
          await conn.execute(
            'INSERT INTO ticket_timeline (ticket_id, event, event_time, actor_by, description, gate) VALUES ($1, $2, $3, $4, $5, $6)',
            [ticketId, evName, evTime, tl.by || applicantName, tl.desc || `${category} — ${type}`, tl.gate ?? null]
          );
        }
      }
    } else {
      const initEvent = isEmergency ? 'Pengajuan Darurat Tercatat' : 'Pengajuan dibuat';
      const [chkTl] = await conn.execute(
        'SELECT id FROM ticket_timeline WHERE ticket_id = $1 AND event = $2 AND event_time = $3',
        [ticketId, initEvent, currentTimeDisplay]
      );
      if (chkTl.length === 0) {
        const initDesc = isEmergency
          ? 'Izin darurat keluar area pabrik langsung menuju pos pengamanan'
          : `${category} — ${type}`;
        await conn.execute(
          'INSERT INTO ticket_timeline (ticket_id, event, event_time, actor_by, description, gate) VALUES ($1, $2, $3, $4, $5, $6)',
          [ticketId, initEvent, currentTimeDisplay, applicantName, initDesc, null]
        );
      }
    }

    // Notification for Approver (only on brand-new non-final ticket)
    const isFinalStatus = FINAL_STATUSES.includes(status);
    if (!ticketAlreadyExists && !input.updateOnly && !isFinalStatus && (input.approverNip || input.approverName)) {
      const [chkNotif] = await conn.execute(
        "SELECT id FROM notifications WHERE ticket_id = $1 AND recipient_role = 'approver'",
        [ticketId]
      );
      if (chkNotif.length === 0) {
        const notifTitle = isEmergency
          ? `🚨 Izin Darurat: ${applicantName}`
          : `Permohonan Izin Baru: ${applicantName}`;
        const notifMsg = `${applicantName} mengajukan izin ${category} (${destination}) untuk keperluan: ${reason}`;
        await conn.execute(
          "INSERT INTO notifications (id, recipient_role, recipient_nip, recipient_name, actor_source, type, priority, title, message, ticket_id, is_read, created_at) VALUES ($1, 'approver', $2, $3, 'karyawan', $4, $5, $6, $7, $8, 0, NOW())",
          [
            generateNotifId(),
            input.approverNip ?? null,
            input.approverName ?? null,
            isEmergency ? 'warning' : 'info',
            isEmergency ? 'high' : 'normal',
            notifTitle,
            notifMsg,
            ticketId,
          ]
        );
        await sendTelegramNotification({
          title: notifTitle,
          message: notifMsg,
          recipientRole: 'approver',
          recipientNip: input.approverNip ?? null,
          recipientName: input.approverName ?? null,
          ticketId,
          type: isEmergency ? 'warning' : 'info',
          priority: isEmergency ? 'high' : 'normal',
          dedupeKey: `${ticketId}|approver|${input.approverNip || ''}|${isEmergency ? 'warning' : 'info'}`,
        });
      }
    }

    // Soft deletes sync (scoped to current session role/nip except admin)
    const upsertSoftDelete = async (role, nip) => {
      const softDeleteSql = isMysql
        ? `INSERT INTO ticket_soft_deletes (ticket_id, deleted_by_role, deleted_by_nip, deleted_at)
           VALUES ($1, $2, $3, NOW())
           ON DUPLICATE KEY UPDATE deleted_at = NOW()`
        : `INSERT INTO ticket_soft_deletes (ticket_id, deleted_by_role, deleted_by_nip, deleted_at)
           VALUES ($1, $2, $3, NOW())
           ON CONFLICT (ticket_id, deleted_by_role, deleted_by_nip)
           DO UPDATE SET deleted_at = NOW()`;
      await conn.execute(softDeleteSql, [ticketId, role, nip]);
    };
    if (session.role === 'admin') {
      if (Array.isArray(input.deletedByKaryawanNips) && input.deletedByKaryawanNips.length > 0) {
        for (const knip of input.deletedByKaryawanNips) {
          const clean = String(knip || '').trim();
          if (clean) await upsertSoftDelete('karyawan', clean);
        }
      } else if (input.deletedByKaryawan) {
        await upsertSoftDelete('karyawan', applicantNip || '');
      }
      if (Array.isArray(input.deletedByApproverNips)) {
        for (const anip of input.deletedByApproverNips) {
          const clean = String(anip || '').trim();
          if (clean) await upsertSoftDelete('approver', clean);
        }
      }
      if (input.deletedByApprover1) await upsertSoftDelete('approver', 'PK-2015-1002');
      if (input.deletedByApprover2) await upsertSoftDelete('approver2', 'PK-2012-0845');
      if (input.deletedBySecurity) await upsertSoftDelete('security', '');
      if (input.deletedFromAudit) await upsertSoftDelete('admin', '');
    } else if (isEmployeeRole(session.role)) {
      if (
        (Array.isArray(input.deletedByKaryawanNips) && input.deletedByKaryawanNips.includes(session.nip)) ||
        (input.deletedByKaryawan && existing && existing.applicant_nip === session.nip)
      ) {
        await upsertSoftDelete('karyawan', session.nip);
      }
    } else if (isApproverRole(session.role)) {
      if (
        (Array.isArray(input.deletedByApproverNips) && input.deletedByApproverNips.includes(session.nip)) ||
        (session.role === 'approver' && input.deletedByApprover1) ||
        (session.role === 'approver2' && input.deletedByApprover2)
      ) {
        await upsertSoftDelete(session.role, session.nip);
      }
    } else if (session.role === 'security' && input.deletedBySecurity) {
      await upsertSoftDelete('security', session.nip);
    }

    // Metadata updates
    const rejReason = input.rejectionReason && String(input.rejectionReason).trim() ? String(input.rejectionReason).trim() : null;
    const canReason = input.cancellationReason && String(input.cancellationReason).trim() ? String(input.cancellationReason).trim() : null;
    const approvedAtMysql = status === 'Disetujui' ? toMysqlDatetime(input.approvedAt || new Date()) : null;

    await conn.execute(
      `UPDATE tickets SET
        is_late = $1, late_minutes = $2,
        approved_at = COALESCE(approved_at, $3),
        rejection_reason = COALESCE($4, rejection_reason),
        cancellation_reason = COALESCE($5, cancellation_reason),
        emergency_authorizer_nip = COALESCE($6, emergency_authorizer_nip),
        emergency_authorizer_name = COALESCE($7, emergency_authorizer_name),
        emergency_authorizer_phone = COALESCE($8, emergency_authorizer_phone),
        emergency_authorization_note = COALESCE($9, emergency_authorization_note),
        updated_at = NOW()
      WHERE id = $10`,
      [
        input.isLate ? 1 : 0,
        Math.max(0, Number(input.lateMinutes || 0)),
        approvedAtMysql,
        rejReason,
        canReason,
        input.emergencyAuthorizerNip || null,
        input.emergencyAuthorizerName || null,
        input.emergencyAuthorizerPhone || null,
        input.emergencyAuthorizationNote || null,
        ticketId,
      ]
    );

    if (
      input.hasExtensionPending &&
      !input.extensionResolvedStatus &&
      input.pendingExtension &&
      (status === 'Sedang di Luar' || status === 'Terlambat')
    ) {
      const extTimeMysql = toMysqlDatetime(input.pendingExtension.newEstimatedReturn);
      const extReason = String(input.pendingExtension.reason || '').trim();
      if (extTimeMysql && extReason) {
        const [existingExt] = await conn.execute(
          "SELECT id FROM ticket_extensions WHERE ticket_id = $1 AND status = 'Menunggu Persetujuan' LIMIT 1",
          [ticketId]
        );
        if (existingExt.length > 0) {
          await conn.execute(
            'UPDATE ticket_extensions SET new_estimated_return = $1, extension_reason = $2 WHERE id = $3',
            [extTimeMysql, extReason, existingExt[0].id]
          );
        } else {
          await conn.execute(
            "INSERT INTO ticket_extensions (ticket_id, new_estimated_return, extension_reason, status, requested_at) VALUES ($1, $2, $3, 'Menunggu Persetujuan', NOW())",
            [ticketId, extTimeMysql, extReason]
          );
        }
      }
    }

    if (input.extensionResolvedStatus) {
      const resolvedSt = String(input.extensionResolvedStatus).trim();
      if (['Disetujui', 'Ditolak', 'Dibatalkan', 'Diselesaikan'].includes(resolvedSt)) {
        await conn.execute(
          "UPDATE ticket_extensions SET status = $1, approver_nip = COALESCE($2, approver_nip), approver_name = COALESCE($3, approver_name), decided_at = NOW() WHERE ticket_id = $4 AND status = 'Menunggu Persetujuan'",
          [resolvedSt, input.approverNip ?? null, input.approverName ?? null, ticketId]
        );
      }
    }

    if (input.arrivalProofPhoto) {
      const proofPhotoUrl = String(input.arrivalProofPhoto);
      const proofCaption = JSON.stringify({
        by: input.arrivalProofBy || null,
        at: input.arrivalProofAt || null,
        note: input.arrivalProofNote || null,
      });
      const [latestProof] = await conn.execute(
        'SELECT id, photo_url FROM ticket_arrival_proofs WHERE ticket_id = $1 ORDER BY id DESC LIMIT 1',
        [ticketId]
      );
      if (!latestProof[0] || latestProof[0].photo_url !== proofPhotoUrl) {
        await conn.execute(
          'INSERT INTO ticket_arrival_proofs (ticket_id, photo_url, caption, uploaded_at) VALUES ($1, $2, $3, NOW())',
          [ticketId, proofPhotoUrl, proofCaption]
        );
      }
    }

    await conn.commit();
    return sendResponse(
      true,
      { id: ticketId, status },
      `Tiket berhasil disinkronisasi ke database ${isMysql ? 'MySQL' : 'PostgreSQL'}`,
      200
    );
  } catch (error) {
    await conn.rollback();
    return sendResponse(false, null, 'Gagal menyimpan tiket: ' + error.message, 500);
  } finally {
    conn.release();
  }
}
