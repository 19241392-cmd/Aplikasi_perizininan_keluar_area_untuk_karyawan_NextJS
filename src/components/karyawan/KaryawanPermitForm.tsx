'use client';

import { useMemo, useState } from 'react';
import { Check, Plus, ShieldAlert, Trash2, Users } from 'lucide-react';
import { AttachmentPreview, ConfirmDialog, type AttachmentFileValue } from '@/components/ui';
import type { CreatePermitFormPayload, PortalUserProfile } from '@/hooks/useKaryawanPortal';
import type { EmployeeTicketMember } from '@/services/karyawanHelpers';
import { cn } from '@/lib/utils';

function getLocalDateTimeValue(offsetMinutes: number): string {
  const dt = new Date(Date.now() + offsetMinutes * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}

// [PANDUAN:FORM-IZIN-KARYAWAN] Formulir pengajuan izin keluar (reguler, dinas rombongan, darurat, lampiran dokumen).
export function KaryawanPermitForm({
  currentEmployee,
  approvers,
  colleagues,
  submitting,
  onSubmit,
}: {
  currentEmployee: PortalUserProfile;
  approvers: PortalUserProfile[];
  colleagues: PortalUserProfile[];
  submitting: boolean;
  onSubmit: (payload: CreatePermitFormPayload) => Promise<string | null>;
}) {
  const defaultApprover = useMemo(() => {
    const supName = String(currentEmployee.directSupervisor || '').toLowerCase();
    return (
      approvers.find((a) => supName && a.name.toLowerCase().includes(supName)) ||
      approvers[0] || {
        kujangId: 'KJG-881201',
        nip: 'PK-2015-1002',
        name: 'Ir. Hendra Gunawan, M.T.',
        role: 'Atasan 1 (Manager)',
        roleKey: 'approver',
        department: currentEmployee.department,
      }
    );
  }, [approvers, currentEmployee.department, currentEmployee.directSupervisor]);

  const [isEmergency, setIsEmergency] = useState(false);
  const [approverNip, setApproverNip] = useState(defaultApprover.nip);
  const [approverSearch, setApproverSearch] = useState('');
  const [category, setCategory] = useState('Dinas Kantor');
  const [type, setType] = useState('Kembali ke Area');
  const [destination, setDestination] = useState('');
  const [reason, setReason] = useState('');
  const [transportMode, setTransportMode] = useState('Kendaraan dinas');
  const [vehiclePlate, setVehiclePlate] = useState('');
  const [plannedExit, setPlannedExit] = useState(() => getLocalDateTimeValue(15));
  const [estimatedReturn, setEstimatedReturn] = useState(() => getLocalDateTimeValue(135));
  const [memberSearch, setMemberSearch] = useState('');
  const [members, setMembers] = useState<EmployeeTicketMember[]>([]);
  const [attachment, setAttachment] = useState<AttachmentFileValue | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const selectedApprover =
    approvers.find((a) => a.nip === approverNip) || defaultApprover;

  const filteredApprovers = useMemo(() => {
    const q = approverSearch.trim().toLowerCase();
    if (!q) return approvers;
    return approvers.filter((a) =>
      `${a.name} ${a.nip} ${a.department}`.toLowerCase().includes(q)
    );
  }, [approverSearch, approvers]);

  const filteredColleagues = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    const added = new Set(members.map((m) => m.nip));
    return colleagues
      .filter((c) => !added.has(c.nip))
      .filter((c) => !q || `${c.name} ${c.nip} ${c.department}`.toLowerCase().includes(q))
      .slice(0, 6);
  }, [colleagues, memberSearch, members]);

  const isPulangAwal = type === 'Pulang Mendahului' || type === 'Tidak Kembali (Pulang)';
  const isGroupDinas = category === 'Dinas Kantor' && members.length > 0;

  const handleConfirmSubmit = async () => {
    const createdId = await onSubmit({
      isEmergency,
      approverNip: selectedApprover.nip,
      approverName: selectedApprover.name,
      approverTitle: selectedApprover.title || selectedApprover.role,
      category,
      type,
      destination: destination.trim(),
      reason: reason.trim(),
      transportMode,
      vehiclePlate: vehiclePlate.trim(),
      plannedExit,
      estimatedReturn: isPulangAwal ? '' : estimatedReturn,
      isGroupDinas,
      members,
      documentName: attachment?.name || null,
      documentUrl: attachment?.dataUrl || null,
    });
    if (createdId) {
      setConfirmOpen(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
      <form
        className="space-y-5 rounded-2xl border border-border bg-card p-4 shadow-xs sm:p-6 lg:col-span-2"
        onSubmit={(e) => {
          e.preventDefault();
          setConfirmOpen(true);
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div>
            <h2 className="text-base font-bold text-foreground sm:text-lg">
              Formulir Pengajuan Izin Keluar Area
            </h2>
            <p className="text-xs text-muted-foreground">
              Lengkapi data pengajuan sebelum diteruskan ke atasan peninjau.
            </p>
          </div>

          <div className="inline-flex rounded-xl border border-border bg-secondary p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setIsEmergency(false)}
              className={cn(
                'rounded-lg px-3 py-1.5 transition-colors',
                !isEmergency ? 'bg-primary text-primary-foreground shadow-xs' : 'text-muted-foreground'
              )}
            >
              Izin Reguler
            </button>
            <button
              type="button"
              onClick={() => setIsEmergency(true)}
              className={cn(
                'inline-flex items-center gap-1 rounded-lg px-3 py-1.5 transition-colors',
                isEmergency ? 'bg-rose-600 text-white shadow-xs' : 'text-muted-foreground'
              )}
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              Izin Darurat
            </button>
          </div>
        </div>

        {isEmergency && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
            <strong>Mode Izin Darurat:</strong> Tiket diterbitkan dalam status terkunci dan dapat dibuka langsung menggunakan 6 digit PIN atasan atau scan persetujuan atasan.
          </div>
        )}

        {/* Pilihan Atasan Langsung */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-foreground sm:text-sm">
            Atasan Peninjau
          </label>
          <input
            type="search"
            value={approverSearch}
            onChange={(e) => setApproverSearch(e.target.value)}
            placeholder="Cari nama atau NIP atasan..."
            className="w-full rounded-lg border border-input bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground sm:text-sm"
          />
          <select
            value={selectedApprover.nip}
            onChange={(e) => setApproverNip(e.target.value)}
            aria-label="Pilih atasan peninjau"
            className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm font-medium text-foreground"
          >
            {filteredApprovers.map((app) => (
              <option key={app.nip} value={app.nip}>
                {app.name} — {app.role} ({app.nip})
              </option>
            ))}
          </select>
        </div>

        {/* Kategori & Rencana Kembali */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-foreground sm:text-sm">
              Kategori Keperluan
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground"
            >
              <option value="Dinas Kantor">Dinas Kantor</option>
              <option value="Urusan Pribadi">Urusan Pribadi</option>
              <option value="Kesehatan / Poliklinik">Kesehatan / Poliklinik</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-foreground sm:text-sm">
              Rencana Setelah Keluar
            </label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground"
            >
              <option value="Kembali ke Area">Kembali ke Area</option>
              <option value="Pulang Mendahului">Pulang Mendahului</option>
            </select>
          </div>
        </div>

        {/* Anggota Rombongan & Surat Tugas (jika Dinas Kantor) */}
        {category === 'Dinas Kantor' && (
          <div className="space-y-4 rounded-xl border border-border bg-secondary/30 p-4">
            <div className="space-y-2">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-foreground sm:text-sm">
                <Users className="h-4 w-4 text-primary" />
                Anggota Rombongan Dinas (Opsional)
              </label>
              <input
                type="search"
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                placeholder="Cari rekan satu tim berdasarkan nama/NIP..."
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-xs text-foreground"
              />
              {memberSearch.trim() && filteredColleagues.length > 0 && (
                <div className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
                  {filteredColleagues.map((col) => (
                    <button
                      key={col.nip}
                      type="button"
                      onClick={() => {
                        setMembers((prev) => [
                          ...prev,
                          { nip: col.nip, name: col.name, department: col.department, role: 'Anggota', status: 'aktif' },
                        ]);
                        setMemberSearch('');
                      }}
                      className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-secondary"
                    >
                      <span>
                        <strong>{col.name}</strong> ({col.nip})
                      </span>
                      <Plus className="h-3.5 w-3.5 text-primary" />
                    </button>
                  ))}
                </div>
              )}
              {members.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {members.map((m) => (
                    <span
                      key={m.nip}
                      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground"
                    >
                      {m.name}
                      <button
                        type="button"
                        onClick={() => setMembers((prev) => prev.filter((x) => x.nip !== m.nip))}
                        aria-label={`Hapus ${m.name}`}
                        className="text-rose-600 hover:text-rose-700"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <AttachmentPreview
              value={attachment}
              onChange={setAttachment}
              label="Surat Perintah / Tugas Dinas (Opsional)"
            />
          </div>
        )}

        {/* Lokasi & Keperluan */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-foreground sm:text-sm">
            Lokasi / Tujuan Keluar
          </label>
          <input
            type="text"
            required
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            placeholder="Contoh: Gudang Logistik Karawang / RSUD Karawang"
            className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-foreground sm:text-sm">
            Alasan Keperluan Izin
          </label>
          <textarea
            rows={3}
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Jelaskan keperluan keluar kawasan secara jelas..."
            className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground"
          />
        </div>

        {/* Transportasi */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-foreground sm:text-sm">
              Moda Transportasi
            </label>
            <select
              value={transportMode}
              onChange={(e) => setTransportMode(e.target.value)}
              className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground"
            >
              <option value="Kendaraan dinas">Kendaraan dinas</option>
              <option value="Kendaraan pribadi">Kendaraan pribadi</option>
              <option value="Antar / Jemput">Antar / Jemput</option>
              <option value="Jalan kaki">Jalan kaki</option>
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-foreground sm:text-sm">
              Nomor Polisi Kendaraan (Opsional)
            </label>
            <input
              type="text"
              value={vehiclePlate}
              onChange={(e) => setVehiclePlate(e.target.value)}
              placeholder="Contoh: T 1234 AB"
              className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground"
            />
          </div>
        </div>

        {/* Jadwal */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-foreground sm:text-sm">
              Rencana Waktu Keluar
            </label>
            <input
              type="datetime-local"
              required
              value={plannedExit}
              onChange={(e) => setPlannedExit(e.target.value)}
              className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground"
            />
          </div>

          {!isPulangAwal && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-foreground sm:text-sm">
                Perkiraan Waktu Kembali
              </label>
              <input
                type="datetime-local"
                required
                value={estimatedReturn}
                onChange={(e) => setEstimatedReturn(e.target.value)}
                className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm text-foreground"
              />
            </div>
          )}
        </div>

        <div className="flex justify-end border-t border-border pt-4">
          <button
            type="submit"
            disabled={submitting}
            className={cn(
              'inline-flex w-full items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-bold text-white shadow-xs transition-opacity sm:w-auto disabled:opacity-60',
              isEmergency ? 'bg-rose-600 hover:bg-rose-700' : 'bg-primary hover:opacity-95'
            )}
          >
            <Check className="h-4 w-4" />
            {isEmergency ? 'Ajukan Izin Darurat' : 'Kirim Pengajuan Izin'}
          </button>
        </div>
      </form>

      {/* Panel informasi SOP */}
      <aside className="space-y-4">
        <div className="rounded-2xl border border-border bg-card p-4 shadow-xs">
          <h3 className="text-sm font-bold text-foreground">Pemberitahuan Atasan Peninjau</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Pengajuan akan dikirim ke <strong>{selectedApprover.name}</strong> ({selectedApprover.role}) beserta notifikasi Telegram bila tertaut.
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 shadow-xs">
          <h3 className="text-sm font-bold text-foreground">Ketentuan SOP Keluar Area</h3>
          <ul className="mt-2 space-y-2 text-xs text-muted-foreground">
            <li>1. Setiap pegawai wajib memiliki QR Pass berstatus Disetujui sebelum melewati pos pengamanan.</li>
            <li>2. Ajukan perpanjangan waktu sebelum batas perkiraan kembali berakhir bila ada kendala lapangan.</li>
            <li>3. Mode Darurat diperuntukkan bagi kondisi mendesak dengan otorisasi PIN atau scan atasan.</li>
          </ul>
        </div>
      </aside>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmSubmit}
        loading={submitting}
        variant={isEmergency ? 'danger' : 'success'}
        title={isEmergency ? 'Konfirmasi Pengajuan Izin Darurat' : 'Konfirmasi Pengajuan Izin'}
        confirmText="Ya, Kirim Sekarang"
        description={
          <div className="space-y-1.5 text-xs">
            <p>
              <strong>Pemohon:</strong> {currentEmployee.name} ({currentEmployee.nip})
            </p>
            <p>
              <strong>Atasan:</strong> {selectedApprover.name}
            </p>
            <p>
              <strong>Tujuan:</strong> {destination}
            </p>
            <p>
              <strong>Jenis:</strong> {category} — {type}
            </p>
          </div>
        }
      />
    </div>
  );
}
