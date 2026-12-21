'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, KeyRound, Mail, XCircle } from 'lucide-react';
import { QrScannerBox, ResponsiveModal } from '@/components/ui';
import type { ApproverTicket } from '@/services/approverHelpers';
import type { PortalUserProfile } from '@/hooks/useKaryawanPortal';

// [PANDUAN:MODAL-ATASAN] Kumpulan modal keputusan izin, perpanjangan, pengaturan PIN otorisasi, dan scan QR darurat atasan.
export function ApproveDecisionModal({
  ticket,
  mode,
  loading,
  onClose,
  onApprove,
  onReject,
}: {
  ticket: ApproverTicket;
  mode: 'approve' | 'reject';
  loading: boolean;
  onClose: () => void;
  onApprove: (t: ApproverTicket, note: string) => Promise<boolean>;
  onReject: (t: ApproverTicket, reason: string) => Promise<boolean>;
}) {
  const [text, setText] = useState(mode === 'approve' ? 'Disetujui.' : '');

  return (
    <ResponsiveModal
      open={true}
      onClose={onClose}
      title={mode === 'approve' ? 'Setujui Pengajuan Izin' : 'Tolak Pengajuan Izin'}
      subtitle={`#${ticket.id} • ${ticket.applicantName} (${ticket.destination})`}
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
            disabled={loading || (mode === 'reject' && !text.trim())}
            onClick={async () => {
              const ok =
                mode === 'approve'
                  ? await onApprove(ticket, text.trim() || 'Disetujui.')
                  : await onReject(ticket, text.trim());
              if (ok) onClose();
            }}
            className={
              mode === 'approve'
                ? 'inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60'
                : 'inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60'
            }
          >
            {mode === 'approve' ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
            {loading ? 'Memproses...' : mode === 'approve' ? 'Setujui & Terbitkan QR' : 'Tolak Pengajuan'}
          </button>
        </>
      }
    >
      <div className="space-y-3 text-xs sm:text-sm">
        <div className="rounded-xl border border-border bg-secondary/40 p-3">
          <p className="font-semibold text-foreground">{ticket.category} — {ticket.type}</p>
          <p className="mt-1 text-muted-foreground">Keperluan: {ticket.reason}</p>
          <p className="mt-1 text-muted-foreground">
            Jadwal: {ticket.plannedExit} → {ticket.estimatedReturn || 'Tidak kembali'}
          </p>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-foreground">
            {mode === 'approve' ? 'Catatan Persetujuan (Opsional)' : 'Alasan Penolakan (Wajib)'}
          </label>
          <textarea
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={
              mode === 'approve'
                ? 'Catatan tambahan untuk pemohon...'
                : 'Tuliskan alasan penolakan secara jelas...'
            }
            className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground"
          />
        </div>
      </div>
    </ResponsiveModal>
  );
}

export function ExtensionDecisionModal({
  ticket,
  loading,
  onClose,
  onDecide,
}: {
  ticket: ApproverTicket;
  loading: boolean;
  onClose: () => void;
  onDecide: (t: ApproverTicket, decision: 'approve' | 'reject', note: string) => Promise<boolean>;
}) {
  const [note, setNote] = useState('');

  return (
    <ResponsiveModal
      open={true}
      onClose={onClose}
      title="Tinjau Perpanjangan Waktu"
      subtitle={`#${ticket.id} • ${ticket.applicantName}`}
      size="md"
      footer={
        <>
          <button
            type="button"
            disabled={loading}
            onClick={async () => {
              const ok = await onDecide(
                ticket,
                'reject',
                note.trim() || 'Perpanjangan ditolak, harap kembali segera.'
              );
              if (ok) onClose();
            }}
            className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-100"
          >
            Tolak
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={async () => {
              const ok = await onDecide(
                ticket,
                'approve',
                note.trim() || 'Perpanjangan disetujui.'
              );
              if (ok) onClose();
            }}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
          >
            Setujui Perpanjangan
          </button>
        </>
      }
    >
      <div className="space-y-3 text-xs sm:text-sm">
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
          <p>Estimasi semula: <strong>{ticket.estimatedReturn || '-'}</strong></p>
          <p className="mt-1">
            Permintaan baru: <strong>{ticket.pendingExtension?.newEstimatedReturn || '-'}</strong>
          </p>
          <p className="mt-1">Alasan: {ticket.pendingExtension?.reason || '-'}</p>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-foreground">
            Catatan Atasan (Opsional)
          </label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Catatan keputusan perpanjangan..."
            className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground"
          />
        </div>
      </div>
    </ResponsiveModal>
  );
}

export function ApproverPinModal({
  approver,
  open,
  onClose,
}: {
  approver: PortalUserProfile;
  open: boolean;
  onClose: () => void;
}) {
  const [hasPin, setHasPin] = useState(false);
  const [maskedEmail, setMaskedEmail] = useState('');
  const [mode, setMode] = useState<'update' | 'otp'>('update');
  const [oldPin, setOldPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [demoOtpHint, setDemoOtpHint] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'get_pin', nip: approver.nip, kujangId: approver.kujangId }),
    })
      .then((r) => r.json())
      .then((json) => {
        if (!active || !json?.success) return;
        setHasPin(Boolean(json.data?.hasPin));
        setMaskedEmail(json.data?.maskedEmail || '');
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [approver.kujangId, approver.nip, open]);

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    setBusy(true);
    try {
      const action = resetToken ? 'reset_pin_with_otp' : 'update_pin';
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          nip: approver.nip,
          kujangId: approver.kujangId,
          oldPin: oldPin.trim(),
          pin: newPin.trim(),
          resetToken,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.message || 'Gagal menyimpan PIN');
      setHasPin(true);
      setOldPin('');
      setNewPin('');
      setResetToken('');
      setDemoOtpHint('');
      setMode('update');
      setMsg('PIN Otorisasi Atasan berhasil disimpan.');
    } catch (e2: unknown) {
      setErr(e2 instanceof Error ? e2.message : 'Gagal menyimpan PIN');
    } finally {
      setBusy(false);
    }
  };

  const handleRequestOtp = async () => {
    setErr('');
    setMsg('');
    setBusy(true);
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'request_pin_reset_otp', nip: approver.nip, kujangId: approver.kujangId }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.message || 'Gagal meminta OTP');
      if (json.data?.demoOtp) setDemoOtpHint(String(json.data.demoOtp));
      setMsg(`Kode OTP 6 digit telah dikirim (${json.data?.maskedEmail || maskedEmail}).`);
    } catch (e2: unknown) {
      setErr(e2 instanceof Error ? e2.message : 'Gagal meminta OTP');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async () => {
    setErr('');
    setMsg('');
    setBusy(true);
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'verify_pin_reset_otp',
          nip: approver.nip,
          kujangId: approver.kujangId,
          otp: otpInput.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.message || 'OTP tidak valid');
      setResetToken(json.data?.resetToken || '');
      setMsg('OTP terverifikasi. Silakan masukkan 6 digit PIN baru.');
    } catch (e2: unknown) {
      setErr(e2 instanceof Error ? e2.message : 'Verifikasi OTP gagal');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ResponsiveModal
      open={open}
      onClose={onClose}
      title="Pengaturan PIN Otorisasi Darurat"
      subtitle={`${approver.name} (${approver.nip})`}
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
      <div className="space-y-4 text-xs sm:text-sm">
        <div className="flex items-center justify-between rounded-xl border border-border bg-secondary/40 px-3.5 py-2.5 text-xs">
          <span>Status PIN Saat Ini:</span>
          <span className={hasPin ? 'font-bold text-emerald-600' : 'font-bold text-amber-600'}>
            {hasPin ? 'Sudah Terpasang' : 'Belum Diatur'}
          </span>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setMode('update')}
            className={`flex-1 rounded-lg border py-2 text-xs font-semibold ${
              mode === 'update' ? 'border-primary bg-primary/10 text-primary' : 'border-border'
            }`}
          >
            <KeyRound className="mr-1 inline h-3.5 w-3.5" />
            Ubah / Buat PIN
          </button>
          <button
            type="button"
            onClick={() => setMode('otp')}
            className={`flex-1 rounded-lg border py-2 text-xs font-semibold ${
              mode === 'otp' ? 'border-primary bg-primary/10 text-primary' : 'border-border'
            }`}
          >
            <Mail className="mr-1 inline h-3.5 w-3.5" />
            Reset via OTP
          </button>
        </div>

        {mode === 'otp' && !resetToken && (
          <div className="space-y-3 rounded-xl border border-border bg-card p-3.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleRequestOtp()}
              className="w-full rounded-lg bg-secondary py-2 text-xs font-semibold hover:bg-secondary/80"
            >
              Kirim Kode OTP Reset PIN
            </button>
            {demoOtpHint && (
              <p className="rounded-lg bg-sky-50 px-3 py-2 text-xs text-sky-800 dark:bg-sky-950/40 dark:text-sky-200">
                Kode OTP Demo: <strong className="font-mono">{demoOtpHint}</strong>
              </p>
            )}
            <div className="flex gap-2">
              <input
                type="text"
                maxLength={6}
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ''))}
                placeholder="6 digit OTP"
                className="flex-1 rounded-lg border border-input bg-background px-3 py-2 text-sm"
              />
              <button
                type="button"
                disabled={busy || otpInput.length !== 6}
                onClick={() => void handleVerifyOtp()}
                className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-50"
              >
                Verifikasi
              </button>
            </div>
          </div>
        )}

        {(mode === 'update' || resetToken) && (
          <form onSubmit={handleSavePin} className="space-y-3">
            {hasPin && !resetToken && (
              <div>
                <label className="mb-1 block text-xs font-semibold">PIN Lama (6 Digit)</label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={oldPin}
                  onChange={(e) => setOldPin(e.target.value.replace(/\D/g, ''))}
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                />
              </div>
            )}
            <div>
              <label className="mb-1 block text-xs font-semibold">PIN Baru (6 Digit)</label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                required
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={busy || newPin.length !== 6}
              className="w-full rounded-lg bg-primary py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
            >
              {busy ? 'Menyimpan...' : 'Simpan PIN 6 Digit'}
            </button>
          </form>
        )}

        {msg && <p className="text-xs font-semibold text-emerald-600">{msg}</p>}
        {err && <p className="text-xs font-semibold text-rose-600">{err}</p>}
      </div>
    </ResponsiveModal>
  );
}

export function ApproverEmergencyScanModal({
  open,
  onClose,
  onScanDecoded,
}: {
  open: boolean;
  onClose: () => void;
  onScanDecoded: (text: string) => Promise<boolean>;
}) {
  return (
    <ResponsiveModal
      open={open}
      onClose={onClose}
      title="Scan QR Otorisasi Darurat Karyawan"
      subtitle="Pindai QR permintaan darurat dari perangkat karyawan untuk membuka izin langsung."
      size="md"
    >
      <QrScannerBox
        manualPlaceholder="Masukkan kode tiket darurat (mis. IZ-EMG-...)"
        onScan={async (text) => {
          const ok = await onScanDecoded(text);
          if (ok) onClose();
        }}
      />
    </ResponsiveModal>
  );
}
