'use client';

import {
  AlertTriangle,
  BarChart3,
  Clock,
  FileText,
  ShieldCheck,
} from 'lucide-react';
import {
  DataTableOrCards,
  FilterToolbar,
  PermitCard,
  StatCard,
  StatGrid,
  type TableColumn,
  type ViewMode,
} from '@/components/ui';
import type { AdminTicket } from '@/services/adminHelpers';

export interface AdminDashboardTabProps {
  metrics: {
    outsideCount: number;
    total: number;
    pendingCount: number;
    overdueCount: number;
    expiredCount: number;
  };
  trafficStats: Array<{ hourLabel: string; outCount: number; inCount: number }>;
  departmentStats: Array<{ department: string; count: number; percentage: number }>;
  maxTraffic: number;
  ticketsCount: number;
  filteredTracking: AdminTicket[];
  search: string;
  onSearchChange: (value: string) => void;
  statusTrackFilter: string;
  onStatusTrackFilterChange: (value: string) => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  ticketColumns: TableColumn<AdminTicket>[];
  onSelectDetail: (ticket: AdminTicket) => void;
}

// [PANDUAN:DASHBOARD-ADMIN] Tab Monitoring Headcount Admin K3, metrik KPI, grafik trafik/departemen, dan pelacakan 7 status tiket.
export function AdminDashboardTab({
  metrics,
  trafficStats,
  departmentStats,
  maxTraffic,
  ticketsCount,
  filteredTracking,
  search,
  onSearchChange,
  statusTrackFilter,
  onStatusTrackFilterChange,
  viewMode,
  onViewModeChange,
  loading,
  error,
  onRetry,
  ticketColumns,
  onSelectDetail,
}: AdminDashboardTabProps) {
  return (
    <div className="space-y-5">
      {/* Calm Corporate Header + Headcount Alert */}
      <section className="rounded-2xl border border-border bg-card p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              <ShieldCheck className="h-3.5 w-3.5" />
              Pusat Kendali Pengamanan & K3
            </span>
            <h1 className="mt-2 text-xl font-bold text-foreground sm:text-2xl">
              Muster Roll & Headcount Personel
            </h1>
            <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
              {metrics.outsideCount === 0
                ? 'Seluruh personel berada di dalam kawasan industri pabrik (Kondisi Normal).'
                : `${metrics.outsideCount} personel terpantau berada di luar gerbang pabrik saat ini.`}
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-secondary/60 px-6 py-3 text-center">
            <p className="text-[11px] font-semibold text-muted-foreground uppercase">Di Luar Area</p>
            <p className="text-3xl font-extrabold text-primary">{metrics.outsideCount}</p>
          </div>
        </div>
      </section>

      <StatGrid>
        <StatCard
          label="Total Pengajuan"
          value={metrics.total}
          subtitle="Seluruh catatan izin"
          tone="indigo"
          icon={<FileText className="h-4 w-4" />}
        />
        <StatCard
          label="Menunggu Persetujuan"
          value={metrics.pendingCount}
          subtitle="Antrean atasan"
          tone="amber"
          icon={<Clock className="h-4 w-4" />}
        />
        <StatCard
          label="Personel Terlambat"
          value={metrics.overdueCount}
          subtitle="Melewati estimasi kembali"
          tone="rose"
          icon={<AlertTriangle className="h-4 w-4" />}
        />
        <StatCard
          label="Tiket Kedaluwarsa"
          value={metrics.expiredCount}
          subtitle="Hangus sebelum Scan Out"
          tone="slate"
          icon={<BarChart3 className="h-4 w-4" />}
        />
      </StatGrid>

      {/* 2-Column SVG Analytics */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-border bg-card p-4 shadow-xs sm:p-5">
          <h2 className="text-sm font-bold text-foreground">Lalu Lintas Gerbang Per Jam</h2>
          <p className="text-xs text-muted-foreground">Distribusi Scan Out & Tap In kawasan pabrik</p>
          <div className="mt-4 grid grid-cols-7 gap-2 items-end h-36">
            {trafficStats.map((pt) => (
              <div key={pt.hourLabel} className="flex flex-col items-center gap-1 h-full justify-end">
                <div className="flex w-full items-end justify-center gap-1 flex-1">
                  <div
                    title={`Keluar: ${pt.outCount}`}
                    className="w-2.5 rounded-t bg-emerald-500 transition-all"
                    style={{ height: `${Math.max(8, Math.round((pt.outCount / maxTraffic) * 100))}%` }}
                  />
                  <div
                    title={`Masuk: ${pt.inCount}`}
                    className="w-2.5 rounded-t bg-sky-500 transition-all"
                    style={{ height: `${Math.max(8, Math.round((pt.inCount / maxTraffic) * 100))}%` }}
                  />
                </div>
                <span className="text-[10px] font-medium text-muted-foreground">{pt.hourLabel.slice(0, 2)}</span>
              </div>
            ))}
          </div>
          <div className="mt-3 flex gap-4 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> Keluar (Scan Out)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-sky-500" /> Masuk (Tap In)
            </span>
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-card p-4 shadow-xs sm:p-5">
          <h2 className="text-sm font-bold text-foreground">Sebaran Izin per Departemen</h2>
          <p className="text-xs text-muted-foreground">Top 5 unit kerja berdasarkan volume izin</p>
          <div className="mt-4 space-y-3 text-xs">
            {departmentStats.length === 0 ? (
              <p className="py-8 text-center text-muted-foreground">Belum ada data departemen.</p>
            ) : (
              departmentStats.map((d) => (
                <div key={d.department}>
                  <div className="mb-1 flex justify-between gap-2">
                    <span className="truncate font-medium text-foreground">{d.department}</span>
                    <span className="shrink-0 font-bold text-muted-foreground">{d.count}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-secondary">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${Math.max(6, d.percentage)}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Live 7-Status Tracking */}
      <div className="space-y-3">
        <h2 className="text-base font-bold text-foreground">Pelacakan 7 Status Tiket Langsung</h2>
        <FilterToolbar
          search={search}
          onSearchChange={onSearchChange}
          viewMode={viewMode}
          onViewModeChange={onViewModeChange}
          activePill={statusTrackFilter}
          onPillChange={onStatusTrackFilterChange}
          pills={[
            { value: 'all', label: 'Semua', count: ticketsCount },
            { value: 'Menunggu Persetujuan', label: 'Menunggu' },
            { value: 'Menunggu Otorisasi Darurat', label: 'Darurat Terkunci' },
            { value: 'Disetujui', label: 'Disetujui' },
            { value: 'Sedang di Luar', label: 'Di Luar Area' },
            { value: 'Terlambat', label: 'Terlambat' },
            { value: 'Selesai', label: 'Selesai' },
            { value: 'Kedaluwarsa', label: 'Kedaluwarsa' },
          ]}
        />
        <DataTableOrCards
          items={filteredTracking}
          getKey={(t) => t.id}
          mode={viewMode}
          loading={loading}
          error={error}
          onRetry={onRetry}
          columns={ticketColumns}
          renderCard={(t) => (
            <PermitCard
              ticket={t}
              onOpenDetail={() => onSelectDetail(t)}
              actions={
                <button
                  type="button"
                  onClick={() => onSelectDetail(t)}
                  className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold"
                >
                  Detail
                </button>
              }
            />
          )}
        />
      </div>
    </div>
  );
}
