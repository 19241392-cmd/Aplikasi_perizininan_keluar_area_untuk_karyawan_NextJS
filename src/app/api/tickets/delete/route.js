import { pool, query } from '@/lib/db';
import { sendResponse } from '@/lib/formatters';
import { validateTicketDeleteInput } from '@/services/validators';
import { resolveSoftDeleteActor } from '@/services/authGuards';
import { getSessionFromRequest, unauthorizedResponse } from '@/lib/session';

export const dynamic = 'force-dynamic';

// [PANDUAN:ARSIP-TIKET] Endpoint POST /api/tickets/delete untuk soft-delete riwayat per aktor atau penghapusan permanen oleh admin.
// [PANDUAN:ALUR-DARI] Dipanggil dari: src/hooks/useKaryawanPortal.ts & src/hooks/useAdminPortal.ts
export async function POST(request) {
  const session = getSessionFromRequest(request);
  if (!session) return unauthorizedResponse();

  let input = {};
  try {
    input = await request.json();
  } catch {
    return sendResponse(false, null, 'Data input JSON tidak valid', 400);
  }

  const validated = validateTicketDeleteInput(input);
  if (!validated.ok) {
    return sendResponse(false, null, validated.error, validated.status);
  }
  const { ticketIds, action } = validated.data;
  const { role, nip } = resolveSoftDeleteActor(session, input.role, input.nip);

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
      for (const tid of ticketIds) {
        await conn.execute(
          `INSERT INTO ticket_soft_deletes (ticket_id, deleted_by_role, deleted_by_nip, deleted_at)
           VALUES ($1, $2, $3, NOW())
           ON CONFLICT (ticket_id, deleted_by_role, deleted_by_nip)
           DO UPDATE SET deleted_at = NOW()`,
          [tid, role, nip]
        );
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
    console.error('[api/tickets/delete POST]', error);
    return sendResponse(false, null, 'Gagal memproses pengarsipan tiket', 500);
  }
}
