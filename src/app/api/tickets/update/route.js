import { pool, query } from '@/lib/db';
import {
  sendResponse,
  formatWibDisplay,
  toMysqlDatetime,
  generateNotifId,
} from '@/lib/formatters';
import { validateTicketUpdateInput } from '@/services/validators';
import { authorizeTicketUpdateAction, isEmployeeRole } from '@/services/authGuards';
import { sendTelegramNotification } from '@/lib/telegram';
import { getSessionFromRequest, unauthorizedResponse } from '@/lib/session';

export const dynamic = 'force-dynamic';

// [PANDUAN:STATUS-TIKET] Endpoint POST /api/tickets/update untuk memproses transisi status tiket secara transaksional di PostgreSQL.
// [PANDUAN:ALUR-DARI] Dipanggil dari: src/hooks/useKaryawanPortal.ts, useApproverPortal.ts, & useSecurityPortal.ts
export async function POST(request) {
  const session = getSessionFromRequest(request);
  if (!session) return unauthorizedResponse();

  let input = {};
  try {
    input = await request.json();
  } catch {
    return sendResponse(false, null, 'Data input JSON tidak valid', 400);
  }

  const validated = validateTicketUpdateInput(input);
  if (!validated.ok) {
    return sendResponse(false, null, validated.error, validated.status);
  }
  const { ticketId, action } = validated.data;

  const preCheck = authorizeTicketUpdateAction(session, action);
  if (!preCheck.ok && ['approve', 'reject', 'approve_extension', 'reject_extension', 'scan_out'].includes(action)) {
    return sendResponse(false, null, preCheck.error, preCheck.status);
  }

  const rows = await query('SELECT * FROM tickets WHERE id = $1', [ticketId]);
  const ticket = rows[0];
  if (!ticket) {
    return sendResponse(false, null, `Tiket ${ticketId} tidak ditemukan`, 404);
  }

  let isMemberOfTicket = false;
  if (isEmployeeRole(session.role) && ticket.applicant_nip !== session.nip) {
    const mRows = await query(
      'SELECT 1 FROM ticket_members WHERE ticket_id = $1 AND nip = $2 LIMIT 1',
      [ticketId, session.nip]
    );
    isMemberOfTicket = mRows.length > 0;
  }

  const authCheck = authorizeTicketUpdateAction(session, action, ticket.applicant_nip, isMemberOfTicket);
  if (!authCheck.ok) {
    return sendResponse(false, null, authCheck.error, authCheck.status);
  }

  const nowDisplay = formatWibDisplay(new Date());
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    switch (action) {
      // [PANDUAN:APPROVAL] Menyetujui pengajuan izin, mencatat timeline, dan mengirim notifikasi ke karyawan via DB dan Telegram.
      case 'approve': {
        const approverNip = input.approverNip ?? ticket.approver_nip;
        const approverName = input.approverName ?? ticket.approver_name;
        const approverTitle = input.approverTitle ?? ticket.approver_title;
        const approverNote = input.approverNote ?? 'Disetujui.';

        await conn.execute(
          "UPDATE tickets SET status = 'Disetujui', approver_nip = $1, approver_name = $2, approver_title = $3, approver_note = $4, approved_at = NOW(), updated_at = NOW() WHERE id = $5",
          [approverNip, approverName, approverTitle, approverNote, ticketId]
        );
        await conn.execute(
          "INSERT INTO ticket_timeline (ticket_id, event, event_time, actor_by, description) VALUES ($1, 'Disetujui oleh atasan', $2, $3, $4)",
          [ticketId, nowDisplay, approverName || 'Atasan Peninjau', approverNote]
        );
        await conn.execute(
          "INSERT INTO notifications (id, recipient_role, recipient_nip, recipient_name, actor_source, type, priority, title, message, ticket_id, is_read, created_at) VALUES ($1, 'karyawan', $2, $3, 'approver', 'success', 'normal', $4, $5, $6, 0, NOW())",
          [
            generateNotifId(),
            ticket.applicant_nip,
            ticket.applicant_name,
            'Pengajuan Izin Disetujui',
            `Izin keluar Anda ke ${ticket.destination} telah disetujui oleh ${approverName}.`,
            ticketId,
          ]
        );
        await sendTelegramNotification({
          title: 'Pengajuan Izin Disetujui',
          message: `Izin keluar Anda ke ${ticket.destination} telah disetujui oleh ${approverName}.`,
          recipientRole: 'karyawan',
          recipientNip: ticket.applicant_nip,
          recipientName: ticket.applicant_name,
          ticketId,
          type: 'success',
          priority: 'normal',
          dedupeKey: `${ticketId}|karyawan|${ticket.applicant_nip || ''}|success`,
        });
        break;
      }

      // [PANDUAN:APPROVAL] Menolak pengajuan izin beserta alasan penolakan dan mengirim notifikasi prioritas tinggi ke karyawan.
      case 'reject': {
        const rejectionReason = String(input.rejectionReason || 'Tidak disetujui.').trim();
        const approverName = input.approverName ?? ticket.approver_name;

        await conn.execute(
          "UPDATE tickets SET status = 'Ditolak', rejection_reason = $1, approver_note = $2, updated_at = NOW() WHERE id = $3",
          [rejectionReason, rejectionReason, ticketId]
        );
        await conn.execute(
          "INSERT INTO ticket_timeline (ticket_id, event, event_time, actor_by, description) VALUES ($1, 'Pengajuan Ditolak', $2, $3, $4)",
          [ticketId, nowDisplay, approverName || 'Atasan Peninjau', `Alasan: ${rejectionReason}`]
        );
        await conn.execute(
          "INSERT INTO notifications (id, recipient_role, recipient_nip, recipient_name, actor_source, type, priority, title, message, ticket_id, is_read, created_at) VALUES ($1, 'karyawan', $2, $3, 'approver', 'error', 'high', $4, $5, $6, 0, NOW())",
          [
            generateNotifId(),
            ticket.applicant_nip,
            ticket.applicant_name,
            'Pengajuan Izin Ditolak',
            `Izin keluar Anda ke ${ticket.destination} ditolak. Alasan: ${rejectionReason}`,
            ticketId,
          ]
        );
        await sendTelegramNotification({
          title: 'Pengajuan Izin Ditolak',
          message: `Izin keluar Anda ke ${ticket.destination} ditolak. Alasan: ${rejectionReason}`,
          recipientRole: 'karyawan',
          recipientNip: ticket.applicant_nip,
          recipientName: ticket.applicant_name,
          ticketId,
          type: 'error',
          priority: 'high',
          dedupeKey: `${ticketId}|karyawan|${ticket.applicant_nip || ''}|error`,
        });
        break;
      }

      // [PANDUAN:PEMBATALAN] Membatalkan pengajuan izin dan mencatat alasan pembatalan ke timeline tiket.
      case 'cancel': {
        const cancellationReason = String(input.cancellationReason || 'Dibatalkan oleh pemohon.').trim();
        const cancelledBy = input.cancelledBy || ticket.applicant_name;

        await conn.execute(
          "UPDATE tickets SET status = 'Dibatalkan', cancellation_reason = $1, updated_at = NOW() WHERE id = $2",
          [cancellationReason, ticketId]
        );
        await conn.execute(
          "INSERT INTO ticket_timeline (ticket_id, event, event_time, actor_by, description) VALUES ($1, 'Pengajuan Dibatalkan', $2, $3, $4)",
          [ticketId, nowDisplay, cancelledBy, `Alasan: ${cancellationReason}`]
        );
        break;
      }

      // [PANDUAN:SCAN-OUT] Memvalidasi status Disetujui dan mencatat waktu serta gerbang keluar oleh petugas Pos Jaga.
      case 'scan_out': {
        if (ticket.status === 'Kedaluwarsa') {
          await conn.rollback();
          return sendResponse(
            false,
            null,
            'Akses Ditolak: Tiket telah KEDALUWARSA dan tidak dapat diproses Scan Out.',
            400
          );
        }
        if (ticket.status !== 'Disetujui') {
          await conn.rollback();
          return sendResponse(
            false,
            null,
            `Akses Ditolak: Hanya tiket berstatus 'Disetujui' yang dapat diproses Scan Out (status saat ini: ${ticket.status}).`,
            400
          );
        }

        const gate = input.gate || 'Pos 1 Gerbang Utama';
        const officer = input.officer || 'Petugas Keamanan';
        const scanOutTime = `${nowDisplay} (${gate})`;

        await conn.execute(
          "UPDATE tickets SET status = 'Sedang di Luar', scan_out_gate = $1, security_officer_out = $2, scan_out_time = $3, updated_at = NOW() WHERE id = $4",
          [gate, officer, scanOutTime, ticketId]
        );
        await conn.execute(
          "INSERT INTO ticket_timeline (ticket_id, event, event_time, actor_by, description, gate) VALUES ($1, 'Scan Out tercatat', $2, $3, $4, $5)",
          [ticketId, nowDisplay, `${officer} (${gate})`, `Karyawan meninggalkan kawasan pabrik melalui ${gate}.`, gate]
        );
        await sendTelegramNotification({
          title: 'Scan Out Gerbang Tercatat',
          message: `${ticket.applicant_name} telah melakukan Scan Out melalui ${gate} (Petugas: ${officer}).`,
          recipientRole: 'karyawan',
          recipientNip: ticket.applicant_nip,
          recipientName: ticket.applicant_name,
          ticketId,
          type: 'info',
          priority: 'normal',
        });
        break;
      }

      // [PANDUAN:TAP-IN] Mencatat kepulangan karyawan di gerbang, menghitung status keterlambatan, dan menyelesaikan tiket.
      case 'tap_in': {
        const gate = input.gate || 'Pos 1 Gerbang Utama';
        const officer = input.officer || 'Petugas Keamanan';
        const scanInTime = `${nowDisplay} (${gate})`;
        const isLate = input.isLate ? 1 : 0;
        const lateMinutes = Number(input.lateMinutes || 0);

        await conn.execute(
          "UPDATE tickets SET status = 'Selesai', scan_in_gate = $1, security_officer_in = $2, scan_in_time = $3, is_late = $4, late_minutes = $5, updated_at = NOW() WHERE id = $6",
          [gate, officer, scanInTime, isLate, lateMinutes, ticketId]
        );
        const tlEvent = isLate ? 'Tap In Terlambat' : 'Tap In tercatat';
        const tlDesc = isLate
          ? `Karyawan kembali ${lateMinutes} menit melewati estimasi melalui ${gate}.`
          : `Karyawan kembali tepat waktu ke kawasan pabrik melalui ${gate}.`;

        await conn.execute(
          'INSERT INTO ticket_timeline (ticket_id, event, event_time, actor_by, description, gate) VALUES ($1, $2, $3, $4, $5, $6)',
          [ticketId, tlEvent, nowDisplay, `${officer} (${gate})`, tlDesc, gate]
        );

        if (input.arrivalProofPhoto) {
          await conn.execute(
            'INSERT INTO ticket_arrival_proofs (ticket_id, photo_url, caption, uploaded_at) VALUES ($1, $2, $3, NOW())',
            [ticketId, input.arrivalProofPhoto, input.photoCaption || 'Foto verifikasi kehadiran di pos jaga']
          );
        }

        await conn.execute(
          "UPDATE ticket_extensions SET status = 'Diselesaikan', decided_at = NOW() WHERE ticket_id = $1 AND status = 'Menunggu Persetujuan'",
          [ticketId]
        );
        if (isLate) {
          await sendTelegramNotification({
            title: `Karyawan Terlambat Kembali (${lateMinutes} Menit)`,
            message: `${ticket.applicant_name} kembali terlambat ${lateMinutes} menit melalui ${gate} (Petugas: ${officer}).`,
            recipientRole: 'approver',
            recipientNip: ticket.approver_nip,
            recipientName: ticket.approver_name,
            ticketId,
            type: 'warning',
            priority: 'high',
          });
        }
        await sendTelegramNotification({
          title: isLate ? 'Tap In Tercatat (Terlambat)' : 'Izin Selesai (Tap In Tepat Waktu)',
          message: tlDesc,
          recipientRole: 'karyawan',
          recipientNip: ticket.applicant_nip,
          recipientName: ticket.applicant_name,
          ticketId,
          type: isLate ? 'warning' : 'success',
          priority: isLate ? 'high' : 'normal',
        });
        break;
      }

      // [PANDUAN:PERPANJANGAN] Mencatat permohonan perpanjangan waktu kembali di tabel ticket_extensions dan memberi tahu atasan.
      case 'request_extension': {
        const newEstimatedReturn = input.newEstimatedReturn || '';
        const extensionReason = input.reason || '';
        if (!newEstimatedReturn || !extensionReason) {
          await conn.rollback();
          return sendResponse(false, null, 'Waktu kembali baru dan alasan perpanjangan wajib diisi', 400);
        }
        907
        const [existingPending] = await conn.execute(
          "SELECT id FROM ticket_extensions WHERE ticket_id = $1 AND status = 'Menunggu Persetujuan' LIMIT 1",
          [ticketId]
        );
        const newTimeMysql = toMysqlDatetime(newEstimatedReturn);

        if (existingPending.length > 0) {
          await conn.execute(
            'UPDATE ticket_extensions SET new_estimated_return = $1, extension_reason = $2, requested_at = NOW() WHERE id = $3',
            [newTimeMysql, extensionReason, existingPending[0].id]
          );
        } else {
          await conn.execute(
            "INSERT INTO ticket_extensions (ticket_id, new_estimated_return, extension_reason, status, requested_at) VALUES ($1, $2, $3, 'Menunggu Persetujuan', NOW())",
            [ticketId, newTimeMysql, extensionReason]
          );
          await conn.execute(
            "INSERT INTO ticket_timeline (ticket_id, event, event_time, actor_by, description) VALUES ($1, 'Permohonan Perpanjangan Diajukan', $2, $3, $4)",
            [ticketId, nowDisplay, ticket.applicant_name, `Perpanjangan s/d ${newEstimatedReturn}. Alasan: ${extensionReason}`]
          );
          await sendTelegramNotification({
            title: `Permohonan Perpanjangan Waktu: ${ticket.applicant_name}`,
            message: `${ticket.applicant_name} mengajukan perpanjangan waktu kembali s/d ${newEstimatedReturn}. Alasan: ${extensionReason}`,
            recipientRole: 'approver',
            recipientNip: ticket.approver_nip,
            recipientName: ticket.approver_name,
            ticketId,
            type: 'warning',
            priority: 'high',
          });
        }
        break;
      }

      // [PANDUAN:PERPANJANGAN] Menyetujui perpanjangan waktu kembali dan memperbarui kolom estimated_return pada tabel tickets.
      case 'approve_extension': {
        const extensionId = Number(input.extensionId || 0);
        const approverName = input.approverName ?? ticket.approver_name;
        const note = input.note ?? 'Perpanjangan disetujui.';

        const [extRows] = extensionId > 0
          ? await conn.execute('SELECT * FROM ticket_extensions WHERE id = $1', [extensionId])
          : await conn.execute("SELECT * FROM ticket_extensions WHERE ticket_id = $1 AND status = 'Menunggu Persetujuan' ORDER BY id DESC LIMIT 1", [ticketId]);

        const extData = extRows[0];
        if (extData) {
          await conn.execute(
            "UPDATE ticket_extensions SET status = 'Disetujui', approver_note = $1, decided_at = NOW() WHERE id = $2",
            [note, extData.id]
          );
          await conn.execute('UPDATE tickets SET estimated_return = $1, updated_at = NOW() WHERE id = $2', [
            extData.new_estimated_return,
            ticketId,
          ]);
          await conn.execute(
            "INSERT INTO ticket_timeline (ticket_id, event, event_time, actor_by, description) VALUES ($1, 'Perpanjangan Waktu Disetujui', $2, $3, $4)",
            [ticketId, nowDisplay, approverName, `Estimasi kembali diperbarui s/d ${extData.new_estimated_return}. Catatan: ${note}`]
          );
          await sendTelegramNotification({
            title: 'Perpanjangan Waktu Disetujui',
            message: `Perpanjangan waktu izin ${ticketId} disetujui s/d ${extData.new_estimated_return} oleh ${approverName}.`,
            recipientRole: 'karyawan',
            recipientNip: ticket.applicant_nip,
            recipientName: ticket.applicant_name,
            ticketId,
            type: 'success',
            priority: 'normal',
          });
        }
        break;
      }

      // [PANDUAN:PERPANJANGAN] Menolak permohonan perpanjangan waktu kembali dan mengirim catatan ke karyawan.
      case 'reject_extension': {
        const extensionId = Number(input.extensionId || 0);
        const approverName = input.approverName ?? ticket.approver_name;
        const note = input.note ?? 'Perpanjangan ditolak, harap kembali segera.';

        const [extRows] = extensionId > 0
          ? await conn.execute('SELECT * FROM ticket_extensions WHERE id = $1', [extensionId])
          : await conn.execute("SELECT * FROM ticket_extensions WHERE ticket_id = $1 AND status = 'Menunggu Persetujuan' ORDER BY id DESC LIMIT 1", [ticketId]);

        const extData = extRows[0];
        if (extData) {
          await conn.execute(
            "UPDATE ticket_extensions SET status = 'Ditolak', approver_note = $1, decided_at = NOW() WHERE id = $2",
            [note, extData.id]
          );
          await conn.execute(
            "INSERT INTO ticket_timeline (ticket_id, event, event_time, actor_by, description) VALUES ($1, 'Perpanjangan Waktu Ditolak', $2, $3, $4)",
            [ticketId, nowDisplay, approverName, `Permohonan perpanjangan ditolak. Catatan: ${note}`]
          );
          await sendTelegramNotification({
            title: 'Perpanjangan Waktu Ditolak',
            message: `Permohonan perpanjangan waktu izin ${ticketId} ditolak oleh ${approverName}. Catatan: ${note}`,
            recipientRole: 'karyawan',
            recipientNip: ticket.applicant_nip,
            recipientName: ticket.applicant_name,
            ticketId,
            type: 'error',
            priority: 'high',
          });
        }
        break;
      }

      case 'cancel_extension': {
        await conn.execute(
          "UPDATE ticket_extensions SET status = 'Dibatalkan', decided_at = NOW() WHERE ticket_id = $1 AND status = 'Menunggu Persetujuan'",
          [ticketId]
        );
        await conn.execute(
          "INSERT INTO ticket_timeline (ticket_id, event, event_time, actor_by, description) VALUES ($1, 'Perpanjangan Dibatalkan', $2, $3, 'Permohonan perpanjangan waktu dibatalkan mandiri sebelum disetujui Atasan.')",
          [ticketId, nowDisplay, ticket.applicant_name]
        );
        break;
      }

      // [PANDUAN:ROMBONGAN] Mengubah status keikutsertaan anggota tim dinas menjadi batal pada tabel ticket_members.
      case 'cancel_member': {
        const memberNip = String(input.memberNip || '').trim();
        const memberName = String(input.memberName || 'Anggota Tim').trim();
        if (!memberNip) {
          await conn.rollback();
          return sendResponse(false, null, 'NIP anggota wajib disertakan', 400);
        }
        await conn.execute(
          "UPDATE ticket_members SET status = 'batal' WHERE ticket_id = $1 AND nip = $2",
          [ticketId, memberNip]
        );
        await conn.execute(
          "INSERT INTO ticket_timeline (ticket_id, event, event_time, actor_by, description) VALUES ($1, 'Anggota Mundur dari Tim', $2, $3, $4)",
          [
            ticketId,
            nowDisplay,
            `${memberName} (Anggota Tim)`,
            `${memberName} membatalkan keikutsertaan dalam dinas bersama ini. Pengajuan tetap berjalan untuk anggota lainnya.`,
          ]
        );
        break;
      }

      default:
        await conn.rollback();
        return sendResponse(false, null, `Aksi '${action}' tidak dikenal`, 400);
    }

    await conn.commit();
    return sendResponse(true, { ticketId, action }, `Aksi ${action} berhasil diproses`);
  } catch (error) {
    await conn.rollback();
    console.error('[api/tickets/update POST]', error);
    return sendResponse(false, null, 'Gagal memperbarui status tiket di server', 500);
  } finally {
    conn.release();
  }
}
