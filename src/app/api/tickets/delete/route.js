import { pool, query, isMysql } from '@/lib/db';
import { sendResponse } from '@/lib/formatters';
import { getSessionFromRequest, unauthorizedResponse } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  const session = getSessionFromRequest(request);
  if (!session) return unauthorizedResponse();

  let input = {};
  try {
    input = await request.json();
  } catch {
    return sendResponse(false, null, 'Data input JSON tidak valid', 400);
  }

  const ticketId = String(input.ticketId || '').trim();
  const ticketIds = Array.isArray(input.ticketIds)
    ? input.ticketIds.map((x) => String(x || '').trim()).filter(Boolean)
    : [];
  if (ticketId && !ticketIds.includes(ticketId)) {
    ticketIds.push(ticketId);
  }

  if (ticketIds.length === 0) {
    return sendResponse(false, null, 'Parameter ticketId atau ticketIds wajib disertakan', 400);
  }

  const action = String(input.action || 'soft_delete').trim();

  if (action === 'purge' && session.role !== 'admin') {
    return sendResponse(false, null, 'Akses ditolak: hanya Admin yang dapat menghapus permanen data tiket.', 403);
  }

  try {
    if (action === 'purge') {
      const placeholders = ticketIds.map((_, i) => `$${i + 1}`).join(',');
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        await conn.execute(`DELETE FROM ticket_timeline WHERE ticket_id IN (${placeholders})`, ticketIds);
        await conn.execute(`DELETE FROM ticket_members WHERE ticket_id IN (${placeholders})`, ticketIds);
        await conn.execute(`DELETE FROM ticket_extensions WHERE ticket_id IN (${placeholders})`, ticketIds);
        await conn.execute(`DELETE FROM ticket_arrival_proofs WHERE ticket_id IN (${placeholders})`, ticketIds);
        await conn.execute(`DELETE FROM ticket_soft_deletes WHERE ticket_id IN (${placeholders})`, ticketIds);
        await conn.execute(`DELETE FROM tickets WHERE id IN (${placeholders})`, ticketIds);
        await conn.commit();
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
      return sendResponse(
        true,
        { ticketIds },
        'Tiket berhasil dihapus permanen oleh Administrator'
      );
    }

    // Soft-delete: paksa role & nip berasal dari sesi (kecuali admin)
    const isAdmin = session.role === 'admin';
    const role = isAdmin ? String(input.role || 'admin').trim() : session.role;
    const nip = isAdmin ? String(input.nip || session.nip || '').trim() : session.nip;

    // Non-admin hanya boleh soft-delete tiket yang terkait dengan dirinya
    let allowedIds = ticketIds;
    if (!isAdmin && session.role !== 'security') {
      const placeholders = ticketIds.map((_, i) => `$${i + 1}`).join(',');
      const foundRows = await query(
        `SELECT id, applicant_nip, approver_nip FROM tickets WHERE id IN (${placeholders})`,
        ticketIds
      );
      if (session.role === 'approver' || session.role === 'approver2') {
        allowedIds = foundRows
          .filter((r) => r.approver_nip === session.nip)
          .map((r) => r.id);
      } else {
        const memberRows = await query(
          `SELECT ticket_id FROM ticket_members WHERE ticket_id IN (${placeholders}) AND nip = $${ticketIds.length + 1}`,
          [...ticketIds, session.nip]
        );
        const memberSet = new Set(memberRows.map((m) => m.ticket_id));
        allowedIds = foundRows
          .filter((r) => r.applicant_nip === session.nip || memberSet.has(r.id))
          .map((r) => r.id);
      }
    }

    if (allowedIds.length === 0) {
      return sendResponse(false, null, 'Tidak ada tiket yang berwenang untuk disembunyikan.', 403);
    }

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const softDeleteSql = isMysql
        ? `INSERT INTO ticket_soft_deletes (ticket_id, deleted_by_role, deleted_by_nip, deleted_at)
           VALUES ($1, $2, $3, NOW())
           ON DUPLICATE KEY UPDATE deleted_at = NOW()`
        : `INSERT INTO ticket_soft_deletes (ticket_id, deleted_by_role, deleted_by_nip, deleted_at)
           VALUES ($1, $2, $3, NOW())
           ON CONFLICT (ticket_id, deleted_by_role, deleted_by_nip)
           DO UPDATE SET deleted_at = NOW()`;
      for (const tid of allowedIds) {
        await conn.execute(softDeleteSql, [tid, role, nip]);
      }
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }

    return sendResponse(
      true,
      { ticketIds: allowedIds, count: allowedIds.length, role, nip },
      `${allowedIds.length} tiket berhasil disembunyikan dari riwayat Anda`
    );
  } catch (error) {
    return sendResponse(false, null, 'Gagal menghapus tiket: ' + error.message, 500);
  }
}
