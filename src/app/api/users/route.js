import { query } from '@/lib/db';
import { sendResponse, getWibParts } from '@/lib/formatters';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const roleKey = searchParams.get('roleKey')?.trim() || null;
    const status = searchParams.get('status')?.trim() || null;

    let sql =
      'SELECT id, kujang_id, nip, username, name, email, phone, department, title, role, role_key, approver_level, direct_supervisor, supervisor, status, avatar, badge_color, registered_at, last_login FROM users';
    const clauses = [];
    const params = [];

    if (roleKey) {
      clauses.push('role_key = ?');
      params.push(roleKey);
    }
    if (status) {
      clauses.push('status = ?');
      params.push(status);
    }
    if (clauses.length > 0) {
      sql += ' WHERE ' + clauses.join(' AND ');
    }
    sql += ' ORDER BY id ASC';

    const users = await query(sql, params);
    const formatted = users.map((u) => ({
      id: u.id,
      kujangId: u.kujang_id,
      nip: u.nip,
      username: u.username,
      name: u.name,
      email: u.email,
      phone: u.phone,
      department: u.department,
      title: u.title,
      role: u.role,
      roleKey: u.role_key,
      approverLevel: Number(u.approver_level || 1),
      directSupervisor: u.direct_supervisor,
      supervisor: u.supervisor,
      status: u.status,
      avatar: u.avatar,
      badgeColor: u.badge_color,
      registeredAt: u.registered_at,
      lastLogin: u.last_login,
    }));

    return sendResponse(true, formatted, 'Data master pengguna berhasil dimuat');
  } catch (error) {
    return sendResponse(false, null, 'Gagal memuat pengguna: ' + error.message, 500);
  }
}

export async function POST(request) {
  let input = {};
  try {
    input = await request.json();
  } catch {
    return sendResponse(false, null, 'Data input JSON tidak valid', 400);
  }

  const action = String(input.action || 'login').trim();

  try {
    if (action === 'login') {
      const identifier = String(input.identifier || '').trim();
      const password = String(input.password || '').trim();

      if (!identifier || !password) {
        return sendResponse(false, null, 'Username/NIP dan password wajib diisi', 400);
      }

      const rows = await query(
        'SELECT * FROM users WHERE username = ? OR nip = ? OR email = ? LIMIT 1',
        [identifier, identifier, identifier]
      );
      const user = rows[0];

      if (!user) {
        return sendResponse(false, null, 'Akun tidak terdaftar di sistem Kujang ID', 404);
      }

      if (user.status === 'Dicabut' || user.status === 'Nonaktif') {
        return sendResponse(
          false,
          null,
          'Hak akses akun Anda sedang dinonaktifkan oleh Administrator',
          403
        );
      }

      // Kompatibel dengan password demo plain-text di DB saat ini
      const passwordValid = password === user.password;
      if (!passwordValid) {
        return sendResponse(false, null, 'Password yang Anda masukkan salah', 401);
      }

      const p = getWibParts(new Date());
      const nowDisplay = `Hari ini, ${p.hours}:${p.minutes} WIB`;
      await query('UPDATE users SET last_login = ? WHERE id = ?', [nowDisplay, user.id]);

      const userSession = {
        id: user.id,
        kujangId: user.kujang_id,
        nip: user.nip,
        username: user.username,
        name: user.name,
        email: user.email,
        phone: user.phone,
        department: user.department,
        title: user.title,
        role: user.role_key,
        roleKey: user.role_key,
        roleLabel: user.role,
        approverLevel: Number(user.approver_level || 1),
        directSupervisor: user.direct_supervisor,
        supervisor: user.supervisor,
        avatar: user.avatar,
        badgeColor: user.badge_color,
        lastLogin: nowDisplay,
      };

      return sendResponse(true, userSession, 'Login berhasil');
    }

    if (action === 'update_avatar') {
      const kujangId = String(input.kujangId || '').trim();
      const nip = String(input.nip || '').trim();
      const avatar = String(input.avatar || '').trim();
      if (!avatar || (!kujangId && !nip)) {
        return sendResponse(false, null, 'kujangId/nip dan avatar wajib disertakan', 400);
      }
      await query(
        'UPDATE users SET avatar = ? WHERE kujang_id = ? OR nip = ?',
        [avatar, kujangId, nip]
      );
      return sendResponse(true, { kujangId, nip, avatar }, 'Foto profil berhasil diperbarui');
    }

    return sendResponse(false, null, `Aksi '${action}' tidak dikenal`, 400);
  } catch (error) {
    return sendResponse(false, null, 'Gagal memproses autentikasi: ' + error.message, 500);
  }
}
