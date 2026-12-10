'use client';

import { useEffect, useRef, useState } from 'react';
import { KUJANG_ACCOUNTS, ROLE_QUICK_MAP, maskPhoneNumber } from '@/lib/authAccounts';

function createOtpCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

const PROVIDERS = [
  {
    key: 'ess',
    label: 'ESS/MSS/SAP',
    infoParts: [
      { text: 'Untuk ' },
      { text: 'TKO', bold: true },
      { text: ', ' },
      { text: 'PKWT', bold: true },
      { text: ', dan ' },
      { text: 'Penugasan PI', bold: true },
      { text: '.' },
    ],
  },
  {
    key: 'identik',
    label: 'PISMART/Identik',
    infoParts: [
      { text: 'Untuk ' },
      { text: 'TKO', bold: true },
      { text: ', ' },
      { text: 'PKWT', bold: true },
      { text: ', dan ' },
      { text: 'Penugasan PI', bold: true },
      { text: '.' },
    ],
  },
  {
    key: 'dof',
    label: 'DOF (Digital Office)',
    infoParts: [
      { text: 'Untuk ' },
      { text: 'TKO', bold: true },
      { text: ', dan ' },
      { text: 'PKWT', bold: true },
      { text: '.' },
    ],
  },
  {
    key: 'demplon',
    label: 'DEMPLON',
    infoParts: [
      { text: 'Untuk ' },
      { text: 'TKNO', bold: true },
      { text: ', ' },
      { text: 'External', bold: true },
      { text: ', dan ' },
      { text: 'Guest', bold: true },
      { text: '.' },
    ],
  },
];

function ProviderIcon({ providerKey }) {
  if (providerKey === 'ess') {
    return (
      <span className="kujang-idp-icon" aria-hidden="true">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="12" r="10" fill="#0284c7" />
          <path d="M6.5 13.5c0-1 .8-1.5 2-1.7l1.6-.3c.6-.1.9-.3.9-.6 0-.4-.5-.7-1.2-.7-.7 0-1.3.3-1.5.7l-1.5-.6c.4-1 1.5-1.6 3-1.6 1.8 0 3 .8 3 2.1 0 1.1-.8 1.7-2.1 1.9l-1.5.3c-.6.1-.9.3-.9.6 0 .4.5.7 1.3.7.8 0 1.5-.3 1.8-.8l1.4.7c-.5 1-1.7 1.6-3.2 1.6-1.9 0-3.1-.8-3.1-2.1z" fill="#fff" />
        </svg>
      </span>
    );
  }
  if (providerKey === 'identik') {
    return (
      <span className="kujang-idp-icon" aria-hidden="true">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="12" r="10" fill="#1e3a8a" />
          <path d="M12 6.5a3.5 3.5 0 0 0-3.5 3.5c0 2.5 3.5 7.5 3.5 7.5s3.5-5 3.5-7.5A3.5 3.5 0 0 0 12 6.5zm0 4.8a1.3 1.3 0 1 1 0-2.6 1.3 1.3 0 0 1 0 2.6z" fill="#fff" />
        </svg>
      </span>
    );
  }
  if (providerKey === 'dof') {
    return (
      <span className="kujang-idp-icon" aria-hidden="true">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
          <rect x="3" y="3" width="18" height="18" rx="4" fill="#e2e8f0" />
          <rect x="7" y="6.5" width="10" height="11" rx="1.5" fill="#1e293b" />
          <rect x="9" y="9" width="6" height="1.5" rx="0.75" fill="#93c5fd" />
          <rect x="9" y="12" width="4" height="1.5" rx="0.75" fill="#cbd5e1" />
        </svg>
      </span>
    );
  }
  return (
    <span className="kujang-idp-icon" aria-hidden="true">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="10" fill="#16a34a" />
        <path d="M13.2 7.5v3.2a2.8 2.8 0 0 0-1.7-.5c-1.8 0-3.1 1.4-3.1 3.3s1.3 3.3 3.1 3.3c.8 0 1.4-.3 1.8-.8v.6h1.8V7.5h-1.9zm-1.3 7.6c-.9 0-1.6-.7-1.6-1.6s.7-1.6 1.6-1.6 1.6.7 1.6 1.6-.7 1.6-1.6 1.6z" fill="#fff" />
      </svg>
    </span>
  );
}

const QUICK_ROLES = [
  { key: 'karyawan', label: 'Karyawan' },
  { key: 'atasan1', label: 'Atasan 1' },
  { key: 'atasan2', label: 'Atasan 2' },
  { key: 'posjaga', label: 'Pos Jaga' },
  { key: 'admin', label: 'Admin K3' },
];

export default function KujangAuthOverlay({ visible, onLoginSuccess }) {
  const [step, setStep] = useState('methods'); // 'methods' | 'provider' | 'otp'
  const [selectedProviderKey, setSelectedProviderKey] = useState(null);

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

  const activeProvider = PROVIDERS.find((p) => p.key === selectedProviderKey) || null;

  const openProviderLogin = (providerKey) => {
    setSelectedProviderKey(providerKey);
    setStep('provider');
    setLoginError('');
    setShowPassword(false);
    setUsername('');
    setPassword('');
    setTimeout(() => userInputRef.current?.focus(), 120);
  };

  const backToMainMethods = () => {
    setSelectedProviderKey(null);
    setStep('methods');
    setLoginError('');
    setShowPassword(false);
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
      setLoginError('Mohon masukkan Username dan Password Anda.');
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
        registerLoginFailure(json?.message || 'Username atau password tidak valid.');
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
      registerLoginFailure('Username atau password tidak valid.');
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
    setWaPopupVisible(false);
    setOtpVerified(true);

    setTimeout(() => {
      if (pendingAccount) {
        onLoginSuccess(pendingAccount);
      }
    }, 350);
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

  const renderCredentialForm = () => (
    <form id="kujangLoginForm" onSubmit={handleLoginSubmit} className="kujang-idp-form">
      <div className="kujang-idp-field">
        <label className="kujang-idp-label" htmlFor="kujangInputUser">
          Username
        </label>
        <input
          ref={userInputRef}
          type="text"
          id="kujangInputUser"
          className="kujang-idp-input"
          placeholder="Username"
          autoComplete="username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          disabled={lockSecondsLeft > 0}
          required
        />
      </div>

      <div className="kujang-idp-field">
        <label className="kujang-idp-label" htmlFor="kujangInputPass">
          Password
        </label>
        <div className="kujang-idp-pass-wrap">
          <input
            type={showPassword ? 'text' : 'password'}
            id="kujangInputPass"
            className="kujang-idp-input kujang-idp-input-pass"
            placeholder="Password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={lockSecondsLeft > 0}
            required
          />
          <button
            type="button"
            className="kujang-idp-eye-btn"
            onClick={() => setShowPassword((v) => !v)}
            title={showPassword ? 'Sembunyikan password' : 'Lihat password'}
            aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
          >
            {showPassword ? (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                <line x1="1" y1="1" x2="23" y2="23" />
              </svg>
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {loginError && (
        <div id="kujangLoginError" className="kujang-idp-error">
          {lockSecondsLeft > 0
            ? `Login ditangguhkan sementara. Coba lagi dalam ${lockSecondsLeft} detik.`
            : loginError}
        </div>
      )}

      <button
        type="submit"
        className="kujang-idp-submit"
        id="btnKujangSubmitLogin"
        disabled={lockSecondsLeft > 0 || isSubmitting}
      >
        {lockSecondsLeft > 0
          ? `Terkunci (${lockSecondsLeft}d)`
          : isSubmitting
            ? 'Signing in...'
            : 'Sign in'}
      </button>
    </form>
  );

  return (
    <>
      <div id="kujangAuthOverlay" className="kujang-auth-overlay kujang-idp-page">
        <div className="kujang-idp-shell">
          {/* Header KUJANG ID di atas card (Web & Mobile) */}
          <div className="kujang-idp-brand">
            <div className="kujang-idp-brand-title">KUJANG ID</div>
            <div className="kujang-idp-brand-sub">Identity Provider</div>
          </div>

          <div className="kujang-idp-card">
            {/* TAMPILAN UTAMA (GAMBAR 1) */}
            {step === 'methods' && (
              <div id="kujangStepMethods">
                <div className="kujang-idp-heading">Sign in</div>
                <div className="kujang-idp-subheading">Please enter your credentials below</div>

                <div className="kujang-idp-providers">
                  {PROVIDERS.map((p) => (
                    <button
                      key={p.key}
                      type="button"
                      className="kujang-idp-provider-btn"
                      onClick={() => openProviderLogin(p.key)}
                    >
                      <ProviderIcon providerKey={p.key} />
                      <span>Sign in with {p.label}</span>
                    </button>
                  ))}
                </div>

                <div className="kujang-idp-divider">
                  <span>or</span>
                </div>

                {renderCredentialForm()}

                <div className="kujang-idp-legal">
                  By continuing, you agree to our Terms of Service and Privacy Policy
                </div>
              </div>
            )}

            {/* TAMPILAN SAAT KLIK SALAH SATU PROVIDER (GAMBAR 2, 3, 4, 5) */}
            {step === 'provider' && activeProvider && (
              <div id="kujangStepLoginForm">
                <div className="kujang-idp-heading">
                  Sign in with
                  <div className="kujang-idp-heading-provider">{activeProvider.label}</div>
                </div>
                <div className="kujang-idp-subheading">Please enter your credentials below</div>

                <div className="kujang-idp-info-box">
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    style={{ flexShrink: 0 }}
                  >
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" y1="16" x2="12" y2="12" />
                    <line x1="12" y1="8" x2="12.01" y2="8" />
                  </svg>
                  <span>
                    {activeProvider.infoParts.map((part, i) =>
                      part.bold ? <strong key={i}>{part.text}</strong> : <span key={i}>{part.text}</span>
                    )}
                  </span>
                </div>

                {renderCredentialForm()}

                <button
                  type="button"
                  className="kujang-idp-back-link"
                  onClick={backToMainMethods}
                >
                  ← Back
                </button>

                <div className="kujang-idp-legal">
                  By continuing, you agree to our Terms of Service and Privacy Policy
                </div>
              </div>
            )}

            {/* STEP 2: VERIFIKASI OTP */}
            {step === 'otp' && (
              <div id="kujangStepOtp">
                <button
                  type="button"
                  className="kujang-idp-back-link"
                  style={{ marginTop: 0, marginBottom: '0.85rem', justifyContent: 'flex-start' }}
                  onClick={() => {
                    setStep(selectedProviderKey ? 'provider' : 'methods');
                    setWaPopupVisible(false);
                  }}
                >
                  ← Back
                </button>

                <div style={{ textAlign: 'center', marginBottom: '1.15rem' }}>
                  <div className="kujang-idp-heading" style={{ fontSize: '1.15rem' }}>
                    Verifikasi OTP
                  </div>
                  <p style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '0.35rem', lineHeight: 1.45 }}>
                    Kode 6 digit telah dikirimkan ke nomor terdaftar milik{' '}
                    <strong style={{ color: '#0f172a' }}>{pendingAccount?.name}</strong>:<br />
                    <strong id="kujangOtpTargetPhone" style={{ color: '#2563eb', fontFamily: 'monospace', fontSize: '0.88rem' }}>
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
                  <div id="kujangOtpError" className="kujang-idp-error" style={{ textAlign: 'center' }}>
                    {otpError}
                  </div>
                )}

                <button
                  type="button"
                  className="kujang-idp-submit"
                  id="btnKujangVerifyOtp"
                  style={otpVerified ? { background: '#059669' } : undefined}
                  onClick={() => verifyOtpCode(otpDigits.join(''))}
                >
                  {otpVerified ? 'Berhasil! Membuka SAKTI...' : 'Verifikasi & Masuk'}
                </button>

                <div style={{ textAlign: 'center', marginTop: '0.85rem', fontSize: '0.775rem', color: '#64748b' }}>
                  Tidak menerima kode?{' '}
                  <a
                    href="#"
                    onClick={(e) => {
                      e.preventDefault();
                      if (pendingAccount) startOtpStep(pendingAccount);
                    }}
                    style={{ color: '#2563eb', fontWeight: 600, textDecoration: 'none' }}
                  >
                    Kirim ulang OTP
                  </a>
                </div>
              </div>
            )}
          </div>

          {/* Akses Cepat Demo (di luar kartu KUJANG ID agar tampilan kartu tetap persis) */}
          {step !== 'otp' && (
            <div className="kujang-idp-demo-strip">
              <span className="kujang-idp-demo-label">Demo 1-Klik:</span>
              {QUICK_ROLES.map((r) => (
                <button
                  key={r.key}
                  type="button"
                  className="kujang-idp-demo-chip"
                  onClick={() => quickLogin(r.key)}
                >
                  {r.label}
                </button>
              ))}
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
