'use client';

import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  FilePlus2,
  PhoneCall,
  QrCode,
  ShieldCheck,
} from 'lucide-react';
import { PermitCard, StatCard, StatGrid, StatusBadge } from '@/components/ui';
import type { EmployeeStatsSummary, EmployeeTicket } from '@/services/karyawanHelpers';
import type { PortalUserProfile } from '@/hooks/useKaryawanPortal';

// [PANDUAN:DASHBOARD-KARYAWAN] Tampilan ringkasan utama karyawan: statistik izin, tiket aktif, aksi cepat QR/perpanjangan/darurat.
export function KaryawanDashboardView({
  currentEmployee,
  stats,
  activeTicket,
  recentTickets,
  onGoPengajuan,
  onGoRiwayat,
  onOpenDetail,
  onOpenQr,
  onOpenEmergencyUnlock,
  onOpenExtend,
  onOpenArrivalProof,
}: {
  currentEmployee: PortalUserProfile;
  stats: EmployeeStatsSummary;
  activeTicket: EmployeeTicket | null;
  recentTickets: EmployeeTicket[];
  onGoPengajuan: () => void;
  onGoRiwayat: () => void;
  onOpenDetail: (t: EmployeeTicket) => void;
  onOpenQr: (t: EmployeeTicket) => void;
  onOpenEmergencyUnlock: (t: EmployeeTicket) => void;
  onOpenExtend: (t: EmployeeTicket) => void;
  onOpenArrivalProof: (t: EmployeeTicket) => void;
}) {
  const catTotal = Math.max(
    1,
    stats.byCategory.dinas + stats.byCategory.pribadi + stats.byCategory.darurat
  );

  return (
    <div className="space-y-5">
      {/* Hero Banner */}
      <section className="rounded-2xl bg-gradient-to-br from-[#064e3b] via-[#065f46] to-[#047857] p-5 text-white shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold">
              <ShieldCheck className="h-3.5 w-3.5" />
              Portal Karyawan • PT Pupuk Kujang Cikampek
            </span>
            <h1 className="mt-2.5 text-xl font-bold tracking-tight sm:text-2xl">
              Halo, {currentEmployee.name}
            </h1>
            <p className="mt-1 text-xs text-emerald-100 sm:text-sm">
              {currentEmployee.nip} • {currentEmployee.department}
              {currentEmployee.directSupervisor ? ` • Atasan: ${currentEmployee.directSupervisor}` : ''}
            </p>
          </div>

          <button
            type="button"
            onClick={onGoPengajuan}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-emerald-900 shadow-xs transition-transform hover:scale-[1.01] sm:text-sm"
          >
            <FilePlus2 className="h-4 w-4" />
            {activeTicket ? 'Lihat Izin Aktif' : 'Buat Pengajuan Izin'}
          </button>
        </div>
      </section>

      {/* Ringkasan Statistik */}
      <StatGrid>
        <StatCard
          label="Total Pengajuan"
          value={stats.total}
          subtitle="Semua catatan izin"
          tone="indigo"
          icon={<Clock className="h-4 w-4" />}
          onClick={onGoRiwayat}
        />
        <StatCard
          label="Izin Aktif Saat Ini"
          value={stats.activeCount}
          subtitle="Menunggu / Sedang berjalan"
          tone="sky"
          icon={<QrCode className="h-4 w-4" />}
          onClick={onGoPengajuan}
        />
        <StatCard
          label="Izin Selesai"
          value={stats.doneCount}
          subtitle="Kembali tercatat"
          tone="emerald"
          icon={<CheckCircle2 className="h-4 w-4" />}
          onClick={onGoRiwayat}
        />
        <StatCard
          label="Riwayat Terlambat"
          value={stats.lateCount}
          subtitle="Melewati estimasi kembali"
          tone="rose"
          icon={<AlertTriangle className="h-4 w-4" />}
          onClick={onGoRiwayat}
        />
      </StatGrid>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Kolom Kiri: Izin Aktif & Pengajuan Terbaru */}
        <div className="space-y-5 lg:col-span-2">
          <section className="rounded-2xl border border-border bg-card p-4 shadow-xs sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-foreground sm:text-base">Izin Aktif Saya</h2>
              {activeTicket && <StatusBadge status={activeTicket.status} size="sm" />}
            </div>

            {!activeTicket ? (
              <div className="rounded-xl border border-dashed border-border bg-secondary/30 p-5 text-center">
                <p className="text-sm font-medium text-foreground">
                  Tidak ada izin keluar area yang sedang aktif
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Anda dapat membuat pengajuan izin reguler maupun izin darurat kapan saja.
                </p>
                <button
                  type="button"
                  onClick={onGoPengajuan}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground"
                >
                  <FilePlus2 className="h-3.5 w-3.5" />
                  Ajukan Izin Baru
                </button>
              </div>
            ) : (
              <PermitCard
                ticket={{
                  id: activeTicket.id,
                  status: activeTicket.status,
                  applicantName: activeTicket.applicantName,
                  applicantNip: activeTicket.applicantNip,
                  department: activeTicket.department,
                  destination: activeTicket.destination,
                  reason: activeTicket.reason,
                  plannedExit: activeTicket.plannedExit,
                  estimatedReturn: activeTicket.estimatedReturn,
                  isEmergency: activeTicket.isEmergency,
                  isGroupDinas: activeTicket.isGroupDinas,
                  membersCount: activeTicket.members?.length,
                  lateMinutes: activeTicket.lateMinutes,
                }}
                onOpenDetail={() => onOpenDetail(activeTicket)}
                actions={
                  <>
                    <button
                      type="button"
                      onClick={() => onOpenDetail(activeTicket)}
                      className="rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-secondary"
                    >
                      Detail
                    </button>
                    {activeTicket.status === 'Menunggu Otorisasi Darurat' && (
                      <button
                        type="button"
                        onClick={() => onOpenEmergencyUnlock(activeTicket)}
                        className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                      >
                        Buka Kunci QR
                      </button>
                    )}
                    {activeTicket.status === 'Disetujui' && (
                      <button
                        type="button"
                        onClick={() => onOpenQr(activeTicket)}
                        className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
                      >
                        <QrCode className="h-3.5 w-3.5" />
                        Tampilkan QR Pass
                      </button>
                    )}
                    {(activeTicket.status === 'Sedang di Luar' || activeTicket.status === 'Terlambat') && (
                      <button
                        type="button"
                        onClick={() => onOpenExtend(activeTicket)}
                        className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                      >
                        Perpanjang Waktu
                      </button>
                    )}
                    {activeTicket.status === 'Menunggu Verifikasi Atasan' && (
                      <button
                        type="button"
                        onClick={() => onOpenArrivalProof(activeTicket)}
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                      >
                        <Camera className="h-3.5 w-3.5" />
                        Unggah Bukti Foto
                      </button>
                    )}
                  </>
                }
              />
            )}
          </section>

          <section className="rounded-2xl border border-border bg-card p-4 shadow-xs sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-foreground sm:text-base">Pengajuan Terbaru</h2>
              <button
                type="button"
                onClick={onGoRiwayat}
                className="text-xs font-semibold text-primary hover:underline"
              >
                Lihat Semua
              </button>
            </div>

            {recentTickets.length === 0 ? (
              <p className="py-4 text-center text-xs text-muted-foreground">
                Belum ada riwayat pengajuan.
              </p>
            ) : (
              <div className="divide-y divide-border">
                {recentTickets.slice(0, 4).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onOpenDetail(t)}
                    className="flex w-full items-center justify-between gap-3 py-2.5 text-left transition-colors hover:bg-secondary/35 rounded-lg px-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-foreground sm:text-sm">
                        #{t.id} — {t.destination}
                      </p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {t.category} • {t.plannedExit}
                      </p>
                    </div>
                    <StatusBadge status={t.status} size="sm" />
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Kolom Kanan: Sebaran Kategori & Kontak Pos Jaga */}
        <div className="space-y-4">
          <section className="rounded-2xl border border-border bg-card p-4 shadow-xs">
            <h3 className="text-sm font-bold text-foreground">Sebaran Kategori Izin</h3>
            <div className="mt-3 space-y-2.5 text-xs">
              {[
                { label: 'Dinas Kantor', count: stats.byCategory.dinas, bar: 'bg-emerald-600' },
                { label: 'Urusan Pribadi', count: stats.byCategory.pribadi, bar: 'bg-sky-600' },
                { label: 'Izin Darurat', count: stats.byCategory.darurat, bar: 'bg-rose-600' },
              ].map((row) => {
                const pct = Math.round((row.count / catTotal) * 100);
                return (
                  <div key={row.label}>
                    <div className="mb-1 flex justify-between">
                      <span className="font-medium text-foreground">{row.label}</span>
                      <span className="font-semibold text-muted-foreground">{row.count}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-secondary">
                      <div
                        className={`h-full rounded-full ${row.bar}`}
                        style={{ width: `${row.count > 0 ? Math.max(8, pct) : 0}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-card p-4 shadow-xs">
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-foreground">
              <PhoneCall className="h-4 w-4 text-primary" />
              Kontak Pos Jaga 1 (Gerbang Utama)
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              Pos Pengamanan Utama PT Pupuk Kujang Cikampek siap melayani verifikasi QR keluar/masuk 24 jam. Hubungi ext. <strong>1101</strong> bila ada kendala pemindaian di gerbang.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
