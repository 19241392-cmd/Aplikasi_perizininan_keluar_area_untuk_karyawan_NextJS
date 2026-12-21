'use client';

import { useEffect, useState } from 'react';
import {
  Clock,
  FileText,
  KeyRound,
  QrCode,
  ShieldAlert,
  Users,
} from 'lucide-react';
import {
  AttachmentPreview,
  QrCodeCanvas,
  ResponsiveModal,
  StatusBadge,
  type AttachmentFileValue,
} from '@/components/ui';
import {
  buildDigitalPassQrPayload,
  buildEmergencyRequestQrPayload,
  type EmployeeTicket,
} from '@/services/karyawanHelpers';
import { cn } from '@/lib/utils';

// [PANDUAN:MODAL-KARYAWAN] Kumpulan modal karyawan: Digital Pass QR, detail tiket, perpanjangan, PIN darurat, dan bukti kedatangan.
export function DigitalPassModal({
  ticket,
  open,
  onClose,
}: {
  ticket: EmployeeTicket | null;
  open: boolean;
  onClose: () => void;
}) {
  useEffect(() => {
    if (open && ticket && ticket.status !== 'Disetujui') {
      onClose();
    }
  }, [open, ticket, onClose]);

  if (!ticket) return null;
  const payload = buildDigitalPassQrPayload(ticket);

  return (
    <ResponsiveModal
      open={open}
      onClose={onClose}
      title="Tiket Izin Digital (QR Pass)"
      subtitle={`Nomor Tiket #${ticket.id}`}
      size="md"
      footer={
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-95"
        >
          Tutup
        </button>
      }
    >
      <div className="flex flex-col items-center space-y-4 text-center">
        <StatusBadge status={ticket.status} />

        <QrCodeCanvas value={payload} size={196} caption={`#${ticket.id}`} />

        <div className="w-full rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-left text-xs text-sky-900 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-200">
          Tunjukkan QR Code ini kepada petugas Pos Jaga saat keluar area pabrik. Layar akan otomatis tertutup setelah pemindaian Scan Out berhasil.
        </div>

        <div className="grid w-full grid-cols-1 gap-2 rounded-xl border border-border bg-secondary/40 p-3.5 text-left text-xs sm:grid-cols-2">
          <div>
            <span className="text-muted-foreground">Pemohon</span>
            <p className="font-semibold text-foreground">{ticket.applicantName}</p>
          </div>
          <div>
            <span className="text-muted-foreground">NIP / Departemen</span>
            <p className="font-semibold text-foreground">
              {ticket.applicantNip} • {ticket.department}
            </p>
          </div>
          <div>
            <span className="text-muted-foreground">Tujuan Keluar</span>
            <p className="font-semibold text-foreground">{ticket.destination}</p>
          </div>
          <div>
            <span className="text-muted-foreground">Jadwal Keluar → Kembali</span>
            <p className="font-semibold text-foreground">
              {ticket.plannedExit} → {ticket.estimatedReturn || 'Tidak kembali'}
            </p>
          </div>
          <div>
            <span className="text-muted-foreground">Atasan Penyetuju</span>
            <p className="font-semibold text-foreground">{ticket.approverName || '-'}</p>
          </div>
          <div>
            <span className="text-muted-foreground">Kategori / Jenis</span>
            <p className="font-semibold text-foreground">
              {ticket.category} • {ticket.type}
            </p>
          </div>
        </div>
      </div>
    </ResponsiveModal>
  );
}

export function TicketDetailModal({
  ticket,
  open,
  onClose,
}: {
  ticket: EmployeeTicket | null;
  open: boolean;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<'info' | 'timeline'>('info');

  if (!ticket) return null;

  return (
    <ResponsiveModal
      open={open}
      onClose={onClose}
      title={`Detail Izin #${ticket.id}`}
      subtitle={`${ticket.applicantName} • ${ticket.department}`}
      size="lg"
      footer={
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium text-foreground hover:bg-secondary"
        >
          Tutup
        </button>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-lg border border-border bg-secondary p-1">
            <button
              type="button"
              onClick={() => setTab('info')}
              className={cn(
                'rounded-md px-3 py-1.5 text-xs font-semibold transition-colors',
                tab === 'info' ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground'
              )}
            >
              Informasi Tiket
            </button>
            <button
              type="button"
              onClick={() => setTab('timeline')}
              className={cn(
                'rounded-md px-3 py-1.5 text-xs font-semibold transition-colors',
                tab === 'timeline' ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground'
              )}
            >
              Riwayat Aktivitas ({ticket.timeline?.length || 0})
            </button>
          </div>
          <StatusBadge status={ticket.status} />
        </div>

        {tab === 'info' ? (
          <div className="space-y-3 text-xs sm:text-sm">
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-secondary/30 p-3.5 sm:grid-cols-2">
              <div>
                <p className="text-xs text-muted-foreground">Kategori & Jenis</p>
                <p className="font-semibold text-foreground">{ticket.category} — {ticket.type}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Transportasi</p>
                <p className="font-semibold text-foreground">
                  {ticket.transportMode || '-'}{ticket.vehiclePlate ? ` (${ticket.vehiclePlate})` : ''}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Lokasi / Tujuan</p>
                <p className="font-semibold text-foreground">{ticket.destination}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Atasan Peninjau</p>
                <p className="font-semibold text-foreground">{ticket.approverName || '-'}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Rencana Keluar</p>
                <p className="font-semibold text-foreground">{ticket.plannedExit}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Estimasi Kembali</p>
                <p className="font-semibold text-foreground">{ticket.estimatedReturn || 'Tidak kembali'}</p>
              </div>
            </div>

            <div className="rounded-xl border border-border bg-card p-3.5">
              <p className="text-xs font-semibold text-muted-foreground">Alasan Keperluan</p>
              <p className="mt-1 text-sm text-foreground">{ticket.reason}</p>
            </div>

            {(ticket.approverNote || ticket.rejectionReason || ticket.cancellationReason) && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 dark:border-amber-900/60 dark:bg-amber-950/30">
                <p className="text-xs font-semibold text-amber-900 dark:text-amber-200">Catatan Peninjau / Status</p>
                <p className="mt-1 text-xs text-amber-800 dark:text-amber-300">
                  {ticket.rejectionReason || ticket.cancellationReason || ticket.approverNote}
                </p>
              </div>
            )}

            {ticket.isGroupDinas && Array.isArray(ticket.members) && ticket.members.length > 0 && (
              <div className="rounded-xl border border-border bg-card p-3.5">
                <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <Users className="h-4 w-4 text-primary" />
                  Anggota Rombongan Dinas ({ticket.members.length})
                </p>
                <div className="space-y-1.5">
                  {ticket.members.map((m) => (
                    <div
                      key={m.nip}
                      className="flex items-center justify-between rounded-lg bg-secondary/50 px-3 py-1.5 text-xs"
                    >
                      <span className="font-medium text-foreground">
                        {m.name} ({m.nip})
                      </span>
                      <span
                        className={cn(
                          'rounded px-1.5 py-0.5 text-[10px] font-semibold',
                          m.status === 'batal'
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-emerald-100 text-emerald-700'
                        )}
                      >
                        {m.status === 'batal' ? 'Batal' : 'Aktif'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {(ticket.scanOutTime || ticket.scanInTime || ticket.tapInTime) && (
              <div className="grid grid-cols-1 gap-2 rounded-xl border border-border bg-secondary/30 p-3.5 text-xs sm:grid-cols-2">
                <div>
                  <span className="text-muted-foreground">Realisasi Scan Out</span>
                  <p className="font-semibold text-foreground">{ticket.scanOutTime || '-'}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Realisasi Masuk / Tap In</span>
                  <p className="font-semibold text-foreground">{ticket.scanInTime || ticket.tapInTime || '-'}</p>
                </div>
              </div>
            )}

            {ticket.documentName && (
              <div className="flex items-center gap-2 rounded-xl border border-border bg-card p-3 text-xs">
                <FileText className="h-4 w-4 text-primary" />
                <span className="font-medium text-foreground">Lampiran: {ticket.documentName}</span>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {(ticket.timeline || []).length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">Belum ada catatan aktivitas.</p>
            ) : (
              (ticket.timeline || []).map((item, idx) => (
                <div key={idx} className="relative flex gap-3 pl-2">
                  <div className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-primary" />
                  <div className="flex-1 rounded-xl border border-border bg-secondary/30 p-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <span className="font-semibold text-foreground">{item.event || item.title}</span>
                      <span className="text-[11px] text-muted-foreground">{item.time}</span>
                    </div>
                    <p className="mt-1 text-muted-foreground">{item.desc || item.description}</p>
                    {(item.by || item.actor) && (
                      <p className="mt-1 text-[11px] font-medium text-primary">Oleh: {item.by || item.actor}</p>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </ResponsiveModal>
  );
}

function getDefaultExtendDateTime(): string {
  const twoHoursLater = new Date(Date.now() + 2 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${twoHoursLater.getFullYear()}-${pad(twoHoursLater.getMonth() + 1)}-${pad(twoHoursLater.getDate())}T${pad(twoHoursLater.getHours())}:${pad(twoHoursLater.getMinutes())}`;
}

export function ExtendDurationModal({
  ticket,
  open,
  loading,
  onClose,
  onSubmit,
}: {
  ticket: EmployeeTicket | null;
  open: boolean;
  loading: boolean;
  onClose: () => void;
  onSubmit: (ticketId: string, newEstimatedReturn: string, reason: string) => Promise<boolean>;
}) {
  const [newReturn, setNewReturn] = useState(() => getDefaultExtendDateTime());
  const [reason, setReason] = useState('');

  if (!ticket) return null;

  return (
    <ResponsiveModal
      open={open}
      onClose={onClose}
      title="Ajukan Perpanjangan Waktu"
      subtitle={`Tiket #${ticket.id} • ${ticket.destination}`}
      size="md"
      footer={
        <>
          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            className="rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium hover:bg-secondary"
          >
            Batal
          </button>
          <button
            type="submit"
            form="formExtendDurationReact"
            disabled={loading || !newReturn || !reason.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60"
          >
            <Clock className="h-4 w-4" />
            {loading ? 'Mengirim...' : 'Kirim Permohonan'}
          </button>
        </>
      }
    >
      <form
        id="formExtendDurationReact"
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          const ok = await onSubmit(ticket.id, newReturn, reason.trim());
          if (ok) onClose();
        }}
      >
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
          Estimasi kembali sebelumnya: <strong>{ticket.estimatedReturn || '-'}</strong>. Permohonan akan dikirim langsung ke atasan Anda.
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-foreground">
            Perkiraan Waktu Kembali Baru
          </label>
          <input
            type="datetime-local"
            required
            value={newReturn}
            onChange={(e) => setNewReturn(e.target.value)}
            className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-foreground">
            Alasan Perpanjangan Waktu
          </label>
          <textarea
            rows={3}
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Jelaskan kendala atau kebutuhan tambahan waktu..."
            className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>
      </form>
    </ResponsiveModal>
  );
}

export function EmergencyUnlockModal({
  ticket,
  open,
  loading,
  onClose,
  onVerifyPin,
}: {
  ticket: EmployeeTicket | null;
  open: boolean;
  loading: boolean;
  onClose: () => void;
  onVerifyPin: (ticket: EmployeeTicket, pin: string) => Promise<{ ok: boolean; message?: string }>;
}) {
  const [method, setMethod] = useState<'pin' | 'qr' | 'app'>('pin');
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState('');

  if (!ticket) return null;

  return (
    <ResponsiveModal
      open={open}
      onClose={onClose}
      title="Otorisasi Darurat QR Code"
      subtitle={`Tiket #${ticket.id} • ${ticket.approverName || 'Atasan Peninjau'}`}
      size="md"
      footer={
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium hover:bg-secondary"
        >
          Tutup
        </button>
      }
    >
      <div className="space-y-4">
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            QR Code darurat masih terkunci. Pilih salah satu metode otorisasi bersama atasan Anda untuk membuka akses keluar gerbang.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-border bg-secondary p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setMethod('pin')}
            className={cn(
              'flex items-center justify-center gap-1 rounded-lg py-2 transition-colors',
              method === 'pin' ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground'
            )}
          >
            <KeyRound className="h-3.5 w-3.5" />
            PIN Atasan
          </button>
          <button
            type="button"
            onClick={() => setMethod('qr')}
            className={cn(
              'flex items-center justify-center gap-1 rounded-lg py-2 transition-colors',
              method === 'qr' ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground'
            )}
          >
            <QrCode className="h-3.5 w-3.5" />
            Scan Atasan
          </button>
          <button
            type="button"
            onClick={() => setMethod('app')}
            className={cn(
              'flex items-center justify-center gap-1 rounded-lg py-2 transition-colors',
              method === 'app' ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground'
            )}
          >
            <Clock className="h-3.5 w-3.5" />
            Via Aplikasi
          </button>
        </div>

        {method === 'pin' && (
          <form
            className="space-y-3"
            onSubmit={async (e) => {
              e.preventDefault();
              setPinError('');
              const res = await onVerifyPin(ticket, pin.trim());
              if (res.ok) {
                onClose();
              } else {
                setPinError(res.message || 'PIN tidak sesuai');
              }
            }}
          >
            <label className="block text-xs font-semibold text-foreground">
              Masukkan 6 Digit PIN Otorisasi Atasan ({ticket.approverName || 'Atasan'})
            </label>
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
              placeholder="••••••"
              className="w-full rounded-xl border border-input bg-background px-4 py-3 text-center font-mono text-lg tracking-[0.5em] text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
            {pinError && <p className="text-xs font-medium text-rose-600">{pinError}</p>}
            <button
              type="submit"
              disabled={loading || pin.length !== 6}
              className="w-full rounded-xl bg-primary py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-95 disabled:opacity-50"
            >
              {loading ? 'Memverifikasi...' : 'Verifikasi PIN & Aktifkan QR'}
            </button>
          </form>
        )}

        {method === 'qr' && (
          <div className="flex flex-col items-center space-y-3 text-center">
            <QrCodeCanvas
              value={buildEmergencyRequestQrPayload(ticket)}
              size={180}
              caption={`Otorisasi Darurat #${ticket.id}`}
            />
            <p className="text-xs text-muted-foreground">
              Minta Atasan memindai QR permintaan ini melalui perangkat Atasan untuk membuka kunci izin secara langsung.
            </p>
          </div>
        )}

        {method === 'app' && (
          <div className="rounded-xl border border-border bg-secondary/40 p-4 text-center text-xs text-muted-foreground">
            Permintaan otorisasi darurat sudah tampil pada antrean aplikasi Atasan. Status akan otomatis diperbarui setelah Atasan menyetujui.
          </div>
        )}
      </div>
    </ResponsiveModal>
  );
}

export function ArrivalProofModal({
  ticket,
  open,
  loading,
  onClose,
  onSubmit,
}: {
  ticket: EmployeeTicket | null;
  open: boolean;
  loading: boolean;
  onClose: () => void;
  onSubmit: (ticket: EmployeeTicket, photoDataUrl: string, note: string) => Promise<boolean>;
}) {
  const [file, setFile] = useState<AttachmentFileValue | null>(null);
  const [note, setNote] = useState('');

  if (!ticket) return null;

  return (
    <ResponsiveModal
      open={open}
      onClose={onClose}
      title="Unggah Bukti Kedatangan Fisik"
      subtitle={`Tiket #${ticket.id}`}
      size="md"
      footer={
        <>
          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            className="rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium hover:bg-secondary"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={loading || !file}
            onClick={async () => {
              if (!file) return;
              const ok = await onSubmit(ticket, file.dataUrl, note.trim());
              if (ok) onClose();
            }}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            {loading ? 'Mengirim...' : 'Kirim Bukti Foto'}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <AttachmentPreview
          value={file}
          onChange={setFile}
          accept="image/*"
          label="Foto Kehadiran di Area Kerja"
          helperText="Ambil atau pilih foto JPG/PNG maksimal 5 MB."
        />
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-foreground">
            Catatan Tambahan (Opsional)
          </label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Contoh: Sudah tiba kembali di ruang kerja"
            className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground"
          />
        </div>
      </div>
    </ResponsiveModal>
  );
}

export function CancelTicketModal({
  ticket,
  open,
  loading,
  onClose,
  onSubmit,
}: {
  ticket: EmployeeTicket | null;
  open: boolean;
  loading: boolean;
  onClose: () => void;
  onSubmit: (ticketId: string, reason: string) => Promise<boolean>;
}) {
  const [reason, setReason] = useState('');

  if (!ticket) return null;

  return (
    <ResponsiveModal
      open={open}
      onClose={onClose}
      title="Batalkan Pengajuan Izin"
      subtitle={`Tiket #${ticket.id} • ${ticket.destination}`}
      size="sm"
      footer={
        <>
          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            className="rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium hover:bg-secondary"
          >
            Tutup
          </button>
          <button
            type="button"
            disabled={loading || !reason.trim()}
            onClick={async () => {
              const ok = await onSubmit(ticket.id, reason.trim());
              if (ok) onClose();
            }}
            className="rounded-lg bg-destructive px-4 py-2 text-sm font-semibold text-destructive-foreground disabled:opacity-50"
          >
            {loading ? 'Membatalkan...' : 'Konfirmasi Pembatalan'}
          </button>
        </>
      }
    >
      <div className="space-y-3">
        <p className="text-xs text-muted-foreground">
          Masukkan alasan pembatalan izin agar tercatat pada riwayat pengajuan.
        </p>
        <textarea
          rows={3}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Contoh: Jadwal dinas ditunda / keperluan selesai"
          className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground"
        />
      </div>
    </ResponsiveModal>
  );
}
