import { query } from '@/lib/db';
import { formatWibDisplay } from '@/lib/formatters';
import { isPreGateStatus, sanitizeGateFieldsForStatus } from '@/services/ticketRules';

const EMPTY_SOFT_DELETE = {
  deletedByKaryawan: false,
  deletedByKaryawanNips: [],
  deletedByApprover1: false,
  deletedByApprover2: false,
  deletedByApproverNips: [],
  deletedBySecurity: false,
  deletedFromAudit: false,
};

/**
 * Mengambil relasi pendukung (timeline, anggota, perpanjangan, bukti kedatangan, soft-delete)
 * lalu memetakan baris mentah tabel tickets ke objek respons API.
 * @param {Array<Record<string, any>>} rawTickets
 * @returns {Promise<Array<Record<string, any>>>}
 */
// [PANDUAN:DATABASE-REPO-TIKET] Helper repository untuk hidrasi relasi tiket (timeline, anggota, perpanjangan, bukti, soft-delete).
// [PANDUAN:ALUR-DARI] Dipanggil dari: src/app/api/tickets/route.js -> GET
export async function hydrateTicketRows(rawTickets) {
  if (!rawTickets || rawTickets.length === 0) {
    return [];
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

  return rawTickets.map((row) => {
    const id = row.id;
    const soft = softDeletesMap[id] || EMPTY_SOFT_DELETE;
    const isDeletedByApplicant =
      soft.deletedByKaryawan ||
      (Boolean(row.applicant_nip) && soft.deletedByKaryawanNips.includes(row.applicant_nip));

    const createdDt = row.created_at ? formatWibDisplay(row.created_at) : '';
    const curStatus = row.status;
    const sanitizedGate = isPreGateStatus(curStatus)
      ? sanitizeGateFieldsForStatus(curStatus, {})
      : {
          scanOutGate: row.scan_out_gate,
          securityOfficerOut: row.security_officer_out,
          scanOutTime: row.scan_out_time,
          scanInGate: row.scan_in_gate,
          securityOfficerIn: row.security_officer_in,
          scanInTime: row.scan_in_time,
          tapInTime: row.tap_in_time || null,
        };
    const {
      scanOutTime: sOut,
      scanInTime: sIn,
      scanOutGate,
      securityOfficerOut,
      scanInGate,
      securityOfficerIn,
      tapInTime,
    } = sanitizedGate;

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
        if (
          note.includes('tunjukkan qr') ||
          note.includes('scan qr') ||
          note.includes('menunjukkan qr') ||
          note.includes('facescan')
        ) {
          return 'facescan';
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
}
