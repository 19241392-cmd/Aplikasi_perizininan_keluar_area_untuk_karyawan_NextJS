'use client';

import { useState, type ReactNode } from 'react';
import {
  Bell,
  LogOut,
  Moon,
  RefreshCw,
  Sun,
  UserCheck,
  type LucideIcon,
} from 'lucide-react';
import { ConfirmDialog, ResponsiveModal } from '@/components/ui';
import type { PortalNotificationItem } from '@/hooks/useKaryawanPortal';
import { performClientLogout } from '@/lib/clientSession';
import { cn } from '@/lib/utils';

export const DEMO_ROLE_OPTIONS = [
  { role: 'karyawan', id: 'KJG-991024', label: 'Karyawan 1 (Budi)' },
  { role: 'karyawan2', id: 'KJG-991025', label: 'Karyawan 2 (Arthur)' },
  { role: 'approver', id: 'KJG-881201', label: 'Atasan 1 (Hendra)' },
  { role: 'approver2', id: 'KJG-881202', label: 'Atasan 2 / Plt (Dewi)' },
  { role: 'security', id: 'KJG-774419', label: 'Pos Jaga 1 (Sertu Agus)' },
  { role: 'admin', id: 'KJG-661009', label: 'Admin K3 (Bambang)' },
];

export interface PortalNavItem {
  key: string;
  label: string;
  mobileLabel?: string;
  badgeCount?: number;
  icon: LucideIcon;
}

export interface PortalShellProps {
  roleLabel: string;
  actorName: string;
  actorSubtitle: string;
  activeRole: string;
  onSwitchRole: (role: string, kujangId?: string) => void;
  navItems: PortalNavItem[];
  activeTab: string;
  onTabChange: (tabKey: string) => void;
  pageTitle: string;
  notifications: PortalNotificationItem[];
  onMarkNotificationsRead: () => void | Promise<void>;
  loading: boolean;
  onRefresh: () => void | Promise<void>;
  isDark: boolean;
  onToggleTheme: () => void;
  headerExtra?: ReactNode;
  children: ReactNode;
}

// [PANDUAN:TAHAP4-PORTAL-SHELL] Kerangka tata letak terpadu Desktop + Mobile yang dipakai bersama lintas peran.
export function PortalShell({
  roleLabel,
  actorName,
  actorSubtitle,
  activeRole,
  onSwitchRole,
  navItems,
  activeTab,
  onTabChange,
  pageTitle,
  notifications,
  onMarkNotificationsRead,
  loading,
  onRefresh,
  isDark,
  onToggleTheme,
  headerExtra,
  children,
}: PortalShellProps) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col md:flex-row">
      {/* Sidebar Desktop */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:border-r md:border-border md:bg-card shrink-0">
        <div className="flex items-center gap-3 border-b border-border px-5 py-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/pupuk-kujang-cikampek-seeklogo.png"
            alt="Logo PT Pupuk Kujang"
            className="h-9 w-9 rounded-lg object-contain"
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-foreground">SAKTI GatePass</p>
            <p className="truncate text-[11px] text-muted-foreground">{roleLabel}</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3" aria-label={`Navigasi ${roleLabel}`}>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onTabChange(item.key)}
                className={cn(
                  'flex w-full items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors',
                  active
                    ? 'bg-primary text-primary-foreground shadow-xs'
                    : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                )}
              >
                <span className="flex items-center gap-3 truncate">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                  <span
                    className={cn(
                      'rounded-full px-2 py-0.5 text-[10px] font-bold',
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300'
                    )}
                  >
                    {item.badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="space-y-2 border-t border-border p-3">
          <div className="rounded-xl bg-secondary/60 p-3">
            <p className="truncate text-xs font-bold text-foreground">{actorName}</p>
            <p className="truncate text-[11px] text-muted-foreground">{actorSubtitle}</p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onToggleTheme}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-border bg-card py-2 text-xs font-medium hover:bg-secondary"
            >
              {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              {isDark ? 'Terang' : 'Gelap'}
            </button>
            <button
              type="button"
              onClick={() => setLogoutOpen(true)}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300"
            >
              <LogOut className="h-3.5 w-3.5" />
              Keluar
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col pb-20 md:pb-0">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-border bg-card/95 px-4 py-3 backdrop-blur-sm sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/pupuk-kujang-cikampek-seeklogo.png"
              alt="Pupuk Kujang"
              className="h-7 w-7 rounded md:hidden"
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-foreground">{pageTitle}</p>
              <p className="truncate text-[11px] text-muted-foreground md:hidden">{actorName}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {headerExtra}

            <div className="flex items-center gap-1.5 rounded-lg border border-border bg-secondary/70 px-2 py-1">
              <UserCheck className="hidden h-3.5 w-3.5 text-primary sm:block" />
              <select
                aria-label="Ganti Peran Demo"
                value={activeRole}
                onChange={(e) => {
                  const chosen = DEMO_ROLE_OPTIONS.find((o) => o.role === e.target.value);
                  onSwitchRole(e.target.value, chosen?.id);
                }}
                className="bg-transparent text-xs font-semibold text-foreground focus:outline-none"
              >
                {DEMO_ROLE_OPTIONS.map((opt) => (
                  <option key={opt.role} value={opt.role} className="bg-card text-foreground">
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => void onRefresh()}
              aria-label="Segarkan data"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
            </button>

            <button
              type="button"
              onClick={() => {
                setNotifOpen(true);
                if (unreadCount > 0) void onMarkNotificationsRead();
              }}
              aria-label="Buka notifikasi"
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Ubah tema"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:bg-secondary md:hidden"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6">{children}</main>
      </div>

      {/* Bottom Navigation Mobile */}
      <nav
        aria-label="Navigasi Bawah Mobile"
        className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-border bg-card/95 px-2 py-1.5 backdrop-blur-sm md:hidden"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onTabChange(item.key)}
              className={cn(
                'relative flex flex-1 flex-col items-center justify-center gap-0.5 rounded-lg py-1 text-[11px] font-semibold',
                active ? 'text-primary' : 'text-muted-foreground'
              )}
            >
              <Icon className="h-4 w-4" />
              <span className="truncate">{item.mobileLabel || item.label}</span>
              {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                <span className="absolute top-0.5 right-3 h-2 w-2 rounded-full bg-rose-600" />
              )}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setLogoutOpen(true)}
          className="flex flex-1 flex-col items-center justify-center gap-0.5 rounded-lg py-1 text-[11px] font-semibold text-rose-600"
        >
          <LogOut className="h-4 w-4" />
          <span>Keluar</span>
        </button>
      </nav>

      <ResponsiveModal
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        title="Pusat Notifikasi"
        subtitle={`${notifications.length} pemberitahuan tercatat`}
        size="md"
      >
        <div className="space-y-2.5">
          {notifications.length === 0 ? (
            <p className="py-8 text-center text-xs text-muted-foreground">
              Belum ada pemberitahuan terbaru.
            </p>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className="rounded-xl border border-border bg-secondary/40 p-3 text-xs"
              >
                <p className="font-bold text-foreground">{n.title}</p>
                <p className="mt-1 text-muted-foreground">{n.message}</p>
              </div>
            ))
          )}
        </div>
      </ResponsiveModal>

      <ConfirmDialog
        open={logoutOpen}
        onClose={() => setLogoutOpen(false)}
        variant="warning"
        title="Keluar dari Aplikasi"
        confirmText="Ya, Keluar"
        description="Anda akan mengakhiri sesi portal perizinan saat ini dan kembali ke layar login KUJANG ID."
        onConfirm={() => {
          setLogoutOpen(false);
          void performClientLogout();
        }}
      />
    </div>
  );
}
