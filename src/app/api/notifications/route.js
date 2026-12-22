import { query, isMysql } from '@/lib/db';
import { sendResponse, generateNotifId } from '@/lib/formatters';
import { sendTelegramNotification } from '@/lib/telegram';
import { getSessionFromRequest, unauthorizedResponse } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const session = getSessionFromRequest(request);
  if (!session) return unauthorizedResponse();

  try {
    const { searchParams } = new URL(request.url);
    const role = searchParams.get('role')?.trim() || null;
    const nip = searchParams.get('nip')?.trim() || null;
    const limit = Math.max(1, Math.min(500, parseInt(searchParams.get('limit') || '50', 10) || 50));

    let sql = 'SELECT * FROM notifications';
    const clauses = [];
    const params = [];

    if (role) {
      params.push(role);
      clauses.push(`(recipient_role = $${params.length} OR recipient_role = 'all')`);
    }
    if (nip) {
      params.push(nip);
      clauses.push(`(recipient_nip = $${params.length} OR recipient_nip IS NULL)`);
    }
    if (clauses.length > 0) {
      sql += ' WHERE ' + clauses.join(' AND ');
    }
    params.push(limit);
    sql += ` ORDER BY created_at DESC LIMIT $${params.length}`;

    const notifs = await query(sql, params);
    const formatted = notifs.map((n) => ({
      id: n.id,
      recipientRole: n.recipient_role,
      recipientNip: n.recipient_nip,
      recipientName: n.recipient_name,
      actorSource: n.actor_source,
      type: n.type,
      priority: n.priority,
      title: n.title,
      message: n.message,
      ticketId: n.ticket_id,
      eventId: n.event_id,
      isRead: Boolean(n.is_read),
      createdAt: n.created_at,
    }));

    return sendResponse(true, formatted, 'Notifikasi berhasil dimuat');
  } catch (error) {
    return sendResponse(false, null, 'Gagal memuat notifikasi: ' + error.message, 500);
  }
}

export async function POST(request) {
  const session = getSessionFromRequest(request);
  if (!session) return unauthorizedResponse();

  let input = {};
  try {
    input = await request.json();
  } catch {
    return sendResponse(false, null, 'Data input JSON tidak valid', 400);
  }

  const action = String(input.action || 'mark_read').trim();

  try {
    if (action === 'mark_read') {
      const notifId = String(input.id || '').trim();
      if (!notifId) {
        return sendResponse(false, null, 'ID notifikasi wajib disertakan', 400);
      }
      await query('UPDATE notifications SET is_read = 1 WHERE id = $1', [notifId]);
      return sendResponse(true, { id: notifId }, 'Notifikasi telah ditandai dibaca');
    }

    if (action === 'mark_all_read') {
      const role = input.role ? String(input.role).trim() : null;
      const nip = input.nip ? String(input.nip).trim() : null;
      let sql = 'UPDATE notifications SET is_read = 1 WHERE is_read = 0';
      const params = [];

      if (role) {
        params.push(role);
        sql += ` AND (recipient_role = $${params.length} OR recipient_role = 'all')`;
      }
      if (nip) {
        params.push(nip);
        sql += ` AND (recipient_nip = $${params.length} OR recipient_nip IS NULL)`;
      }
      await query(sql, params);
      return sendResponse(true, null, 'Semua notifikasi telah ditandai dibaca');
    }

    if (action === 'create') {
      const title = String(input.title || '').trim();
      const message = String(input.message || '').trim();
      if (!title || !message) {
        return sendResponse(false, null, 'Title dan message notifikasi wajib diisi', 400);
      }

      const eventId = input.eventId && String(input.eventId).trim() ? String(input.eventId).trim() : null;
      if (eventId) {
        const existing = await query('SELECT id FROM notifications WHERE event_id = $1 LIMIT 1', [eventId]);
        if (existing.length > 0) {
          return sendResponse(true, { id: existing[0].id, duplicate: true }, 'Notifikasi sudah tercatat sebelumnya');
        }
      }

      const id = input.id ? String(input.id).trim() : generateNotifId();
      const insertNotifSql = isMysql
        ? `INSERT INTO notifications (id, recipient_role, recipient_nip, recipient_name, actor_source, type, priority, title, message, ticket_id, event_id, is_read, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 0, NOW())
           ON DUPLICATE KEY UPDATE id = id`
        : `INSERT INTO notifications (id, recipient_role, recipient_nip, recipient_name, actor_source, type, priority, title, message, ticket_id, event_id, is_read, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 0, NOW())
           ON CONFLICT (id) DO NOTHING`;
      await query(
        insertNotifSql,
        [
          id,
          input.recipientRole || 'karyawan',
          input.recipientNip ?? null,
          input.recipientName ?? null,
          input.actorSource || 'system',
          input.type || 'info',
          input.priority || 'normal',
          title,
          message,
          input.ticketId ?? null,
          eventId,
        ]
      );
      await sendTelegramNotification({
        title,
        message,
        recipientRole: input.recipientRole || 'karyawan',
        recipientNip: input.recipientNip ?? null,
        recipientName: input.recipientName ?? null,
        ticketId: input.ticketId ?? null,
        type: input.type || 'info',
        priority: input.priority || 'normal',
        dedupeKey: eventId || `${input.ticketId || id}|${input.recipientRole || 'karyawan'}|${input.recipientNip || ''}|${input.type || 'info'}`,
      });
      return sendResponse(true, { id }, 'Notifikasi baru berhasil dibuat', 201);
    }

    if (action === 'delete') {
      const notifId = String(input.id || '').trim();
      const eventId = String(input.eventId || '').trim();
      if (!notifId && !eventId) {
        return sendResponse(false, null, 'ID atau eventId notifikasi wajib disertakan', 400);
      }
      if (notifId && eventId) {
        await query('DELETE FROM notifications WHERE id = $1 OR event_id = $2', [notifId, eventId]);
      } else if (notifId) {
        await query('DELETE FROM notifications WHERE id = $1', [notifId]);
      } else {
        await query('DELETE FROM notifications WHERE event_id = $1', [eventId]);
      }
      return sendResponse(true, { id: notifId }, 'Notifikasi berhasil dihapus permanen');
    }

    if (action === 'delete_all' || action === 'clear_all') {
      const ids = Array.isArray(input.ids)
        ? input.ids.map((x) => String(x || '').trim()).filter(Boolean)
        : [];
      const role = input.role ? String(input.role).trim() : null;
      const nip = input.nip ? String(input.nip).trim() : null;

      if (ids.length > 0) {
        const placeholders = ids.map((_, i) => `$${i + 1}`).join(',');
        await query(`DELETE FROM notifications WHERE id IN (${placeholders})`, ids);
      }
      if (nip) {
        if (nip === 'PK-2024-8841') {
          await query(
            "DELETE FROM notifications WHERE recipient_nip = $1 OR (recipient_nip IS NULL AND recipient_role = 'karyawan')",
            [nip]
          );
        } else if (nip === 'PK-2015-1002') {
          await query(
            "DELETE FROM notifications WHERE recipient_nip = $1 OR (recipient_nip IS NULL AND recipient_role = 'approver')",
            [nip]
          );
        } else {
          await query('DELETE FROM notifications WHERE recipient_nip = $1', [nip]);
        }
      } else if (role) {
        await query('DELETE FROM notifications WHERE recipient_role = $1', [role]);
      }
      return sendResponse(true, null, 'Semua notifikasi pengguna berhasil dihapus permanen');
    }

    return sendResponse(false, null, `Aksi '${action}' tidak dikenal`, 400);
  } catch (error) {
    return sendResponse(false, null, 'Gagal memproses notifikasi: ' + error.message, 500);
  }
}
