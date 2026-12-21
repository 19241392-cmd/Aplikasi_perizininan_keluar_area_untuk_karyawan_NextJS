'use client';

import { useRef, useState } from 'react';
import { Download, Printer, UserPlus } from 'lucide-react';
import {
  AttachmentPreview,
  QrCodeCanvas,
  ResponsiveModal,
  type AttachmentFileValue,
} from '@/components/ui';
import { exportElementToPdf } from '@/lib/lazyVendor';
import { formatWibDisplay } from '@/services/wibTime';
import type { AdminTicket, FlattenedAuditEvent } from '@/services/adminHelpers';
import type { UpsertUserPayload } from '@/hooks/useAdminPortal';
import type { PortalUserProfile } from '@/hooks/useKaryawanPortal';

const ROLE_OPTIONS = [
  { roleKey: 'karyawan', label: 'Karyawan' },
  { roleKey: 'karyawan2', label: 'Karyawan 2' },
  { roleKey: 'approver', label: 'Atasan 1 (Manager)' },
  { roleKey: 'approver2', label: 'Atasan 2 (Supervisor / Plt)' },
  { roleKey: 'security', label: 'Petugas Pengamanan (Pos Jaga)' },
  { roleKey: 'admin', label: 'Administrator Pengamanan & K3' },
];

function generateDefaultKujangId(): string {
  return `KJG-${Math.floor(100000 + Math.random() * 900000)}`;
}

// [PANDUAN:MODAL-ADMIN] Modal tambah/edit pengguna KUJANG ID serta pratinjau & ekspor PDF resmi laporan/audit K3.
export function AdminUserModal({
  editUser,
  approvers,
  loading,
  onClose,
  onSave,
}: {
  editUser: PortalUserProfile | null;
  approvers: PortalUserProfile[];
  loading: boolean;
  onClose: () => void;
  onSave: (payload: UpsertUserPayload) => Promise<boolean>;
}) {
  const isEdit = Boolean(editUser);
  const [kujangId, setKujangId] = useState(
    () => editUser?.kujangId || generateDefaultKujangId()
  );
  const [nip, setNip] = useState(editUser?.nip || '');
  const [name, setName] = useState(editUser?.name || '');
  const [email, setEmail] = useState(editUser?.email || '');
  const [phone, setPhone] = useState(editUser?.phone || '');
  const [department, setDepartment] = useState(
    editUser?.department || 'Departemen Rekayasa & Pemeliharaan'
  );
  const [roleKey, setRoleKey] = useState(editUser?.roleKey || 'karyawan');
  const [roleTitle, setRoleTitle] = useState(editUser?.title || editUser?.role || 'Staf Operasional');
  const [directSupervisor, setDirectSupervisor] = useState(
    editUser?.directSupervisor || approvers[0]?.name || ''
  );
  const [status, setStatus] = useState<'Aktif' | 'Nonaktif' | 'Dicabut'>(
    (editUser?.status as 'Aktif' | 'Nonaktif' | 'Dicabut') || 'Aktif'
  );
  const [password, setPassword] = useState('');
  const [avatarFile, setAvatarFile] = useState<AttachmentFileValue | null>(
    editUser?.avatar && editUser.avatar.startsWith('data:image/')
      ? { name: 'Foto Profil Saat Ini', dataUrl: editUser.avatar }
      : null
  );

  const selectedRoleLabel =
    ROLE_OPTIONS.find((r) => r.roleKey === roleKey)?.label || 'Karyawan';

  return (
    <ResponsiveModal
      open={true}
      onClose={onClose}
      title={isEdit ? `Edit Akun ${editUser?.name}` : 'Tambah Pengguna KUJANG ID'}
      subtitle="Kelola identitas akses, peran, dan atasan peninjau pengguna."
      size="lg"
      footer={
        <>
          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            className="rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium"
          >
            Batal
          </button>
          <button
            type="submit"
            form="formAdminUserModal"
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60"
          >
            <UserPlus className="h-4 w-4" />
            {loading ? 'Menyimpan...' : isEdit ? 'Simpan Perubahan' : 'Buat Akun Pengguna'}
          </button>
        </>
      }
    >
      <form
        id="formAdminUserModal"
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          const ok = await onSave({
            originalId: editUser?.kujangId,
            kujangId: kujangId.trim(),
            nip: nip.trim(),
            name: name.trim(),
            email: email.trim(),
            phone: phone.trim(),
            department: department.trim(),
            roleKey,
            role: selectedRoleLabel,
            title: roleTitle.trim() || selectedRoleLabel,
            directSupervisor: roleKey.startsWith('karyawan') ? directSupervisor || null : null,
            status,
            avatar: avatarFile?.dataUrl || editUser?.avatar || '👷‍♂️',
            password: password.trim() || undefined,
          });
          if (ok) onClose();
        }}
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold">KUJANG ID</label>
            <input
              type="text"
              required
              value={kujangId}
              onChange={(e) => setKujangId(e.target.value)}
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">NIP</label>
            <input
              type="text"
              required
              value={nip}
              onChange={(e) => setNip(e.target.value)}
              placeholder="PK-2026-0001"
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Nama Lengkap</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Email Korporat</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@pupuk-kujang.co.id"
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Departemen / Unit</label>
            <input
              type="text"
              required
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">No. Telepon / WhatsApp</label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0812-xxxx-xxxx"
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Peran Sistem</label>
            <select
              value={roleKey}
              onChange={(e) => setRoleKey(e.target.value)}
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
            >
              {ROLE_OPTIONS.map((opt) => (
                <option key={opt.roleKey} value={opt.roleKey}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Jabatan Struktural</label>
            <input
              type="text"
              value={roleTitle}
              onChange={(e) => setRoleTitle(e.target.value)}
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
            />
          </div>
          {roleKey.startsWith('karyawan') && (
            <div>
              <label className="mb-1 block text-xs font-semibold">Atasan Langsung</label>
              <select
                value={directSupervisor}
                onChange={(e) => setDirectSupervisor(e.target.value)}
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="">-- Pilih Atasan --</option>
                {approvers.map((a) => (
                  <option key={a.nip} value={a.name}>
                    {a.name} ({a.role})
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs font-semibold">Status Hak Akses</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as 'Aktif' | 'Nonaktif' | 'Dicabut')}
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="Aktif">Aktif</option>
              <option value="Nonaktif">Nonaktif</option>
              <option value="Dicabut">Dicabut</option>
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold">
            {isEdit ? 'Reset Password (Kosongkan jika tidak diubah)' : 'Password Awal (Opsional)'}
          </label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={isEdit ? 'Biarkan kosong untuk tetap' : 'Default mengikuti konfigurasi server'}
            className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
          />
        </div>

        <AttachmentPreview
          value={avatarFile}
          onChange={setAvatarFile}
          accept="image/*"
          maxSizeBytes={200 * 1024}
          label="Foto Profil Pengguna (Opsional)"
          helperText="Format JPG/PNG maksimal 200 KB."
        />
      </form>
    </ResponsiveModal>
  );
}

export function AdminPdfPreviewModal({
  open,
  mode,
  tickets,
  auditEvents,
  signer,
  onClose,
}: {
  open: boolean;
  mode: 'report' | 'audit';
  tickets: AdminTicket[];
  auditEvents: FlattenedAuditEvent[];
  signer: PortalUserProfile;
  onClose: () => void;
}) {
  const paperRef = useRef<HTMLDivElement | null>(null);
  const [downloading, setDownloading] = useState(false);

  const isAudit = mode === 'audit';
  const rowCount = isAudit ? auditEvents.length : tickets.length;
  const docCode = `PKC-DOC-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`;

  const handleDownload = async () => {
    if (!paperRef.current) return;
    setDownloading(true);
    try {
      const filename = isAudit
        ? `Audit_Trail_SAKTI_${docCode}.pdf`
        : `Rekap_Izin_Keluar_K3_${docCode}.pdf`;
      await exportElementToPdf(paperRef.current, filename);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <ResponsiveModal
      open={open}
      onClose={onClose}
      title={isAudit ? 'Pratinjau Dokumen Audit Trail (A4)' : 'Pratinjau Laporan Resmi K3 (A4)'}
      subtitle={`Menampilkan ${rowCount} baris data • Penandatangan: ${signer.name}`}
      size="xl"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium"
          >
            Tutup
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-secondary px-4 py-2 text-sm font-semibold"
          >
            <Printer className="h-4 w-4" />
            Cetak Browser
          </button>
          <button
            type="button"
            disabled={downloading}
            onClick={() => void handleDownload()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60"
          >
            <Download className="h-4 w-4" />
            {downloading ? 'Menyiapkan PDF...' : 'Unduh PDF'}
          </button>
        </>
      }
    >
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-slate-100 p-3 dark:border-slate-700 dark:bg-slate-900">
        <div
          ref={paperRef}
          className="mx-auto min-w-[680px] max-w-[800px] bg-white p-6 text-slate-900 shadow-sm"
        >
          <div className="mx-auto mb-4 h-1.5 w-full rounded bg-emerald-600" />

          {/* Header 3 Logo BUMN */}
          <div className="flex items-center justify-between gap-4 border-b border-slate-300 pb-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/img/danantara.png" alt="Danantara" className="h-9 w-auto object-contain" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/img/pupuk-indonesia.png" alt="Pupuk Indonesia" className="h-10 w-auto object-contain" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/img/pupuk-kujang.png" alt="Pupuk Kujang" className="h-10 w-auto object-contain" />
          </div>

          <div className="my-4 text-center">
            <h3 className="text-sm font-extrabold uppercase tracking-wide text-slate-900">
              {isAudit
                ? 'LAPORAN INVESTIGASI & AUDIT TRAIL PERIZINAN KELUAR AREA'
                : 'REKAPITULASI DATA PERIZINAN KELUAR AREA KARYAWAN'}
            </h3>
            <p className="mt-0.5 text-[11px] text-slate-600">
              PT Pupuk Kujang Cikampek • Dicetak {formatWibDisplay(new Date())} • Kode: {docCode}
            </p>
          </div>

          <table className="w-full border-collapse text-[11px]">
            <thead>
              <tr className="bg-slate-100 text-slate-900">
                {isAudit ? (
                  <>
                    <th className="border border-slate-300 px-2 py-1.5 text-left">Waktu</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-left">Tiket</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-left">Pemohon</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-left">Peristiwa</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-left">Eksekutor</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-left">Keterangan</th>
                  </>
                ) : (
                  <>
                    <th className="border border-slate-300 px-2 py-1.5 text-left">No. Tiket</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-left">Karyawan</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-left">Departemen</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-left">Tujuan & Kategori</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-left">Gerbang</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-center">Status</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {isAudit
                ? auditEvents.slice(0, 60).map((ev) => (
                    <tr key={ev.uid}>
                      <td className="border border-slate-300 px-2 py-1">{ev.time}</td>
                      <td className="border border-slate-300 px-2 py-1 font-mono font-semibold">{ev.ticketId}</td>
                      <td className="border border-slate-300 px-2 py-1">
                        {ev.applicantName} ({ev.applicantNip})
                      </td>
                      <td className="border border-slate-300 px-2 py-1 font-semibold">{ev.event}</td>
                      <td className="border border-slate-300 px-2 py-1">{ev.by}</td>
                      <td className="border border-slate-300 px-2 py-1">{ev.desc}</td>
                    </tr>
                  ))
                : tickets.slice(0, 60).map((t) => (
                    <tr key={t.id}>
                      <td className="border border-slate-300 px-2 py-1 font-mono font-semibold">{t.id}</td>
                      <td className="border border-slate-300 px-2 py-1">
                        {t.applicantName} ({t.applicantNip})
                      </td>
                      <td className="border border-slate-300 px-2 py-1">{t.department}</td>
                      <td className="border border-slate-300 px-2 py-1">
                        {t.destination} ({t.category})
                      </td>
                      <td className="border border-slate-300 px-2 py-1">
                        Out: {t.scanOutTime || '-'}
                        <br />
                        In: {t.scanInTime || t.tapInTime || '-'}
                      </td>
                      <td className="border border-slate-300 px-2 py-1 text-center font-semibold">
                        {t.status}
                      </td>
                    </tr>
                  ))}
            </tbody>
          </table>

          {/* Signature Block */}
          <div className="mt-6 flex items-end justify-between border-t border-slate-200 pt-4">
            <div className="flex items-center gap-3">
              <QrCodeCanvas
                value={`https://izin-kujang.vercel.app/?verify=${docCode}&nip=${signer.nip}`}
                size={76}
              />
              <div className="text-[10px] text-slate-600">
                <p className="font-bold text-slate-800">Tanda Tangan Elektronik Terverifikasi</p>
                <p>Dokumen: {docCode}</p>
              </div>
            </div>
            <div className="text-right text-xs">
              <p className="text-slate-600">{signer.title || signer.role}</p>
              <p className="mt-6 font-bold underline">{signer.name}</p>
              <p className="text-[11px] text-slate-600">NIP: {signer.nip}</p>
            </div>
          </div>

          <div className="mt-4 h-1.5 w-full rounded bg-emerald-600" />
        </div>
      </div>
    </ResponsiveModal>
  );
}
