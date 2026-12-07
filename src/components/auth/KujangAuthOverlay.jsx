'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { KUJANG_ACCOUNTS, ROLE_QUICK_MAP, maskPhoneNumber } from '@/lib/authAccounts';
import { emitToast } from '@/components/ui/ToastContainer';

function createOtpCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

const METHOD_TITLES = {
  identik: 'Identik / PI Smart',
  ess: 'ESS (Employee Self Service)',
  dof: 'DOF (Digital Office)',
};

const QUICK_ROLES = [
  { key: 'karyawan', label: 'Karyawan' },
  { key: 'atasan1', label: 'Atasan 1' },
  { key: 'atasan2', label: 'Atasan 2' },
  { key: 'posjaga', label: 'Pos Jaga' },
  { key: 'admin', label: 'Admin K3' },
];

export default function KujangAuthOverlay({ visible, onLoginSuccess }) {
  const [step, setStep] = useState('methods'); // 'methods' | 'login' | 'otp'
  const [stepNum, setStepNum] = useState(1);
  const [selectedMethod, setSelectedMethod] = useState('identik');
  const [accountType, setAccountType] = useState('tko');

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockSecondsLeft, setLockSecondsLeft] = useState(0);

  const [pendingAccount, setPendingAccount] = useState(null);
  const [generatedOtp, setGeneratedOtp] = useState('884120');
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [otpError, setOtpError] = useState('');
  const [otpVerified, setOtpVerified] = useState(false);
  const [waPopupVisible, setWaPopupVisible] = useState(false);
  const [waTimeStr, setWaTimeStr] = useState('');

  const userInputRef = useRef(null);
  const otpInputRefs = useRef([]);
  const waTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (waTimerRef.current) clearTimeout(waTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (lockSecondsLeft <= 0) return;
    const timer = setInterval(() => {
      setLockSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [lockSecondsLeft]);

  if (!visible) return null;

  const selectMethod = (methodKey) => {
    if (accountType !== 'tko') {
      emitToast('Untuk simulasi Sistem Izin Keluar, silakan pilih tipe akun TKO.', 'info');
      setAccountType('tko');
    }
    setSelectedMethod(methodKey);
    setStepNum(1);
    setStep('login');
    setLoginError('');
    setShowPassword(false);
    setUsername('');
    setPassword('');
    setTimeout(() => userInputRef.current?.focus(), 150);
  };

  const quickFill = (roleKey) => {
    const targetRole = ROLE_QUICK_MAP[roleKey] || roleKey;
    const acc = KUJANG_ACCOUNTS.find(
      (a) => a.role === targetRole || a.role === roleKey || a.username === roleKey
    );
    if (!acc) return;
    setUsername(acc.username);
    setPassword(acc.password);
    setLoginError('');
  };

  const quickLogin = async (roleKey) => {
    const targetRole = ROLE_QUICK_MAP[roleKey] || roleKey;
    let targetUser = null;
    try {
      const res = await fetch(`/api/users?roleKey=${encodeURIComponent(targetRole)}&status=Aktif`, {
        cache: 'no-store',
      });
      if (res.ok) {
        const json = await res.json();
        if (json?.success && Array.isArray(json.data) && json.data.length > 0) {
          const u = json.data[0];
          targetUser = {
            ...u,
            role: u.roleKey,
            roleLabel: u.role,
          };
        }
      }
    } catch {
      // Fallback ke data akun lokal jika server belum aktif
    }

    if (!targetUser) {
      targetUser = KUJANG_ACCOUNTS.find(
        (a) => a.role === targetRole || a.role === roleKey || a.username === roleKey
      );
    }
    if (!targetUser) return;
    onLoginSuccess(targetUser);
  };

  const startOtpStep = (acc) => {
    setPendingAccount(acc);
    setStepNum(2);
    setStep('otp');
    setOtpError('');
    setOtpVerified(false);
    setOtpDigits(['', '', '', '', '', '']);

    const code = createOtpCode();
    setGeneratedOtp(code);

    const now = new Date();
    setWaTimeStr(
      `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
    );
    setWaPopupVisible(true);
    if (waTimerRef.current) clearTimeout(waTimerRef.current);
    waTimerRef.current = setTimeout(() => setWaPopupVisible(false), 25000);

    setTimeout(() => otpInputRefs.current[0]?.focus(), 200);
  };

  const registerLoginFailure = (msg) => {
    const nextAttempts = failedAttempts + 1;
    if (nextAttempts >= 3) {
      setFailedAttempts(0);
      setLockSecondsLeft(30);
      setLoginError('Terlalu banyak percobaan gagal (3x). Akses login ditangguhkan 30 detik.');
    } else {
      setFailedAttempts(nextAttempts);
      setLoginError(`${msg} (Percobaan ${nextAttempts}/3)`);
    }
  };

  const handleLoginSubmit = async (e) => {
    if (e?.preventDefault) e.preventDefault();
    if (lockSecondsLeft > 0 || isSubmitting) return;

    const uVal = username.trim();
    const pVal = password.trim();

    if (!uVal || !pVal) {
      setLoginError('Mohon masukkan Username / NIP / Email dan kata sandi Anda.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'login', identifier: uVal, password: pVal }),
      });
      const json = await res.json();
      if (res.ok && json?.success && json.data) {
        setFailedAttempts(0);
        setLoginError('');
        startOtpStep(json.data);
        return;
      }
      if (res.status === 401 || res.status === 403 || res.status === 404) {
        registerLoginFailure(json?.message || 'Username atau kata sandi tidak valid.');
        return;
      }
    } catch {
      // Fallback jika API belum terjangkau
    } finally {
      setIsSubmitting(false);
    }

    const q = uVal.toLowerCase();
    const acc = KUJANG_ACCOUNTS.find(
      (a) => a.username.toLowerCase() === q || a.email.toLowerCase() === q || a.nip.toLowerCase() === q
    );
    if (!acc || acc.password !== pVal) {
      registerLoginFailure('Username atau kata sandi tidak valid.');
      return;
    }
    setFailedAttempts(0);
    setLoginError('');
    startOtpStep(acc);
  };

  const verifyOtpCode = (codeStr) => {
    if (otpVerified) return;
    if (codeStr.length < 6) {
      setOtpError('Mohon masukkan 6 digit kode OTP secara lengkap.');
      return;
    }
    if (codeStr !== generatedOtp && codeStr !== '884120') {
      setOtpError('Kode OTP tidak sesuai. Periksa notifikasi WhatsApp atau klik Kirim Ulang.');
      setOtpDigits(['', '', '', '', '', '']);
      setTimeout(() => otpInputRefs.current[0]?.focus(), 60);
      return;
    }

    setOtpError('');
    setStepNum(3);
    setWaPopupVisible(false);
    setOtpVerified(true);

    setTimeout(() => {
      if (pendingAccount) {
        onLoginSuccess(pendingAccount);
      }
    }, 400);
  };

  const fillOtp = (code) => {
    const str = String(code || generatedOtp).slice(0, 6);
    const next = Array.from({ length: 6 }, (_, i) => str[i] || '');
    setOtpDigits(next);
    setTimeout(() => verifyOtpCode(next.join('')), 200);
  };

  const handleOtpChange = (index, rawVal) => {
    const val = rawVal.replace(/[^0-9]/g, '').slice(-1);
    const next = [...otpDigits];
    next[index] = val;
    setOtpDigits(next);
    setOtpError('');
    if (val && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
    const joined = next.join('');
    if (joined.length === 6) {
      verifyOtpCode(joined);
    }
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    } else if (e.key === 'Enter') {
      verifyOtpCode(otpDigits.join(''));
    }
  };

  const handleOtpPaste = (e) => {
    e.preventDefault();
    const pasted = (e.clipboardData || window.clipboardData)
      .getData('text')
      .trim()
      .replace(/[^0-9]/g, '');
    if (pasted) fillOtp(pasted);
  };

  const stepClass = (n) =>
    'kujang-step-item' + (stepNum === n ? ' active' : stepNum > n ? ' completed' : '');

  return (
    <>
      <div id="kujangAuthOverlay" className="kujang-auth-overlay" style={{ display: 'flex' }}>
        <div className="kujang-auth-card">
          {/* Stepper 3 Tahap */}
          <div className="kujang-stepper">
            <div className={stepClass(1)} id="kujangStepItem1">
              <span className="kujang-step-num">1</span>
              <span>Autentikasi Akun</span>
            </div>
            <div className={stepClass(2)} id="kujangStepItem2">
              <span className="kujang-step-num">2</span>
              <span>Verifikasi OTP</span>
            </div>
            <div className={stepClass(3)} id="kujangStepItem3">
              <span className="kujang-step-num">3</span>
              <span>Akses Sistem</span>
            </div>
          </div>

          {/* Brand Header dengan Logo Resmi */}
          <div className="kujang-brand-header">
            <div
              className="kujang-logo-box"
              style={{ background: 'transparent', boxShadow: 'none', padding: 0, width: '44px', height: '44px' }}
            >
              <Image
                src="/pupuk-kujang-cikampek-seeklogo.png?v=2"
                alt="PT Pupuk Kujang"
                width={44}
                height={44}
                unoptimized
                style={{ width: '100%', height: '100%', objectFit: 'contain' }}
              />
            </div>
            <div>
              <div className="kujang-brand-title">KUJANG ID · Portal SAKTI</div>
              <div className="kujang-brand-sub">Sistem Perizinan Keluar Area Kerja · PT Pupuk Kujang</div>
            </div>
          </div>

          {/* STEP 1A: PILIH METODE LOGIN */}
          {step === 'methods' && (
            <div id="kujangStepMethods">
              <div className="kujang-tabs-wrap">
                <button
                  type="button"
                  className={`kujang-tab-btn ${accountType === 'tko' ? 'active' : ''}`}
                  id="tabKujangTKO"
                  onClick={() => setAccountType('tko')}
                >
                  TKO (Organik)
                </button>
                <button
                  type="button"
                  className={`kujang-tab-btn ${accountType === 'tkno' ? 'active' : ''}`}
                  id="tabKujangTKNO"
                  onClick={() => {
                    setAccountType('tkno');
                    emitToast('Untuk demo Sistem Izin Keluar, gunakan akun TKO (Organik).', 'info');
                  }}
                >
                  TKNO
                </button>
                <button
                  type="button"
                  className={`kujang-tab-btn ${accountType === 'tamu' ? 'active' : ''}`}
                  id="tabKujangTamu"
                  onClick={() => {
                    setAccountType('tamu');
                    emitToast('Untuk demo Sistem Izin Keluar, gunakan akun TKO (Organik).', 'info');
                  }}
                >
                  Tamu / Eksternal
                </button>
              </div>
              <div className="kujang-tabs-caption">
                {accountType === 'tko'
                  ? 'Pilih penyedia identitas (SSO) akun PT Pupuk Kujang Anda'
                  : 'Portal mitra / tamu tidak aktif pada simulasi ini — silakan kembali ke TKO (Organik)'}
              </div>

              <div className="kujang-method-list">
                <div className="kujang-method-card identik" onClick={() => selectMethod('identik')}>
                  <div className="kujang-method-left">
                    <div className="kujang-method-icon">
                      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M12 11c0 3.517-1.009 6.799-2.753 9.571m-3.44-2.04l.054-.09A13.916 13.916 0 008 11a4 4 0 118 0c0 1.017-.07 2.019-.203 3m-2.118 6.844A21.88 21.88 0 0015.171 17m3.839 1.132c.645-2.266.99-4.659.99-7.132A8 8 0 004.07 9" />
                      </svg>
                    </div>
                    <div>
                      <div className="kujang-method-name">Identik / PI Smart</div>
                      <div className="kujang-method-desc">Single Sign-On Pupuk Indonesia Group</div>
                    </div>
                  </div>
                  <div className="kujang-method-arrow">→</div>
                </div>

                <div className="kujang-method-card ess" onClick={() => selectMethod('ess')}>
                  <div className="kujang-method-left">
                    <div className="kujang-method-icon">
                      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4" />
                      </svg>
                    </div>
                    <div>
                      <div className="kujang-method-name">ESS</div>
                      <div className="kujang-method-desc">Employee Self Service</div>
                    </div>
                  </div>
                  <div className="kujang-method-arrow">→</div>
                </div>

                <div className="kujang-method-card dof" onClick={() => selectMethod('dof')}>
                  <div className="kujang-method-left">
                    <div className="kujang-method-icon">
                      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
                        <line x1="8" y1="21" x2="16" y2="21" />
                        <line x1="12" y1="17" x2="12" y2="21" />
                      </svg>
                    </div>
                    <div>
                      <div className="kujang-method-name">DOF</div>
                      <div className="kujang-method-desc">Digital Office</div>
                    </div>
                  </div>
                  <div className="kujang-method-arrow">→</div>
                </div>
              </div>

              <div className="kujang-methods-note">
                Sesi login terhubung langsung ke Sistem Izin Keluar Area Kerja. Setelah autentikasi akun, sistem akan mengirimkan kode OTP ke WhatsApp terdaftar.
              </div>

              {/* Akses Cepat Demo Presentasi (1 Kotak Ringkas) */}
              <div className="kujang-quick-direct-box" style={{ marginTop: '1rem', padding: '0.85rem 1rem', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                  <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
                    </svg>
                    <span>Akses Cepat Demo (1-Klik Masuk)</span>
                  </div>
                  <span style={{ fontSize: '0.67rem', color: '#059669', fontWeight: 700, background: '#ecfdf5', border: '1px solid #a7f3d0', padding: '2px 7px', borderRadius: '9999px' }}>
                    Presentasi
                  </span>
                </div>
                <div style={{ fontSize: '0.72rem', color: '#64748b', lineHeight: 1.4, marginBottom: '0.55rem' }}>
                  Untuk demonstrasi cepat tanpa mengisi form &amp; OTP, pilih peran di bawah:
                </div>
                <div className="kujang-demo-chips">
                  {QUICK_ROLES.map((r) => (
                    <button
                      key={r.key}
                      type="button"
                      className="kujang-chip-btn"
                      onClick={() => quickLogin(r.key)}
                      title={`Masuk langsung sebagai ${r.label}`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="kujang-security-box">
                <div className="kujang-security-title" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  </svg>
                  <span>Keamanan Akses Kujang ID</span>
                </div>
                <ul className="kujang-security-list">
                  <li>Akses ditangguhkan otomatis 30 detik setelah 3x login gagal</li>
                  <li>Jangan bagikan kata sandi atau kode OTP WhatsApp kepada siapa pun</li>
                  <li>Hubungi IT Support ext. 1234 jika akun terkunci atau terkendala</li>
                </ul>
              </div>
            </div>
          )}

          {/* STEP 1B: FORM LOGIN USERNAME & PASSWORD */}
          {step === 'login' && (
            <div id="kujangStepLoginForm">
              <button
                type="button"
                className="kujang-back-btn"
                onClick={() => {
                  setStepNum(1);
                  setStep('methods');
                  setLoginError('');
                }}
              >
                <span>← Kembali ke Pilihan Metode</span>
              </button>

              <div style={{ marginBottom: '1.15rem' }}>
                <div style={{ display: 'inline-block', fontSize: '0.68rem', fontWeight: 700, color: '#059669', background: '#ecfdf5', border: '1px solid #a7f3d0', padding: '2px 8px', borderRadius: '9999px', marginBottom: '0.4rem' }}>
                  SSO · {METHOD_TITLES[selectedMethod] || 'Akun Kujang ID'}
                </div>
                <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0f172a' }} id="kujangSelectedMethodTitle">
                  Masuk ke Portal SAKTI
                </div>
                <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '2px' }}>
                  Gunakan kredensial {METHOD_TITLES[selectedMethod] || 'Kujang ID'} Anda untuk melanjutkan verifikasi OTP
                </div>
              </div>

              <form id="kujangLoginForm" onSubmit={handleLoginSubmit}>
                <div className="kujang-form-group">
                  <label className="kujang-form-label" htmlFor="kujangInputUser">Username / NIP / Email</label>
                  <input
                    ref={userInputRef}
                    type="text"
                    id="kujangInputUser"
                    className="kujang-input"
                    placeholder="contoh: karyawan atau PK-2024-8841"
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    disabled={lockSecondsLeft > 0}
                    required
                  />
                </div>

                <div className="kujang-form-group">
                  <label className="kujang-form-label" htmlFor="kujangInputPass">Kata Sandi</label>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      id="kujangInputPass"
                      className="kujang-input"
                      style={{ paddingRight: '2.65rem' }}
                      placeholder="Masukkan kata sandi"
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      disabled={lockSecondsLeft > 0}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      title={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                      aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                      style={{ position: 'absolute', right: '0.65rem', background: 'transparent', border: 'none', color: '#64748b', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', padding: '0.25rem' }}
                    >
                      {showPassword ? (
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                          <line x1="1" y1="1" x2="23" y2="23" />
                        </svg>
                      ) : (
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      )}
                    </button>
                  </div>
                </div>

                {loginError && (
                  <div
                    id="kujangLoginError"
                    style={{ background: '#fef2f2', border: '1px solid #fecdd3', borderRadius: '8px', padding: '0.6rem 0.85rem', color: '#b91c1c', fontSize: '0.775rem', fontWeight: 600, marginBottom: '1rem' }}
                  >
                    {lockSecondsLeft > 0
                      ? `Login ditangguhkan sementara. Coba lagi dalam ${lockSecondsLeft} detik.`
                      : loginError}
                  </div>
                )}

                <button
                  type="submit"
                  className="kujang-btn-primary"
                  id="btnKujangSubmitLogin"
                  disabled={lockSecondsLeft > 0 || isSubmitting}
                  style={lockSecondsLeft > 0 ? { opacity: 0.6, cursor: 'not-allowed' } : undefined}
                >
                  <span>
                    {lockSecondsLeft > 0
                      ? `Terkunci (${lockSecondsLeft}d)`
                      : isSubmitting
                        ? 'Memeriksa Kredensial...'
                        : 'Lanjutkan ke Verifikasi OTP'}
                  </span>
                  {lockSecondsLeft === 0 && !isSubmitting && <span>→</span>}
                </button>
              </form>

              <div style={{ marginTop: '1.15rem', paddingTop: '0.9rem', borderTop: '1px solid #f1f5f9' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
                  <div style={{ fontSize: '0.73rem', color: '#64748b', fontWeight: 700 }}>Isi Otomatis Akun Demo:</div>
                  <span style={{ fontSize: '0.675rem', color: '#64748b' }}>Sandi: <strong>123</strong></span>
                </div>
                <div className="kujang-demo-chips">
                  {QUICK_ROLES.map((r) => (
                    <button key={r.key} type="button" className="kujang-chip-btn" onClick={() => quickFill(r.key)}>
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: VERIFIKASI OTP WHATSAPP */}
          {step === 'otp' && (
            <div id="kujangStepOtp">
              <button
                type="button"
                className="kujang-back-btn"
                onClick={() => {
                  setStepNum(1);
                  setStep('login');
                  setWaPopupVisible(false);
                }}
              >
                <span>← Ganti Akun</span>
              </button>

              <div style={{ textAlign: 'center', marginBottom: '1.25rem' }}>
                <div style={{ width: '52px', height: '52px', background: '#ecfdf5', border: '1.5px solid #a7f3d0', color: '#059669', borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: '0.75rem' }}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                  </svg>
                </div>
                <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0f172a' }}>Verifikasi OTP WhatsApp</div>
                <p style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '0.35rem', lineHeight: 1.45, maxWidth: '380px', marginLeft: 'auto', marginRight: 'auto' }}>
                  Kode 6 digit telah dikirimkan ke nomor WhatsApp terdaftar milik{' '}
                  <strong style={{ color: '#0f172a' }}>{pendingAccount?.name}</strong>:<br />
                  <strong id="kujangOtpTargetPhone" style={{ color: '#059669', fontFamily: 'monospace', fontSize: '0.9rem' }}>
                    {maskPhoneNumber(pendingAccount?.phone)}
                  </strong>
                </p>
              </div>

              <div className="kujang-otp-grid">
                {otpDigits.map((digit, idx) => (
                  <input
                    key={idx}
                    ref={(el) => {
                      otpInputRefs.current[idx] = el;
                    }}
                    type="text"
                    maxLength={1}
                    className="kujang-otp-digit"
                    inputMode="numeric"
                    autoComplete={idx === 0 ? 'one-time-code' : undefined}
                    value={digit}
                    onChange={(e) => handleOtpChange(idx, e.target.value)}
                    onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                    onPaste={handleOtpPaste}
                  />
                ))}
              </div>

              <div style={{ textAlign: 'center', fontSize: '0.725rem', color: '#64748b', marginBottom: '0.85rem' }}>
                Otomatis memverifikasi setelah 6 digit kode dimasukkan
              </div>

              {otpError && (
                <div
                  id="kujangOtpError"
                  style={{ background: '#fef2f2', border: '1px solid #fecdd3', borderRadius: '8px', padding: '0.6rem 0.85rem', color: '#b91c1c', fontSize: '0.775rem', fontWeight: 600, textAlign: 'center', marginBottom: '1rem' }}
                >
                  {otpError}
                </div>
              )}

              <button
                type="button"
                className="kujang-btn-primary"
                id="btnKujangVerifyOtp"
                style={otpVerified ? { background: '#059669' } : undefined}
                onClick={() => verifyOtpCode(otpDigits.join(''))}
              >
                <span>{otpVerified ? 'Berhasil! Membuka Sistem Izin Keluar...' : 'Verifikasi & Masuk'}</span>
              </button>

              <div style={{ textAlign: 'center', marginTop: '0.85rem', fontSize: '0.775rem', color: '#64748b' }}>
                Tidak menerima kode?{' '}
                <a
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    if (pendingAccount) startOtpStep(pendingAccount);
                  }}
                  style={{ color: '#059669', fontWeight: 700, textDecoration: 'none' }}
                >
                  Kirim ulang OTP
                </a>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Floating WhatsApp OTP Simulation Popup */}
      {waPopupVisible && pendingAccount && (
        <div id="kujangWaPopup" className="kujang-wa-popup" style={{ display: 'block' }}>
          <div className="kujang-wa-header">
            <div className="kujang-wa-badge">
              <span>WhatsApp · KUJANG OTP</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span className="kujang-wa-time">{waTimeStr}</span>
              <button
                type="button"
                onClick={() => setWaPopupVisible(false)}
                style={{ background: 'none', border: 'none', fontSize: '1.15rem', color: '#94a3b8', cursor: 'pointer', lineHeight: 1, padding: '0 2px' }}
                title="Tutup"
              >
                ×
              </button>
            </div>
          </div>
          <div className="kujang-wa-body">
            Halo <strong>{pendingAccount.name.split(',')[0]}</strong>, kode verifikasi login KUJANG ID Anda:
            <div className="kujang-wa-otp-code">{generatedOtp}</div>
            <div style={{ fontSize: '0.725rem', color: '#64748b' }}>
              Berlaku 5 menit. Jangan bagikan kode ini kepada siapa pun.
            </div>
          </div>
          <button
            type="button"
            className="kujang-wa-action-btn"
            onClick={() => fillOtp(generatedOtp)}
          >
            ✓ Gunakan Kode Ini Otomatis
          </button>
        </div>
      )}
    </>
  );
}
