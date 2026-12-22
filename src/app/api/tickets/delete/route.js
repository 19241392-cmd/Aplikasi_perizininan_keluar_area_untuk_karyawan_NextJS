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
  const role = String(input.role || 'karyawan').trim();
  const nip = String(input.nip || '').trim();

  if (action === 'purge' && session.role !== 'admin') {
    return sendResponse(false, null, 'Akses ditolak: hanya Admin yang dapat menghapus permanen data tiket.', 403);
  }

  try {
    if (action === 'purge') {
      const placeholders = ticketIds.map((_, i) => `$${i + 1}`).join(',');
      await query(`DELETE FROM tickets WHERE id IN (${placeholders})`, ticketIds);
      return sendResponse(
        true,
        { ticketIds },
        'Tiket berhasil dihapus permanen oleh Administrator'
      );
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
      for (const tid of ticketIds) {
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
      { ticketIds, count: ticketIds.length, role, nip },
      `${ticketIds.length} tiket berhasil disembunyikan dari riwayat Anda`
    );
  } catch (error) {
    return sendResponse(false, null, 'Gagal menghapus tiket: ' + error.message, 500);
  }
}
