'use client';

import { useEffect, useRef, useState } from 'react';
import { KUJANG_ACCOUNTS, ROLE_QUICK_MAP, maskPhoneNumber } from '@/lib/authAccounts';
import { emitToast } from '@/components/ui/ToastContainer';

const METHOD_TITLES = {
  identik: 'Identik / PI Smart',
  ess: 'ESS (Employee Self Service)',
  dof: 'DOF (Digital Office)',
};

export default function KujangAuthOverlay({ visible, onLoginSuccess }) {
  const [step, setStep] = useState('methods'); // 'methods' | 'login' | 'otp'
  const [stepNum, setStepNum] = useState(1);
  const [selectedMethod, setSelectedMethod] = useState('identik');
  const [demoOpen, setDemoOpen] = useState(false);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');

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

  if (!visible) return null;

  const selectMethod = (methodKey) => {
    setSelectedMethod(methodKey);
    setStepNum(1);
    setStep('login');
    setLoginError('');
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
    if (step === 'methods') {
      setSelectedMethod('identik');
      setStep('login');
    }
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
      // Fallback to local KUJANG_ACCOUNTS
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

    const code = String(Math.floor(100000 + Math.random() * 900000));
    setGeneratedOtp(code);

    const now = new Date();
    setWaTimeStr(
      `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
    );
    setWaPopupVisible(true);
    if (waTimerRef.current) clearTimeout(waTimerRef.current);
    waTimerRef.current = setTimeout(() => setWaPopupVisible(false), 18000);

    setTimeout(() => otpInputRefs.current[0]?.focus(), 200);
  };

  const handleLoginSubmit = async (e) => {
    if (e?.preventDefault) e.preventDefault();
    const uVal = username.trim();
    const pVal = password.trim();

    if (!uVal || !pVal) {
      setLoginError('Mohon masukkan username/email dan kata sandi Anda.');
      return;
    }

    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'login', identifier: uVal, password: pVal }),
      });
      const json = await res.json();
      if (res.ok && json?.success && json.data) {
        setLoginError('');
        startOtpStep(json.data);
        return;
      }
      if (res.status === 401 || res.status === 403 || res.status === 404) {
        setLoginError(json?.message || 'Username atau kata sandi tidak valid.');
        return;
      }
    } catch {
      // Fallback jika API belum terjangkau
    }

    const q = uVal.toLowerCase();
    const acc = KUJANG_ACCOUNTS.find(
      (a) => a.username.toLowerCase() === q || a.email.toLowerCase() === q || a.nip.toLowerCase() === q
    );
    if (!acc || acc.password !== pVal) {
      setLoginError('Username atau kata sandi tidak valid. Cek petunjuk demo akun.');
      return;
    }
    setLoginError('');
    startOtpStep(acc);
  };

  const verifyOtpCode = (codeStr) => {
    if (codeStr.length < 6) {
      setOtpError('Mohon masukkan 6 digit kode OTP secara lengkap.');
      return;
    }
    if (codeStr !== generatedOtp && codeStr !== '884120' && codeStr !== '123456') {
      setOtpError('Kode OTP salah. Silakan periksa kembali pesan WhatsApp Anda.');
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
    }, 450);
  };

  const fillOtp = (code) => {
    const str = String(code || generatedOtp).slice(0, 6);
    const next = Array.from({ length: 6 }, (_, i) => str[i] || '');
    setOtpDigits(next);
    setTimeout(() => verifyOtpCode(next.join('')), 250);
  };

  const handleOtpChange = (index, rawVal) => {
    const val = rawVal.replace(/[^0-9]/g, '').slice(-1);
    const next = [...otpDigits];
    next[index] = val;
    setOtpDigits(next);
    if (val && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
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
              <span>Pilih akun</span>
            </div>
            <div className={stepClass(2)} id="kujangStepItem2">
              <span className="kujang-step-num">2</span>
              <span>Verifikasi OTP</span>
            </div>
            <div className={stepClass(3)} id="kujangStepItem3">
              <span className="kujang-step-num">3</span>
              <span>Masuk SAKTI</span>
            </div>
          </div>

          {/* Brand Header */}
          <div className="kujang-brand-header">
            <div className="kujang-logo-box">K</div>
            <div>
              <div className="kujang-brand-title">KUJANG ID</div>
              <div className="kujang-brand-sub">Identity Provider · PT Pupuk Kujang</div>
            </div>
          </div>

          {/* STEP 1A: PILIH METODE LOGIN */}
          {step === 'methods' && (
            <div id="kujangStepMethods">
              <div className="kujang-tabs-wrap">
                <button type="button" className="kujang-tab-btn active" id="tabKujangTKO">
                  TKO
                </button>
                <button
                  type="button"
                  className="kujang-tab-btn"
                  id="tabKujangTKNO"
                  onClick={() => emitToast('Silakan pilih tab TKO untuk simulasi perizinan', 'info')}
                >
                  TKNO
                </button>
                <button
                  type="button"
                  className="kujang-tab-btn"
                  id="tabKujangTamu"
                  onClick={() => emitToast('Silakan pilih tab TKO untuk simulasi perizinan', 'info')}
                >
                  Tamu / Eksternal
                </button>
              </div>
              <div className="kujang-tabs-caption">Pilih tipe akun Anda terlebih dahulu</div>
              <div className="kujang-section-pill">Pilih metode login sesuai akun Anda</div>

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
                      <div className="kujang-method-desc">Akun Pupuk Indonesia Group</div>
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
                Karyawan Organik PKC tidak memasukkan username/password di sini. Pilih salah satu metode di atas untuk
                diarahkan ke halaman login masing-masing.
              </div>

              <div className="kujang-quick-direct-box" style={{ marginTop: '1.15rem', padding: '0.9rem 1rem', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
                  <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <span>⚡</span> <span>Akses Cepat Pengujian (1-Klik Masuk)</span>
                  </div>
                  <span style={{ fontSize: '0.675rem', color: '#059669', fontWeight: 700, background: '#ecfdf5', border: '1px solid #a7f3d0', padding: '2px 7px', borderRadius: '9999px' }}>
                    Bypass Form
                  </span>
                </div>
                <div style={{ fontSize: '0.725rem', color: '#64748b', lineHeight: 1.4, marginBottom: '0.65rem' }}>
                  Pilih salah satu peran di bawah untuk langsung membuka sistem tanpa perlu mengisi form &amp; OTP:
                </div>
                <div className="kujang-demo-chips">
                  <button type="button" className="kujang-chip-btn" onClick={() => quickLogin('karyawan')} title="Masuk langsung sebagai Karyawan">👨‍💼 Karyawan</button>
                  <button type="button" className="kujang-chip-btn" onClick={() => quickLogin('atasan1')} title="Masuk langsung sebagai Atasan 1">👔 Atasan 1</button>
                  <button type="button" className="kujang-chip-btn" onClick={() => quickLogin('atasan2')} title="Masuk langsung sebagai Atasan 2">💼 Atasan 2</button>
                  <button type="button" className="kujang-chip-btn" onClick={() => quickLogin('posjaga')} title="Masuk langsung sebagai Pos Jaga">🛡️ Pos Jaga</button>
                  <button type="button" className="kujang-chip-btn" onClick={() => quickLogin('admin')} title="Masuk langsung sebagai Admin K3">⚙️ Admin</button>
                </div>
              </div>

              <div className="kujang-security-box">
                <div className="kujang-security-title">
                  <span>⚠️</span>
                  <span>Perhatian: Keamanan Akun</span>
                </div>
                <ul className="kujang-security-list">
                  <li>Akun terkunci otomatis setelah 3x login gagal</li>
                  <li>Jangan bagikan password atau kode OTP kepada siapapun</li>
                  <li>Hubungi IT Support ext. 1234 jika akun terkunci</li>
                </ul>
              </div>

              <div className="kujang-demo-accordion">
                <button type="button" className="kujang-demo-toggle" id="kujangDemoToggle" onClick={() => setDemoOpen((v) => !v)}>
                  <span>▶ Petunjuk demo mockup &amp; Akun Cepat</span>
                  <span className="kujang-accordion-arrow">{demoOpen ? '▼' : '▶'}</span>
                </button>
                <div className="kujang-demo-content" id="kujangDemoContent" style={{ display: demoOpen ? 'block' : 'none' }}>
                  <div style={{ fontSize: '0.75rem', color: '#64748b', lineHeight: 1.45 }}>
                    Pilih salah satu aktor untuk mengisi akun demo (password: <strong>123</strong>):
                  </div>
                  <div className="kujang-demo-chips">
                    <button type="button" className="kujang-chip-btn" onClick={() => quickFill('karyawan')}>👨‍💼 Karyawan</button>
                    <button type="button" className="kujang-chip-btn" onClick={() => quickFill('atasan1')}>👔 Atasan 1</button>
                    <button type="button" className="kujang-chip-btn" onClick={() => quickFill('atasan2')}>💼 Atasan 2</button>
                    <button type="button" className="kujang-chip-btn" onClick={() => quickFill('posjaga')}>🛡️ Pos Jaga</button>
                    <button type="button" className="kujang-chip-btn" onClick={() => quickFill('admin')}>⚙️ Admin</button>
                  </div>
                </div>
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
                }}
              >
                <span>← Kembali ke Pilihan Metode</span>
              </button>

              <div style={{ marginBottom: '1.25rem' }}>
                <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0f172a' }} id="kujangSelectedMethodTitle">
                  {METHOD_TITLES[selectedMethod] || 'Akun Kujang ID'}
                </div>
                <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '2px' }}>
                  Masukkan kredensial akun PT Pupuk Kujang Anda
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
                    placeholder="contoh: karyawan atau atasan1"
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                  />
                </div>

                <div className="kujang-form-group">
                  <label className="kujang-form-label" htmlFor="kujangInputPass">Kata Sandi (Password)</label>
                  <input
                    type="password"
                    id="kujangInputPass"
                    className="kujang-input"
                    placeholder="masukkan kata sandi (demo: 123)"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>

                {loginError && (
                  <div
                    id="kujangLoginError"
                    style={{ background: '#fef2f2', border: '1px solid #fecdd3', borderRadius: '8px', padding: '0.6rem 0.85rem', color: '#b91c1c', fontSize: '0.775rem', fontWeight: 600, marginBottom: '1rem' }}
                  >
                    {loginError}
                  </div>
                )}

                <button type="submit" className="kujang-btn-primary" id="btnKujangSubmitLogin">
                  <span>Lanjutkan ke Verifikasi OTP</span>
                  <span>→</span>
                </button>
              </form>

              <div style={{ marginTop: '1.25rem', paddingTop: '1rem', borderTop: '1px solid #f1f5f9' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
                  <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 700 }}>Masuk Langsung (1-Klik):</div>
                  <span style={{ fontSize: '0.675rem', color: '#64748b' }}>Password: <strong>123</strong></span>
                </div>
                <div className="kujang-demo-chips">
                  <button type="button" className="kujang-chip-btn" onClick={() => quickLogin('karyawan')}>👨‍💼 Karyawan</button>
                  <button type="button" className="kujang-chip-btn" onClick={() => quickLogin('atasan1')}>👔 Atasan 1</button>
                  <button type="button" className="kujang-chip-btn" onClick={() => quickLogin('atasan2')}>💼 Atasan 2</button>
                  <button type="button" className="kujang-chip-btn" onClick={() => quickLogin('posjaga')}>🛡️ Pos Jaga</button>
                  <button type="button" className="kujang-chip-btn" onClick={() => quickLogin('admin')}>⚙️ Admin</button>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: VERIFIKASI OTP WHATSAPP */}
          {step === 'otp' && (
            <div id="kujangStepOtp">
              <button type="button" className="kujang-back-btn" onClick={() => selectMethod('identik')}>
                <span>← Kembali</span>
              </button>

              <div style={{ textAlign: 'center', marginBottom: '1.25rem' }}>
                <div style={{ width: '52px', height: '52px', background: '#ecfdf5', borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.6rem', marginBottom: '0.75rem' }}>
                  💬
                </div>
                <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0f172a' }}>Verifikasi OTP WhatsApp</div>
                <p style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '0.35rem', lineHeight: 1.45, maxWidth: '380px', marginLeft: 'auto', marginRight: 'auto' }}>
                  Kode 6 digit telah dikirimkan ke nomor WhatsApp terdaftar:<br />
                  <strong id="kujangOtpTargetPhone" style={{ color: '#0f172a', fontFamily: 'monospace', fontSize: '0.875rem' }}>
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
                <span>{otpVerified ? '✓ Berhasil! Membuka SAKTI...' : 'Verifikasi & Masuk SAKTI'}</span>
              </button>

              <div style={{ marginTop: '1rem', padding: '0.75rem', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', textAlign: 'center' }}>
                <div style={{ fontSize: '0.725rem', color: '#64748b', marginBottom: '0.5rem' }}>
                  Kode demo default: <strong style={{ color: '#0f172a', fontFamily: 'monospace' }}>884120</strong>
                </div>
                <button
                  type="button"
                  className="kujang-chip-btn"
                  style={{ margin: '0 auto', display: 'inline-flex' }}
                  onClick={() => fillOtp('884120')}
                >
                  ⚡ Gunakan OTP Demo (884120) &amp; Masuk
                </button>
              </div>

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
              <span>💬 WhatsApp • KUJANG OTP</span>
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
              Berlaku 5 menit. JANGAN bagikan kode ini kepada siapa pun.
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
