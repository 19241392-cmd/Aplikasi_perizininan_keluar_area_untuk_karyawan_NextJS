'use client';

import {
  Pencil,
  Trash2,
  UserCheck,
  UserPlus,
  UserX,
} from 'lucide-react';
import {
  DataTableOrCards,
  FilterToolbar,
  type TableColumn,
  type ViewMode,
} from '@/components/ui';
import type { PortalUserProfile } from '@/hooks/useKaryawanPortal';

export interface AdminUsersTabProps {
  filteredUsers: PortalUserProfile[];
  search: string;
  onSearchChange: (value: string) => void;
  userRoleFilter: string;
  onUserRoleFilterChange: (value: string) => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onAddUser: () => void;
  onEditUser: (user: PortalUserProfile) => void;
  onToggleUser: (user: PortalUserProfile) => void;
  onDeleteUser: (user: PortalUserProfile) => void;
}

// [PANDUAN:KELOLA-USER-ADMIN] Tab Manajemen Hak Akses KUJANG ID (tambah, edit, cabut/aktifkan akses, hapus akun).
export function AdminUsersTab({
  filteredUsers,
  search,
  onSearchChange,
  userRoleFilter,
  onUserRoleFilterChange,
  viewMode,
  onViewModeChange,
  loading,
  error,
  onRetry,
  onAddUser,
  onEditUser,
  onToggleUser,
  onDeleteUser,
}: AdminUsersTabProps) {
  const userColumns: TableColumn<PortalUserProfile>[] = [
    {
      key: 'id',
      header: 'KUJANG ID / NIP',
      render: (u) => (
        <div className="text-xs">
          <p className="font-mono font-bold text-primary">{u.kujangId}</p>
          <p className="text-muted-foreground">{u.nip}</p>
        </div>
      ),
    },
    {
      key: 'name',
      header: 'Pengguna',
      render: (u) => (
        <div>
          <p className="font-semibold text-foreground">{u.name}</p>
          <p className="text-xs text-muted-foreground">{u.email}</p>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Peran & Departemen',
      render: (u) => (
        <div className="text-xs">
          <p className="font-semibold text-foreground">{u.role}</p>
          <p className="text-muted-foreground">{u.department}</p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Akses',
      render: (u) => (
        <span
          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
            u.status === 'Aktif'
              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
              : 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
          }`}
        >
          {u.status || 'Aktif'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Aksi',
      align: 'right',
      render: (u) => (
        <div className="inline-flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onEditUser(u)}
            aria-label={`Edit ${u.name}`}
            className="rounded-lg border border-border p-1.5 text-foreground hover:bg-secondary"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onToggleUser(u)}
            aria-label={u.status === 'Aktif' ? `Cabut akses ${u.name}` : `Aktifkan ${u.name}`}
            className="rounded-lg border border-amber-200 p-1.5 text-amber-700 hover:bg-amber-50 dark:border-amber-900/60"
          >
            {u.status === 'Aktif' ? <UserX className="h-3.5 w-3.5" /> : <UserCheck className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => onDeleteUser(u)}
            aria-label={`Hapus ${u.name}`}
            className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50 dark:border-rose-900/60"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-foreground">Manajemen Hak Akses KUJANG ID</h2>
          <p className="text-xs text-muted-foreground">
            Total {filteredUsers.length} akun terdaftar di direktori sistem.
          </p>
        </div>
        <button
          type="button"
          onClick={onAddUser}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground"
        >
          <UserPlus className="h-4 w-4" />
          Tambah Pengguna
        </button>
      </div>

      <FilterToolbar
        search={search}
        onSearchChange={onSearchChange}
        searchPlaceholder="Cari KUJANG ID, nama, NIP, email, atau departemen..."
        viewMode={viewMode}
        onViewModeChange={onViewModeChange}
        activePill={userRoleFilter}
        onPillChange={onUserRoleFilterChange}
        pills={[
          { value: 'all', label: 'Semua Peran' },
          { value: 'karyawan', label: 'Karyawan' },
          { value: 'approver', label: 'Atasan 1' },
          { value: 'approver2', label: 'Atasan 2' },
          { value: 'security', label: 'Pos Jaga' },
          { value: 'admin', label: 'Admin K3' },
        ]}
      />

      <DataTableOrCards
        items={filteredUsers}
        getKey={(u) => u.kujangId || u.nip}
        mode={viewMode}
        loading={loading}
        error={error}
        onRetry={onRetry}
        columns={userColumns}
        renderCard={(u) => (
          <div className="flex flex-col justify-between rounded-xl border border-border bg-card p-4 text-xs shadow-xs">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-mono font-bold text-primary">{u.kujangId}</p>
                  <h3 className="mt-0.5 text-sm font-bold text-foreground">{u.name}</h3>
                  <p className="text-muted-foreground">{u.nip} • {u.role}</p>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    u.status === 'Aktif'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  {u.status || 'Aktif'}
                </span>
              </div>
              <p className="mt-2 text-muted-foreground">{u.department}</p>
            </div>
            <div className="mt-3 flex justify-end gap-2 border-t border-border pt-2.5">
              <button
                type="button"
                onClick={() => onEditUser(u)}
                className="rounded-lg border border-border px-2.5 py-1 font-semibold"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={() => onToggleUser(u)}
                className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 font-semibold text-amber-800"
              >
                {u.status === 'Aktif' ? 'Cabut' : 'Aktifkan'}
              </button>
              <button
                type="button"
                onClick={() => onDeleteUser(u)}
                className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 font-semibold text-rose-700"
              >
                Hapus
              </button>
            </div>
          </div>
        )}
      />
    </div>
  );
}
