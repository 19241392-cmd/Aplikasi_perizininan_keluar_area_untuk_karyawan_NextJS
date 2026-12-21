// [PANDUAN:TAHAP5-ADMIN-HELPER] Helper murni analitik headcount, sebaran departemen, audit trail, laporan K3, dan direktori pengguna Admin.
import { isFinalStatus, isOutsideAreaStatus } from '@/services/ticketRules';
import type { EmployeeTicket } from '@/services/karyawanHelpers';
import type { PortalUserProfile } from '@/hooks/useKaryawanPortal';

export interface AdminTicket extends EmployeeTicket {
  deletedFromAudit?: boolean;
}

export interface AdminMetricsSummary {
  total: number;
  outsideCount: number;
  overdueCount: number;
  pendingCount: number;
  approvedCount: number;
  completedCount: number;
  expiredCount: number;
  outsideTickets: AdminTicket[];
}

export interface DepartmentVolumeItem {
  department: string;
  count: number;
  percentage: number;
}

export interface HourlyTrafficPoint {
  hourLabel: string;
  outCount: number;
  inCount: number;
}

export interface FlattenedAuditEvent {
  uid: string;
  ticketId: string;
  applicantName: string;
  applicantNip: string;
  department: string;
  event: string;
  time: string;
  by: string;
  desc: string;
  ticket: AdminTicket;
}

export function computeAdminMetrics(tickets: AdminTicket[]): AdminMetricsSummary {
  const outsideTickets: AdminTicket[] = [];
  let overdueCount = 0;
  let pendingCount = 0;
  let approvedCount = 0;
  let completedCount = 0;
  let expiredCount = 0;

  for (const t of tickets || []) {
    if (isOutsideAreaStatus(t.status)) outsideTickets.push(t);
    if (t.status === 'Terlambat') overdueCount++;
    else if (t.status === 'Menunggu Persetujuan' || t.status === 'Menunggu Otorisasi Darurat') pendingCount++;
    else if (t.status === 'Disetujui') approvedCount++;
    else if (String(t.status || '').startsWith('Selesai')) completedCount++;
    else if (t.status === 'Kedaluwarsa' || t.status === 'Kadaluwarsa') expiredCount++;
  }

  return {
    total: (tickets || []).length,
    outsideCount: outsideTickets.length,
    overdueCount,
    pendingCount,
    approvedCount,
    completedCount,
    expiredCount,
    outsideTickets,
  };
}

export function computeDepartmentVolume(tickets: AdminTicket[], limit = 5): DepartmentVolumeItem[] {
  const counts = new Map<string, number>();
  for (const t of tickets || []) {
    const dept = String(t.department || 'Lainnya').trim() || 'Lainnya';
    counts.set(dept, (counts.get(dept) || 0) + 1);
  }
  const sorted = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit);
  const maxVal = sorted[0]?.[1] || 1;
  return sorted.map(([department, count]) => ({
    department,
    count,
    percentage: Math.round((count / maxVal) * 100),
  }));
}

function extractHourFromText(timeStr: string | null | undefined): number | null {
  if (!timeStr) return null;
  const s = String(timeStr);
  const m = s.match(/\b(\d{2})[:.](\d{2})\b/);
  if (!m) return null;
  const h = Number(m[1]);
  return h >= 0 && h <= 23 ? h : null;
}

export function computeHourlyTraffic(tickets: AdminTicket[]): HourlyTrafficPoint[] {
  const buckets = new Map<number, { outCount: number; inCount: number }>();
  for (let h = 6; h <= 18; h += 2) {
    buckets.set(h, { outCount: 0, inCount: 0 });
  }

  const snapHour = (h: number) => Math.max(6, Math.min(18, Math.floor(h / 2) * 2));

  for (const t of tickets || []) {
    const outH = extractHourFromText(t.scanOutTime || t.plannedExit);
    if (outH !== null) {
      const slot = buckets.get(snapHour(outH));
      if (slot) slot.outCount++;
    }
    const inH = extractHourFromText(t.scanInTime || t.tapInTime);
    if (inH !== null) {
      const slot = buckets.get(snapHour(inH));
      if (slot) slot.inCount++;
    }
  }

  return Array.from(buckets.entries()).map(([h, counts]) => ({
    hourLabel: `${String(h).padStart(2, '0')}:00`,
    outCount: counts.outCount,
    inCount: counts.inCount,
  }));
}

export function flattenAuditEvents(
  tickets: AdminTicket[],
  options: { search?: string; eventFilter?: string } = {}
): FlattenedAuditEvent[] {
  const search = String(options.search || '').trim().toLowerCase();
  const eventFilter = String(options.eventFilter || 'all').trim().toLowerCase();
  const rows: FlattenedAuditEvent[] = [];

  for (const t of tickets || []) {
    if (t.deletedFromAudit) continue;
    const timeline = Array.isArray(t.timeline) ? t.timeline : [];
    timeline.forEach((tl, idx) => {
      const evName = String(tl.event || tl.title || 'Aktivitas');
      const by = String(tl.by || tl.actor || t.applicantName || '-');
      const desc = String(tl.desc || tl.description || '-');
      const time = String(tl.time || '-');

      if (eventFilter !== 'all') {
        const lowerEv = evName.toLowerCase();
        if (!lowerEv.includes(eventFilter)) return;
      }

      if (search) {
        const hay = `${t.id} ${t.applicantName} ${t.applicantNip} ${evName} ${by} ${desc}`.toLowerCase();
        if (!hay.includes(search)) return;
      }

      rows.push({
        uid: `${t.id}-${idx}`,
        ticketId: t.id,
        applicantName: t.applicantName,
        applicantNip: t.applicantNip,
        department: t.department,
        event: evName,
        time,
        by,
        desc,
        ticket: t,
      });
    });
  }

  return rows;
}

export function filterAdminReportTickets(
  tickets: AdminTicket[],
  options: { search?: string; statusFilter?: string; categoryFilter?: string } = {}
): AdminTicket[] {
  const search = String(options.search || '').trim().toLowerCase();
  const statusFilter = String(options.statusFilter || 'final').trim();
  const categoryFilter = String(options.categoryFilter || 'all').trim();

  return (tickets || []).filter((t) => {
    if (statusFilter === 'final') {
      if (!isFinalStatus(t.status)) return false;
    } else if (statusFilter !== 'all' && t.status !== statusFilter) {
      return false;
    }

    if (categoryFilter !== 'all') {
      if (categoryFilter === 'darurat') {
        if (!t.isEmergency) return false;
      } else if (t.category !== categoryFilter) {
        return false;
      }
    }

    if (search) {
      const hay = `${t.id} ${t.applicantName} ${t.applicantNip} ${t.department} ${t.destination} ${t.reason}`
        .toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });
}

export function buildExcelReportRows(tickets: AdminTicket[]): Record<string, unknown>[] {
  return (tickets || []).map((t, index) => ({
    No: index + 1,
    'No. Tiket': t.id,
    'Nama Karyawan': t.applicantName,
    NIP: t.applicantNip,
    Departemen: t.department,
    Kategori: t.isEmergency ? `${t.category} (Darurat)` : t.category,
    Jenis: t.type,
    Tujuan: t.destination,
    Alasan: t.reason,
    'Rencana Keluar': t.plannedExit,
    'Estimasi Kembali': t.estimatedReturn || '-',
    'Scan Out': t.scanOutTime || '-',
    'Scan In / Tap In': t.scanInTime || t.tapInTime || '-',
    'Status Akhir': t.status,
    'Terlambat (Menit)': t.lateMinutes || 0,
  }));
}

export function filterAdminUsers(
  users: PortalUserProfile[],
  options: { search?: string; roleFilter?: string } = {}
): PortalUserProfile[] {
  const search = String(options.search || '').trim().toLowerCase();
  const roleFilter = String(options.roleFilter || 'all').trim();

  return (users || []).filter((u) => {
    if (roleFilter !== 'all' && u.roleKey !== roleFilter) {
      return false;
    }
    if (search) {
      const hay = `${u.kujangId} ${u.nip} ${u.name} ${u.email || ''} ${u.department} ${u.role}`
        .toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });
}
