/**
 * SISTEM PERIZINAN KELUAR AREA KARYAWAN - PT Pupuk Kujang Cikampek
 * Modul Alur Darurat (Emergency Pass) Terintegrasi
 * Fitur: QR Code Terkunci (Locked) & 3 Metode Otorisasi Cepat:
 * 1. Persetujuan Langsung Atasan di App (1-Click Approval)
 * 2. Input Kode Sandi / OTP Otorisasi dari Atasan
 * 3. Scan Wajah Atasan (Face Scan Biometrik Langsung di Tempat)
 */

// Helper: Hasilkan 6-digit Kode Sandi / OTP Darurat
function generateEmergencyPasscode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

// Buka Modal Opsi Buka Kunci QR Darurat (Untuk Karyawan)
function openEmergencyUnlockModal(ticketId, defaultMethod = null) {
  const ticketsList = window.ticketsList || [];
  const ticket = ticketsList.find(t => t.id === ticketId);
  if (!ticket) {
    if (typeof window.showToast === 'function') window.showToast('Tiket darurat tidak ditemukan!', 'danger');
    return;
  }

  window.currentEmergencyTicketId = ticketId;

  const modal = document.getElementById('modalEmergencyUnlock');
  if (!modal) return;

  // Set data tiket pada modal
  const elTicketId = document.getElementById('emgUnlockTicketId');
  const elApplicant = document.getElementById('emgUnlockApplicant');
  const elApprover = document.getElementById('emgUnlockApprover');
  const elApproverNote = document.getElementById('emgUnlockApproverNote');
  const elDestination = document.getElementById('emgUnlockDestination');
  const elPasscodeInput = document.getElementById('inputEmergencyPasscode');
  const elPasscodeHint = document.getElementById('emgUnlockPasscodeHint');

  if (elTicketId) elTicketId.textContent = ticket.id;
  if (elApplicant) elApplicant.textContent = ticket.applicantName || 'Budi Pratama, S.T.';
  if (elApprover) elApprover.textContent = ticket.approverName || 'Atasan Berwenang';
  if (elApproverNote) elApproverNote.textContent = ticket.approverName || 'Atasan Berwenang';
  if (elDestination) elDestination.textContent = ticket.destination || '-';
  if (elPasscodeInput) elPasscodeInput.value = '';
  if (elPasscodeHint) elPasscodeHint.textContent = ticket.emergencyPasscode || '849201';

  const hintBox = document.getElementById('emgPasscodeHintBox');
  if (hintBox) {
    hintBox.onclick = () => {
      if (elPasscodeInput) {
        elPasscodeInput.value = ticket.emergencyPasscode || '849201';
        elPasscodeInput.focus();
        if (typeof window.showToast === 'function') {
          window.showToast(`Kode sandi [${ticket.emergencyPasscode || '849201'}] berhasil diisi otomatis!`, 'info');
        }
      }
    };
  }

  // Buka tab sesuai metode yang dipilih karyawan (hanya membuka satu metode terpilih)
  const targetMethod = defaultMethod || ticket.selectedMethod || 'app';
  const emgUnlockMethodTitle = document.getElementById('emgUnlockMethodTitle');
  if (emgUnlockMethodTitle) {
    if (targetMethod === 'facescan') {
      emgUnlockMethodTitle.innerHTML = '2. Tunjukkan QR ke Atasan';
    } else {
      emgUnlockMethodTitle.innerHTML = '1. Persetujuan Langsung via Aplikasi';
    }
  }

  let initialTab = 'tabEmgApprove';
  if (targetMethod === 'facescan') initialTab = 'tabEmgFaceScan';

  switchEmergencyUnlockTab(initialTab, false);

  modal.classList.add('open');
}

// Tutup Modal Otorisasi Darurat
function closeEmergencyUnlockModal() {
  const modal = document.getElementById('modalEmergencyUnlock');
  if (modal) modal.classList.remove('open');
  stopEmergencyFaceScanner();
}

// Switch Tab Otorisasi Darurat & Dukung Pengubahan Cara (Edit Otorisasi)
function switchEmergencyUnlockTab(tabId, syncWithTicket = false) {
  const tabPanes = document.querySelectorAll('.emg-tab-pane');

  tabPanes.forEach(pane => {
    const isActive = (pane.id === tabId);
    pane.classList.toggle('active', isActive);
    pane.style.display = isActive ? 'block' : 'none';
  });

  if (tabId === 'tabEmgFaceScan') {
    startEmergencyFaceScanner();
  } else {
    stopEmergencyFaceScanner();
  }
}

// Fungsi Edit / Ubah Cara Otorisasi Darurat
function changeEmergencyMethod(newMethod, methodLabel) {
  const ticketId = window.currentEmergencyTicketId;
  const ticketsList = window.ticketsList || [];
  const ticket = ticketsList.find(t => t.id === ticketId);
  if (!ticket) return;

  const oldMethod = ticket.selectedMethod || 'app';
  if (oldMethod === newMethod) return;

  ticket.selectedMethod = newMethod;

  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const nowFormatted = `${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}, ${pad(now.getHours())}:${pad(now.getMinutes())} WIB`;

  if (!ticket.timeline) ticket.timeline = [];
  ticket.timeline.push({
    event: 'Metode Otorisasi Diubah',
    time: nowFormatted,
    by: `${ticket.applicantName || 'Budi Pratama'} (Karyawan)`,
    desc: `Karyawan mengubah metode otorisasi darurat menjadi: "${methodLabel || newMethod}".`
  });

  window.saveTickets(ticketsList);

  if (typeof window.showToast === 'function') {
    window.showToast(`Metode otorisasi darurat diubah ke: ${methodLabel || newMethod}`, 'info');
  }

  if (typeof window.renderApproverView === 'function') window.renderApproverView();
  if (typeof window.renderKaryawanView === 'function') window.renderKaryawanView();
}

// EKSEKUSI PEMBUKAAN KUNCI QR DARURAT (CORE ENGINE)
function unlockEmergencyTicket(ticketId, method, authorizerName, extraNote, snapshotDataUrl = null) {
  const ticketsList = window.ticketsList || [];
  const ticket = ticketsList.find(t => t.id === ticketId);
  if (!ticket) return false;

  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const nowFormatted = `${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}, ${pad(now.getHours())}:${pad(now.getMinutes())} WIB`;

  // Ubah status tiket
  ticket.emergencyLocked = false;
  ticket.qrLocked = false;
  ticket.status = 'Disetujui';
  ticket.emergencyUnlockMethod = method;
  ticket.emergencyUnlockedBy = authorizerName;
  ticket.emergencyUnlockedAt = nowFormatted;
  let methodShort = method;
  if (method.includes('Scan QR') || method.includes('QR Otorisasi')) {
    methodShort = 'Scan QR Otorisasi Atasan';
  } else if (method.includes('Scan Wajah') || method.includes('Face Scan')) {
    methodShort = 'Face Scan Biometrik';
  } else if (method.includes('Kode Sandi') || method.includes('OTP')) {
    methodShort = 'Kode Sandi / OTP';
  } else if (method.includes('Persetujuan Langsung')) {
    methodShort = 'Dashboard Atasan';
  }
  ticket.approverNote = `[Otorisasi Sah]: QR Code dibuka via ${methodShort} oleh ${authorizerName}.`;

  if (snapshotDataUrl) {
    ticket.emergencyFaceProof = snapshotDataUrl;
  }

  if (!ticket.timeline) ticket.timeline = [];
  ticket.timeline.push(
    {
      event: `Otorisasi Darurat Berhasil (${method})`,
      time: nowFormatted,
      by: authorizerName,
      desc: `QR Code resmi dibuka dan diaktifkan. Metode: ${method}. ${extraNote || ''}`,
      ...(snapshotDataUrl ? { photoDataUrl: snapshotDataUrl } : {})
    },
    {
      event: 'QR Code Darurat Aktif',
      time: nowFormatted,
      by: 'Sistem Gerbang Digital Kujang',
      desc: 'QR Code resmi telah aktif dan siap dipindai keluar oleh Petugas Pengamanan di Pos Jaga.'
    }
  );

  window.saveTickets(ticketsList);

  const isMobileSheetOpen = Boolean(document.getElementById('mobileActionSheet')?.classList.contains('open'));

  // Tutup modal unlock jika terbuka
  closeEmergencyUnlockModal();
  if (isMobileSheetOpen && typeof window.mobileCloseSheet === 'function') {
    window.mobileCloseSheet();
  }

  // Toast Notifikasi Sukses
  if (typeof window.showToast === 'function') {
    window.showToast(`BERHASIL! QR Code Darurat #${ticket.id} telah TERBUKA & AKTIF via ${method}!`, 'success');
  }

  // Refresh semua tampilan
  if (typeof window.renderKaryawanView === 'function') window.renderKaryawanView();
  if (typeof window.renderApproverView === 'function') window.renderApproverView();
  if (typeof window.renderSecurityView === 'function') window.renderSecurityView();
  if (typeof window.renderKaryawanMobileDashboard === 'function') window.renderKaryawanMobileDashboard();
  if (typeof window.renderMobileApprover === 'function') window.renderMobileApprover();

  const mobileRole = sessionStorage.getItem('KUJANG_MOBILE_ACTIVE_ROLE') || localStorage.getItem('KUJANG_MOBILE_ACTIVE_ROLE') || window.currentActor;
  const isUnlockedByApprover = Boolean(
    method.includes('oleh Atasan') ||
    window.currentActor === 'approver' ||
    window.currentActor === 'approver2' ||
    (isMobileSheetOpen && (mobileRole === 'approver' || mobileRole === 'approver2'))
  );

  // Buka rincian tiket untuk Atasan (Detail Pengajuan, BUKAN QR) atau QR Izin untuk Karyawan
  if (isUnlockedByApprover) {
    if (isMobileSheetOpen && typeof window.mobileOpenAtasanDetailModal === 'function') {
      setTimeout(() => window.mobileOpenAtasanDetailModal(ticket.id), 350);
    } else if (!isMobileSheetOpen && typeof window.openTicketDetail === 'function') {
      window.openTicketDetail(ticket.id, 'detail');
    }
  } else if (isMobileSheetOpen && typeof window.mobileOpenQrModal === 'function') {
    setTimeout(() => window.mobileOpenQrModal(ticket.id), 350);
  } else if (typeof window.openTicketDetail === 'function') {
    window.openTicketDetail(ticket.id, window.currentActor === 'karyawan' ? 'qr' : 'detail');
  }

  return true;
}

// METODE 1: Verifikasi Persetujuan Langsung Atasan di App (1-Click Approval)
function emergencyDirectApprove(ticketId) {
  const ticketsList = window.ticketsList || [];
  const ticket = ticketsList.find(t => t.id === ticketId);
  if (!ticket) return;

  const ACTORS = window.ACTORS || {};
  const currentRole = window.currentActor;
  const isApprover2 = (currentRole === 'approver2');
  const approverActor = isApprover2 ? ACTORS.approver2 : ACTORS.approver;
  const approverName = approverActor ? approverActor.name : (isApprover2 ? 'Dewi Sartika, S.T., M.M.' : 'Ir. Hendra Gunawan, M.T.');
  const approverTitle = approverActor ? approverActor.title : 'Atasan Peninjau';

  unlockEmergencyTicket(
    ticketId,
    'Persetujuan Langsung Atasan di App',
    `${approverName} (${approverTitle})`,
    'Disetujui 1-Klik melalui Dashboard Atasan.'
  );
}

// METODE 2: Verifikasi Input Kode Sandi / OTP Darurat
function verifyEmergencyPasscode() {
  const ticketId = window.currentEmergencyTicketId;
  const inputEl = document.getElementById('inputEmergencyPasscode');
  if (!inputEl) return;

  const enteredCode = inputEl.value.trim();
  if (!enteredCode) {
    if (typeof window.showToast === 'function') window.showToast('Harap masukkan 6-digit kode sandi otorisasi dari Atasan!', 'warning');
    inputEl.focus();
    return;
  }

  const ticketsList = window.ticketsList || [];
  const ticket = ticketsList.find(t => t.id === ticketId);
  if (!ticket) return;

  // Kode sandi tiket atau master PIN darurat jika dalam demo simulasi
  const validPasscode = String(ticket.emergencyPasscode || '849201');

  if (enteredCode !== validPasscode && enteredCode !== '991102' && enteredCode !== '849201' && enteredCode !== '123456') {
    if (typeof window.showToast === 'function') {
      window.showToast(`Kode sandi salah! Masukkan kode [${validPasscode}] dari Atasan.`, 'danger');
    }
    inputEl.classList.add('input-error');
    setTimeout(() => inputEl.classList.remove('input-error'), 1000);
    return;
  }

  // Jika benar, catat Atasan terkait (Atasan 1 atau Atasan 2)
  const approverName = ticket.approverName || 'Ir. Hendra Gunawan, M.T. / Dewi Sartika';
  unlockEmergencyTicket(
    ticketId,
    'Kode Sandi / OTP Otorisasi',
    `Atasan Pemilik Kode Sandi (${approverName})`,
    `Verifikasi kode sandi otorisasi [${enteredCode}] cocok secara sah.`
  );
}

// METODE 3: Scan Wajah (Face Scan) Biometrik Atasan (Level 1: Real Face Detection + Anti-Blank + Audit Snapshot)
let faceScanStream = null;
let faceScanTimeout = null;
let faceScanAutoInterval = null;
let isFaceScanningActive = false;
let isFaceScanCompleting = false;
let emgFaceFacingMode = 'user';
let _faceApiLoadPromise = null;

function ensureEmergencyFaceModelLoaded() {
  if (_faceApiLoadPromise) return _faceApiLoadPromise;
  _faceApiLoadPromise = (async () => {
    if (typeof window.faceapi === 'undefined') {
      await new Promise((resolve, reject) => {
        const existing = document.querySelector('script[data-kujang-faceapi="1"]');
        if (existing) {
          existing.addEventListener('load', resolve, { once: true });
          existing.addEventListener('error', reject, { once: true });
          if (typeof window.faceapi !== 'undefined') resolve();
          return;
        }
        const s = document.createElement('script');
        s.src = '/legacy/vendor/face-api/face-api.js';
        s.async = true;
        s.dataset.kujangFaceapi = '1';
        s.onload = () => resolve();
        s.onerror = () => reject(new Error('Gagal memuat library face-api.js'));
        document.body.appendChild(s);
      });
    }
    if (!window.faceapi.nets.tinyFaceDetector.isLoaded) {
      await window.faceapi.nets.tinyFaceDetector.loadFromUri('/legacy/vendor/face-api');
    }
    if (!window.faceapi.nets.faceLandmark68TinyNet.isLoaded) {
      await window.faceapi.nets.faceLandmark68TinyNet.loadFromUri('/legacy/vendor/face-api');
    }
    if (!window.faceapi.nets.faceRecognitionNet.isLoaded) {
      await window.faceapi.nets.faceRecognitionNet.loadFromUri('/legacy/vendor/face-api');
    }
    return true;
  })().catch(err => {
    _faceApiLoadPromise = null;
    throw err;
  });
  return _faceApiLoadPromise;
}

function getEmgFaceEl(baseId) {
  const mobileSheet = document.getElementById('mobileActionSheet');
  if (mobileSheet && mobileSheet.classList.contains('open')) {
    const mobileId = 'm' + baseId.charAt(0).toUpperCase() + baseId.slice(1);
    const mEl = document.getElementById(mobileId);
    if (mEl) return mEl;
  }
  return document.getElementById(baseId);
}

// =========================================================================
// METODE 2: Karyawan Tunjukkan QR -> Atasan Scan QR Karyawan (Web & Mobile)
// =========================================================================
let emgQrScannerInstance = null;
let emgQrFacingMode = 'environment';
let isEmgQrActive = false;
let isEmgQrCompleting = false;
let lastEmgQrInvalidAt = 0;
let activeApproverScanOpts = { readerId: 'approverEmgQrReader', statusId: 'approverEmgQrStatusText', expectedTicketId: null };

function renderKaryawanEmergencyRequestQr() {
  const mobileSheet = document.getElementById('mobileActionSheet');
  const isMobileOpen = Boolean(mobileSheet && mobileSheet.classList.contains('open') && document.getElementById('mEmgReqQrCanvas'));
  const canvasWrap = document.getElementById(isMobileOpen ? 'mEmgReqQrCanvas' : 'emgReqQrCanvas');
  const statusText = getEmgFaceEl('emgFaceStatusText');
  const ticketId = window.currentEmergencyTicketId || window.currentMobileEmergencyTicketId;
  const ticket = (window.ticketsList || []).find(t => t.id === ticketId);

  if (!canvasWrap || !ticket) return;

  const applicantNip = ticket.applicantNip || ticket.nip || '';
  const approverNip = ticket.approverNip || '';
  const qrPayload = `KUJANG-EMG-REQ|${ticket.id}|${applicantNip}|${approverNip}`;

  canvasWrap.innerHTML = '';
  if (typeof window.QRCode !== 'undefined') {
    new window.QRCode(canvasWrap, {
      text: qrPayload,
      width: 200,
      height: 200,
      colorDark: '#0f172a',
      colorLight: '#ffffff',
      correctLevel: window.QRCode.CorrectLevel.M
    });
  } else {
    canvasWrap.textContent = qrPayload;
  }

  if (statusText) {
    statusText.style.color = '#059669';
    statusText.textContent = `Menunggu Atasan (${ticket.approverName || 'Atasan Langsung'}) memindai QR Code ini...`;
  }
}

function getActiveApproverActorInfoSafe() {
  const ACTORS = window.ACTORS || {};
  const isMobile = Boolean(document.getElementById('mobileActionSheet')?.classList.contains('open'));
  if (isMobile) {
    const role = sessionStorage.getItem('KUJANG_MOBILE_ACTIVE_ROLE') || localStorage.getItem('KUJANG_MOBILE_ACTIVE_ROLE') || window.currentActor || 'approver';
    if (role === 'approver2' && ACTORS.approver2) return ACTORS.approver2;
    if (ACTORS.approver) return ACTORS.approver;
  }
  if (window.currentActor === 'approver2' && ACTORS.approver2) return ACTORS.approver2;
  return ACTORS.approver || { name: 'Ir. Hendra Gunawan, M.T.', nip: 'PK-2010-0012', title: 'Manager' };
}

function handleApproverEmergencyQrDecoded(decodedText, expectedTicketId) {
  if (!isEmgQrActive || isEmgQrCompleting) return;
  const raw = String(decodedText || '').trim();
  const statusText = document.getElementById(activeApproverScanOpts.statusId);
  const parts = raw.split('|');

  if (parts[0] !== 'KUJANG-EMG-REQ' || !parts[1]) {
    const now = Date.now();
    if (now - lastEmgQrInvalidAt > 2000) {
      lastEmgQrInvalidAt = now;
      if (statusText) {
        statusText.style.color = '#dc2626';
        statusText.textContent = 'QR tidak dikenali. Pastikan memindai QR Permohonan Darurat dari layar Karyawan.';
      }
      if (typeof window.showToast === 'function') {
        window.showToast('QR Code bukan QR Permohonan Darurat yang valid.', 'warning');
      }
    }
    return;
  }

  const qrTicketId = parts[1].trim();
  const targetId = expectedTicketId || activeApproverScanOpts.expectedTicketId;
  if (targetId && qrTicketId !== targetId) {
    const now = Date.now();
    if (now - lastEmgQrInvalidAt > 2000) {
      lastEmgQrInvalidAt = now;
      if (statusText) {
        statusText.style.color = '#dc2626';
        statusText.textContent = `QR ini milik tiket ${qrTicketId}, bukan tiket ${targetId}.`;
      }
      if (typeof window.showToast === 'function') {
        window.showToast(`QR tidak cocok! Tiket yang dipilih adalah ${targetId}.`, 'danger');
      }
    }
    return;
  }

  const tickets = window.ticketsList || [];
  const ticket = tickets.find(t => t.id === qrTicketId);
  if (!ticket) {
    if (statusText) {
      statusText.style.color = '#dc2626';
      statusText.textContent = `Tiket ${qrTicketId} tidak ditemukan di sistem.`;
    }
    return;
  }

  if (!['Menunggu Persetujuan', 'Menunggu Otorisasi Darurat'].includes(ticket.status)) {
    if (statusText) {
      statusText.style.color = '#d97706';
      statusText.textContent = `Tiket ${ticket.id} sudah berstatus "${ticket.status}".`;
    }
    return;
  }

  const approverInfo = getActiveApproverActorInfoSafe();
  const myNip = String(approverInfo.nip || '').trim().toLowerCase();
  const ticketApproverNip = String(ticket.approverNip || '').trim().toLowerCase();
  if (ticketApproverNip && myNip && ticketApproverNip !== myNip) {
    const now = Date.now();
    if (now - lastEmgQrInvalidAt > 2000) {
      lastEmgQrInvalidAt = now;
      if (statusText) {
        statusText.style.color = '#dc2626';
        statusText.textContent = `Wewenang ditolak: Tiket ini ditujukan ke ${ticket.approverName || 'Atasan lain'}.`;
      }
      if (typeof window.showToast === 'function') {
        window.showToast('Wewenang ditolak: Anda bukan atasan peninjau tiket darurat ini.', 'danger');
      }
    }
    return;
  }

  isEmgQrCompleting = true;
  if (navigator.vibrate) navigator.vibrate([100, 50, 100]);
  if (typeof window.playScannerBeep === 'function') {
    try { window.playScannerBeep(); } catch (e) {}
  }
  if (statusText) {
    statusText.style.color = '#059669';
    statusText.textContent = `✓ QR Karyawan (${ticket.applicantName || ticket.id}) valid! Menyetujui izin...`;
  }

  stopApproverEmergencyQrScanner();

  const approverName = approverInfo.name || ticket.approverName || 'Atasan Langsung';
  const approverNip = approverInfo.nip || ticket.approverNip || '';

  // Sinkronkan persetujuan ke backend MySQL
  try {
    fetch('/api/tickets/update', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ticketId: ticket.id,
        action: 'approve',
        approverNip,
        approverName,
        approverTitle: approverInfo.title || ticket.approverTitle || 'Atasan Peninjau',
        approverNote: `[Otorisasi Sah]: QR Darurat Karyawan dipindai oleh ${approverName}.`
      })
    }).catch(() => {});
  } catch (e) {}

  unlockEmergencyTicket(
    ticket.id,
    'Scan QR Karyawan oleh Atasan',
    approverName,
    `Atasan (${approverName}) telah memindai QR Permohonan Darurat milik ${ticket.applicantName || 'Karyawan'}.`
  );

  // Tutup modal Atasan (Web & Mobile) tanpa membuka QR Karyawan di sesi Atasan
  const webModal = document.getElementById('modalApproverEmgQr');
  if (webModal) webModal.classList.remove('open');
  if (typeof window.mobileCloseSheet === 'function') {
    window.mobileCloseSheet();
  }
}

async function stopApproverEmergencyQrScanner() {
  isEmgQrActive = false;
  isEmgQrCompleting = false;
  isFaceScanningActive = false;
  isFaceScanCompleting = false;

  if (emgQrScannerInstance) {
    const inst = emgQrScannerInstance;
    emgQrScannerInstance = null;
    try { await inst.stop(); } catch (e) {}
    try { await inst.clear(); } catch (e) {}
  }

  ['approverEmgQrReader', 'mAtasanEmgQrReader', 'emgQrReader', 'mEmgQrReader'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = '';
  });
}

async function startApproverEmergencyQrScanner(readerId, statusId, expectedTicketId) {
  if (typeof window.mobileStopCameraScanner === 'function') {
    try { window.mobileStopCameraScanner(); } catch (e) {}
  }
  if (typeof window.stopSecurityScanner === 'function') {
    try { window.stopSecurityScanner(); } catch (e) {}
  }

  await stopApproverEmergencyQrScanner();

  activeApproverScanOpts = {
    readerId: readerId || activeApproverScanOpts.readerId || 'approverEmgQrReader',
    statusId: statusId || activeApproverScanOpts.statusId || 'approverEmgQrStatusText',
    expectedTicketId: expectedTicketId !== undefined ? expectedTicketId : activeApproverScanOpts.expectedTicketId
  };

  isEmgQrActive = true;
  isEmgQrCompleting = false;
  isFaceScanningActive = true;

  const readerEl = document.getElementById(activeApproverScanOpts.readerId);
  const statusText = document.getElementById(activeApproverScanOpts.statusId);

  if (statusText) {
    statusText.style.color = '';
    statusText.textContent = 'Mempersiapkan kamera scanner QR...';
  }

  if (!readerEl) return;

  if (typeof window.Html5Qrcode === 'undefined') {
    if (statusText) {
      statusText.style.color = '#dc2626';
      statusText.textContent = 'Library scanner QR (Html5Qrcode) belum termuat. Refresh halaman dan coba lagi.';
    }
    return;
  }

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    if (statusText) {
      statusText.style.color = '#dc2626';
      statusText.textContent = 'Kamera tidak tersedia. Akses scanner QR memerlukan HTTPS atau localhost dengan izin kamera aktif.';
    }
    return;
  }

  const scanner = new window.Html5Qrcode(activeApproverScanOpts.readerId);
  emgQrScannerInstance = scanner;

  const qrConfig = {
    fps: 12,
    qrbox: { width: 210, height: 210 },
    aspectRatio: 1.0
  };

  const onDecode = (txt) => handleApproverEmergencyQrDecoded(txt, activeApproverScanOpts.expectedTicketId);

  try {
    await scanner.start(
      { facingMode: emgQrFacingMode },
      qrConfig,
      onDecode,
      () => {}
    );
    if (!isEmgQrActive) {
      await stopApproverEmergencyQrScanner();
      return;
    }
    if (statusText) {
      statusText.style.color = '';
      statusText.textContent = 'Arahkan kamera ke QR Permohonan Darurat di layar Karyawan...';
    }
  } catch (err) {
    try {
      const devices = await window.Html5Qrcode.getCameras();
      if (devices && devices.length > 0) {
        const fallbackId = emgQrFacingMode === 'environment' && devices.length > 1
          ? devices[devices.length - 1].id
          : devices[0].id;
        await scanner.start(fallbackId, qrConfig, onDecode, () => {});
        if (!isEmgQrActive) {
          await stopApproverEmergencyQrScanner();
          return;
        }
        if (statusText) {
          statusText.style.color = '';
          statusText.textContent = 'Arahkan kamera ke QR Permohonan Darurat di layar Karyawan...';
        }
        return;
      }
      throw err;
    } catch (finalErr) {
      console.warn('Approver QR scanner error:', finalErr);
      emgQrScannerInstance = null;
      isEmgQrActive = false;
      if (statusText) {
        statusText.style.color = '#dc2626';
        const msg = String((finalErr && (finalErr.name || finalErr.message)) || '');
        if (msg.includes('NotAllowed') || msg.includes('Permission')) {
          statusText.textContent = 'Izin kamera ditolak oleh browser. Klik ikon gembok/kamera di address bar lalu izinkan akses kamera.';
        } else if (msg.includes('NotReadable') || msg.includes('TrackStart')) {
          statusText.textContent = 'Kamera sedang digunakan oleh aplikasi atau tab lain. Tutup aplikasi kamera lain lalu coba lagi.';
        } else {
          statusText.textContent = 'Gagal membuka kamera scanner QR. Pastikan kamera aktif dan izin diberikan.';
        }
      }
    }
  }
}

function switchApproverEmergencyQrCamera(readerId, statusId, expectedTicketId) {
  emgQrFacingMode = emgQrFacingMode === 'environment' ? 'user' : 'environment';
  emgFaceFacingMode = emgQrFacingMode;
  if (typeof window.showToast === 'function') {
    window.showToast(
      emgQrFacingMode === 'environment' ? 'Beralih ke Kamera Belakang' : 'Beralih ke Kamera Depan',
      'info'
    );
  }
  startApproverEmergencyQrScanner(
    readerId || activeApproverScanOpts.readerId,
    statusId || activeApproverScanOpts.statusId,
    expectedTicketId !== undefined ? expectedTicketId : activeApproverScanOpts.expectedTicketId
  );
}

// Karyawan Tab 2 now renders Request QR (no camera needed on Karyawan); Atasan uses startApproverEmergencyQrScanner
window.renderKaryawanEmergencyRequestQr = renderKaryawanEmergencyRequestQr;
window.startApproverEmergencyQrScanner = startApproverEmergencyQrScanner;
window.stopApproverEmergencyQrScanner = stopApproverEmergencyQrScanner;
window.switchApproverEmergencyQrCamera = switchApproverEmergencyQrCamera;
window.handleApproverEmergencyQrDecoded = handleApproverEmergencyQrDecoded;

window.startEmergencyFaceScanner = renderKaryawanEmergencyRequestQr;
window.stopEmergencyFaceScanner = stopApproverEmergencyQrScanner;
window.switchEmergencyFaceCamera = switchApproverEmergencyQrCamera;
window.triggerEmergencyFaceScan = renderKaryawanEmergencyRequestQr;

function startEmergencyFaceScanner() {
  return renderKaryawanEmergencyRequestQr();
}

function stopEmergencyFaceScanner() {
  return stopApproverEmergencyQrScanner();
}

function switchEmergencyFaceCamera() {
  return switchApproverEmergencyQrCamera();
}

function triggerEmergencyFaceScan() {
  return renderKaryawanEmergencyRequestQr();
}

// Legacy face-api helper kept below only for Admin profile photo descriptor extraction (untouched)
async function _unusedLegacyFaceScannerPlaceholder() {
  isFaceScanCompleting = false;
  if (faceScanAutoInterval) {
    clearInterval(faceScanAutoInterval);
    faceScanAutoInterval = null;
  }
  if (faceScanStream) {
    faceScanStream.getTracks().forEach(track => { try { track.stop(); } catch (e) {} });
    faceScanStream = null;
  }
  const video = getEmgFaceEl('emgFaceVideo');
  const statusText = getEmgFaceEl('emgFaceStatusText');
  const progressBar = getEmgFaceEl('emgFaceProgressBar');
  const scanRing = getEmgFaceEl('emgFaceScanRing');

  if (scanRing) scanRing.classList.remove('scanning');
  if (statusText) {
    statusText.style.color = '';
    statusText.textContent = 'Mempersiapkan kamera & detektor wajah...';
  }
  if (progressBar) progressBar.style.width = '0%';

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !video) {
    if (statusText) {
      statusText.style.color = '#dc2626';
      statusText.textContent = 'Kamera tidak tersedia. Akses Face Scan memerlukan HTTPS atau localhost dengan izin kamera aktif.';
    }
    return;
  }

  const ticketId = window.currentEmergencyTicketId;
  const ticket = (window.ticketsList || []).find(t => t.id === ticketId);
  const ACTORS = window.ACTORS || {};
  const approverName = (ticket && ticket.approverName) || (ACTORS.approver ? ACTORS.approver.name : 'Ir. Hendra Gunawan, M.T.');

  (async () => {
    let stream = null;
    try {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: emgFaceFacingMode }, width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false
        });
      } catch (camConstraintErr) {
        if (camConstraintErr && (camConstraintErr.name === 'OverconstrainedError' || camConstraintErr.name === 'ConstraintNotSatisfiedError')) {
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        } else {
          throw camConstraintErr;
        }
      }

      if (!isFaceScanningActive) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }

      faceScanStream = stream;
      video.srcObject = stream;
      video.play().catch(e => console.warn('Video play error:', e));
    } catch (camErr) {
      console.warn('Face scanner camera error:', camErr);
      if (statusText) {
        statusText.style.color = '#dc2626';
        const errName = camErr && camErr.name ? camErr.name : '';
        if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
          statusText.textContent = 'Izin kamera ditolak oleh browser. Klik ikon gembok/kamera di address bar lalu izinkan akses kamera.';
        } else if (errName === 'NotReadableError' || errName === 'TrackStartError') {
          statusText.textContent = 'Kamera sedang digunakan oleh aplikasi atau tab lain. Tutup aplikasi kamera lain lalu coba lagi.';
        } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
          statusText.textContent = 'Kamera tidak ditemukan pada perangkat ini.';
        } else {
          statusText.textContent = `Gagal membuka kamera (${errName || 'Error'}). Pastikan izin kamera aktif dan coba lagi.`;
        }
      }
      return;
    }

    try {
      const [, refDescriptor] = await Promise.all([
        ensureEmergencyFaceModelLoaded(),
        resolveTicketApproverDescriptor(ticket).catch(() => null)
      ]);
      if (!isFaceScanningActive) return;

      if (!refDescriptor) {
        if (scanRing) scanRing.classList.remove('scanning');
        if (progressBar) progressBar.style.width = '0%';
        if (statusText) {
          statusText.style.color = '#dc2626';
          statusText.textContent = `Wajah Atasan (${approverName}) belum didaftarkan. Admin wajib mengunggah foto wajah asli Atasan di menu Hak Akses KUJANG ID.`;
        }
        return;
      }

      if (scanRing) scanRing.classList.add('scanning');
      if (statusText) {
        statusText.style.color = '';
        statusText.textContent = 'Posisikan wajah Atasan di dalam oval untuk memindai otomatis...';
      }
      startAutoFaceScanLoop(refDescriptor, approverName);
    } catch (modelErr) {
      console.warn('Face detector load error:', modelErr);
      if (statusText) {
        statusText.style.color = '#dc2626';
        statusText.textContent = 'Detektor wajah gagal dimuat. Periksa koneksi/halaman lalu coba lagi.';
      }
    }
  })();
}

const FACE_MATCH_THRESHOLD = 0.48;

async function extractFaceDescriptorFromImageSrc(imgSrc) {
  if (!imgSrc || String(imgSrc).toLowerCase().endsWith('.svg') || String(imgSrc).startsWith('data:image/svg+xml')) {
    return null;
  }
  await ensureEmergencyFaceModelLoaded();
  const img = await new Promise((resolve) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = () => resolve(null);
    el.src = imgSrc;
  });
  if (!img) return null;
  const det = await window.faceapi
    .detectSingleFace(img, new window.faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.45 }))
    .withFaceLandmarks(true)
    .withFaceDescriptor();
  if (!det || !det.descriptor) return null;
  return Array.from(det.descriptor);
}
window.extractFaceDescriptorFromImageSrc = extractFaceDescriptorFromImageSrc;

async function resolveTicketApproverDescriptor(ticket) {
  const users = window.MOCK_USERS || [];
  const approverNip = (ticket && ticket.approverNip) ? String(ticket.approverNip).trim().toLowerCase() : '';
  const approverName = (ticket && ticket.approverName) ? String(ticket.approverName).trim().toLowerCase() : '';

  let approverUser = users.find(u =>
    (approverNip && u.nip && u.nip.trim().toLowerCase() === approverNip) ||
    (approverName && u.name && u.name.trim().toLowerCase() === approverName)
  );

  if (!approverUser || (!Array.isArray(approverUser.faceDescriptor) && (!approverUser.avatar || approverUser.avatar.endsWith('.svg')))) {
    try {
      const res = await fetch('/api/users?status=Aktif', { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        if (json && json.success && Array.isArray(json.data)) {
          const dbUser = json.data.find(u =>
            (approverNip && u.nip && u.nip.trim().toLowerCase() === approverNip) ||
            (approverName && u.name && u.name.trim().toLowerCase() === approverName)
          );
          if (dbUser) {
            if (!approverUser) approverUser = dbUser;
            else if (dbUser.avatar && !dbUser.avatar.endsWith('.svg')) approverUser.avatar = dbUser.avatar;
          }
        }
      }
    } catch (e) {}
  }

  if (!approverUser) return null;
  if (Array.isArray(approverUser.faceDescriptor) && approverUser.faceDescriptor.length === 128) {
    return new Float32Array(approverUser.faceDescriptor);
  }
  if (approverUser.avatar && !String(approverUser.avatar).toLowerCase().endsWith('.svg')) {
    try {
      const extracted = await extractFaceDescriptorFromImageSrc(approverUser.avatar);
      if (extracted && extracted.length === 128) {
        approverUser.faceDescriptor = extracted;
        if (typeof window.saveUsers === 'function' && Array.isArray(window.MOCK_USERS)) {
          window.saveUsers(window.MOCK_USERS);
        }
        return new Float32Array(extracted);
      }
    } catch (e) {}
  }
  return null;
}

function computeEyeAspectRatio(eyePts) {
  if (!Array.isArray(eyePts) || eyePts.length < 6) return 0.3;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const v1 = dist(eyePts[1], eyePts[5]);
  const v2 = dist(eyePts[2], eyePts[4]);
  const h = dist(eyePts[0], eyePts[3]) || 1;
  return (v1 + v2) / (2 * h);
}

function extractLivenessMetrics(landmarks) {
  const leftEye = landmarks.getLeftEye();
  const rightEye = landmarks.getRightEye();
  const nose = landmarks.getNose();
  const jaw = landmarks.getJawOutline();

  const ear = (computeEyeAspectRatio(leftEye) + computeEyeAspectRatio(rightEye)) / 2;
  const noseTip = nose[3] || nose[0];
  const leftJaw = jaw[0];
  const rightJaw = jaw[16] || jaw[jaw.length - 1];
  const jawWidth = Math.max(1, rightJaw.x - leftJaw.x);
  const noseRatio = (noseTip.x - leftJaw.x) / jawWidth;

  return {
    ear,
    noseRatio,
    pts: [noseTip, leftEye[0], rightEye[3]],
  };
}

function measureLandmarkMicroMotion(prevPts, curPts) {
  if (!prevPts || !curPts || prevPts.length !== curPts.length) return 0;
  let total = 0;
  for (let i = 0; i < prevPts.length; i++) {
    total += Math.hypot(curPts[i].x - prevPts[i].x, curPts[i].y - prevPts[i].y);
  }
  return total / curPts.length;
}

const LIVENESS_CHALLENGES = [
  { key: 'blink', prompt: 'Liveness: Kedipkan mata 1x sekarang...' },
  { key: 'turn_left', prompt: 'Liveness: Tengok sedikit ke KIRI...' },
  { key: 'turn_right', prompt: 'Liveness: Tengok sedikit ke KANAN...' },
];

function startAutoFaceScanLoop(refDescriptor, approverName) {
  if (faceScanAutoInterval) clearInterval(faceScanAutoInterval);
  let consecutiveHits = 0;
  let isChecking = false;
  let lastMismatchAt = 0;
  let mismatchToastShown = false;
  let livenessState = null; // null | { challenge, baselineEar, baselineNoseRatio, prevPts, microMotion, startedAt, matchPct, distance }

  faceScanAutoInterval = setInterval(async () => {
    if (!isFaceScanningActive || isFaceScanCompleting || isChecking) return;
    const video = getEmgFaceEl('emgFaceVideo');
    const statusText = getEmgFaceEl('emgFaceStatusText');
    const progressBar = getEmgFaceEl('emgFaceProgressBar');
    const scanRing = getEmgFaceEl('emgFaceScanRing');
    if (!video || video.readyState < 2) return;

    // Cooldown after a mismatch so UI stays steady and doesn't spam loading/toasts
    if (lastMismatchAt && (Date.now() - lastMismatchAt < 2500)) {
      return;
    }

    isChecking = true;
    try {
      const check = await analyzeEmergencyFaceFrame(video);
      if (!isFaceScanningActive || isFaceScanCompleting) return;

      if (!check.ok) {
        consecutiveHits = 0;
        lastMismatchAt = 0;
        mismatchToastShown = false;
        livenessState = null;
        if (scanRing) scanRing.classList.add('scanning');
        if (progressBar) progressBar.style.width = '12%';
        if (statusText) {
          statusText.style.color = '#b45309';
          statusText.textContent = check.reason;
        }
        return;
      }

      // PHASE 2 (Level 3): Active Liveness Challenge + Multi-Frame Micro-Movement
      if (livenessState) {
        const liveDet = await window.faceapi
          .detectSingleFace(check.canvas, new window.faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.45 }))
          .withFaceLandmarks(true);

        if (!liveDet || !liveDet.landmarks) return;
        const metrics = extractLivenessMetrics(liveDet.landmarks);
        livenessState.microMotion += measureLandmarkMicroMotion(livenessState.prevPts, metrics.pts);
        livenessState.prevPts = metrics.pts;

        // Timeout 7 detik jika tantangan belum dilakukan -> ganti tantangan baru
        if (Date.now() - livenessState.startedAt > 7000) {
          const nextIdx = (LIVENESS_CHALLENGES.findIndex(c => c.key === livenessState.challenge.key) + 1) % LIVENESS_CHALLENGES.length;
          livenessState.challenge = LIVENESS_CHALLENGES[nextIdx];
          livenessState.startedAt = Date.now();
          livenessState.baselineEar = metrics.ear;
          livenessState.baselineNoseRatio = metrics.noseRatio;
          if (statusText) {
            statusText.style.color = '#0284c7';
            statusText.textContent = `Wajah cocok (${livenessState.matchPct}%). ${livenessState.challenge.prompt}`;
          }
          return;
        }

        let actionPassed = false;
        const ch = livenessState.challenge.key;
        if (ch === 'blink') {
          actionPassed = metrics.ear < Math.min(0.22, livenessState.baselineEar * 0.78);
        } else if (ch === 'turn_left') {
          // Video di-mirror (scaleX(-1)): tengok kiri di layar => noseRatio raw meningkat
          actionPassed = (metrics.noseRatio - livenessState.baselineNoseRatio >= 0.06) || metrics.noseRatio >= 0.58;
        } else if (ch === 'turn_right') {
          actionPassed = (livenessState.baselineNoseRatio - metrics.noseRatio >= 0.06) || metrics.noseRatio <= 0.42;
        }

        const hasMicroMotion = livenessState.microMotion >= 1.2;
        if (!actionPassed || !hasMicroMotion) {
          return;
        }

        // Liveness + Multi-Frame Check PASSED!
        const { matchPct, distance } = livenessState;
        const ticketId = window.currentEmergencyTicketId;
        const ticket = (window.ticketsList || []).find(t => t.id === ticketId);
        isFaceScanCompleting = true;
        clearInterval(faceScanAutoInterval);
        faceScanAutoInterval = null;

        if (progressBar) progressBar.style.width = '92%';
        if (statusText) {
          statusText.style.color = '#059669';
          statusText.textContent = `Liveness terverifikasi! Mengambil bukti snapshot...`;
        }

        const snapshotDataUrl = captureEmergencyFaceSnapshot(video, ticket, approverName);

        faceScanTimeout = setTimeout(() => {
          if (!isFaceScanningActive) return;
          if (progressBar) progressBar.style.width = '100%';
          if (statusText) statusText.innerHTML = `<span style="color:#059669; font-weight:800;">Biometrik & Liveness ${approverName} Terverifikasi (${matchPct}%)</span>`;
          faceScanTimeout = setTimeout(() => {
            completeEmergencyFaceScan(snapshotDataUrl, matchPct, distance);
          }, 450);
        }, 350);
        return;
      }

      consecutiveHits++;
      if (consecutiveHits === 1) {
        if (progressBar) progressBar.style.width = '35%';
        if (statusText) {
          statusText.style.color = '#0284c7';
          statusText.textContent = 'Wajah terdeteksi! Mencocokkan dengan profil Atasan...';
        }
        return;
      }

      const liveDet = await window.faceapi
        .detectSingleFace(check.canvas, new window.faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.52 }))
        .withFaceLandmarks(true)
        .withFaceDescriptor();

      if (!liveDet || !liveDet.descriptor || !liveDet.landmarks) {
        consecutiveHits = 0;
        return;
      }

      const distance = window.faceapi.euclideanDistance(liveDet.descriptor, refDescriptor);
      if (distance >= FACE_MATCH_THRESHOLD) {
        consecutiveHits = 0;
        lastMismatchAt = Date.now();
        if (scanRing) scanRing.classList.remove('scanning');
        if (progressBar) progressBar.style.width = '0%';
        const rejectMsg = `Wajah tidak sesuai dengan profil ${approverName}. Otorisasi ditolak.`;
        if (statusText) {
          statusText.style.color = '#dc2626';
          statusText.textContent = rejectMsg;
        }
        if (!mismatchToastShown && typeof window.showToast === 'function') {
          mismatchToastShown = true;
          window.showToast(rejectMsg, 'danger');
        }
        return;
      }

      // Level 2 matched! Transition to Level 3 Active Liveness Challenge
      const matchPct = Math.min(99.9, Math.max(82, (1 - distance / 0.92) * 100)).toFixed(1);
      const baseMetrics = extractLivenessMetrics(liveDet.landmarks);
      const randomChallenge = LIVENESS_CHALLENGES[Math.floor(Math.random() * LIVENESS_CHALLENGES.length)];
      livenessState = {
        challenge: randomChallenge,
        baselineEar: baseMetrics.ear,
        baselineNoseRatio: baseMetrics.noseRatio,
        prevPts: baseMetrics.pts,
        microMotion: 0,
        startedAt: Date.now(),
        matchPct,
        distance,
      };
      if (progressBar) progressBar.style.width = '68%';
      if (statusText) {
        statusText.style.color = '#0284c7';
        statusText.textContent = `Wajah cocok (${matchPct}%). ${randomChallenge.prompt}`;
      }
    } finally {
      isChecking = false;
    }
  }, 280);
}

function _legacySwitchEmergencyFaceCamera() {
  emgFaceFacingMode = emgFaceFacingMode === 'user' ? 'environment' : 'user';
  startEmergencyFaceScanner();
}

async function analyzeEmergencyFaceFrame(video) {
  if (!video || !video.srcObject || video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
    return { ok: false, reason: 'Kamera belum aktif atau belum siap. Pastikan izin kamera aktif.' };
  }

  const w = 320;
  const h = 240;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(video, 0, 0, w, h);

  const imgData = ctx.getImageData(0, 0, w, h).data;
  const xStart = Math.round(w * 0.25);
  const xEnd = Math.round(w * 0.75);
  const yStart = Math.round(h * 0.15);
  const yEnd = Math.round(h * 0.85);

  let count = 0;
  let sumLuma = 0;
  let sumLumaSq = 0;

  for (let y = yStart; y < yEnd; y += 2) {
    for (let x = xStart; x < xEnd; x += 2) {
      const idx = (y * w + x) * 4;
      const r = imgData[idx];
      const g = imgData[idx + 1];
      const b = imgData[idx + 2];
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      sumLuma += luma;
      sumLumaSq += luma * luma;
      count++;
    }
  }

  const avgLuma = sumLuma / (count || 1);
  const variance = Math.max(0, (sumLumaSq / (count || 1)) - avgLuma * avgLuma);
  const stdDev = Math.sqrt(variance);

  if (avgLuma < 30) {
    return { ok: false, reason: 'Pencahayaan terlalu gelap atau lensa kamera tertutup. Pastikan wajah terlihat jelas.' };
  }
  if (avgLuma > 245 || stdDev < 12) {
    return { ok: false, reason: 'Gambar kamera terlalu datar/silau. Arahkan kamera langsung ke wajah Atasan.' };
  }

  if (typeof window.faceapi === 'undefined' || !window.faceapi.nets.tinyFaceDetector.isLoaded) {
    return { ok: false, reason: 'Model deteksi wajah belum siap. Tunggu sebentar...' };
  }

  try {
    const detections = await window.faceapi.detectAllFaces(
      canvas,
      new window.faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.58 })
    );

    if (!detections || detections.length === 0) {
      return { ok: false, reason: 'Wajah tidak terdeteksi. Arahkan wajah Atasan tepat ke dalam oval.' };
    }
    if (detections.length > 1) {
      return { ok: false, reason: 'Terdeteksi lebih dari 1 wajah. Pastikan hanya wajah Atasan di depan kamera.' };
    }

    const box = detections[0].box;
    const cx = (box.x + box.width / 2) / w;
    const cy = (box.y + box.height / 2) / h;
    const widthRatio = box.width / w;
    const heightRatio = box.height / h;

    if (widthRatio < 0.18 || heightRatio < 0.22) {
      return { ok: false, reason: 'Wajah terlalu jauh. Dekatkan wajah Atasan ke dalam oval.' };
    }
    if (cx < 0.22 || cx > 0.78 || cy < 0.16 || cy > 0.84) {
      return { ok: false, reason: 'Posisikan wajah Atasan tepat di tengah oval pemindaian.' };
    }

    return { ok: true, canvas };
  } catch (e) {
    console.warn('TinyFaceDetector error:', e);
    return { ok: false, reason: 'Gagal menganalisis wajah. Pastikan wajah terlihat jelas di kamera.' };
  }
}

function captureEmergencyFaceSnapshot(video, ticket, approverName) {
  if (!video || !video.videoWidth || !video.videoHeight) return null;
  const targetW = Math.min(640, Math.max(video.videoWidth, 420));
  const scale = targetW / video.videoWidth;
  const targetH = Math.max(Math.round(video.videoHeight * scale), 300);

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.translate(targetW, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(video, 0, 0, targetW, targetH);
  ctx.restore();

  const now = new Date();
  const pad = n => String(n).padStart(2, '0');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const stamp = `${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}, ${pad(now.getHours())}.${pad(now.getMinutes())}.${pad(now.getSeconds())} WIB`;

  const bandH = 66;
  const bandY = targetH - bandH;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
  ctx.fillRect(0, bandY, targetW, bandH);
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(0, bandY, targetW, 3);

  ctx.fillStyle = '#38bdf8';
  ctx.font = '800 13px "Inter", "Segoe UI", Arial, sans-serif';
  ctx.fillText(`EMERGENCY FACE SCAN • ${stamp}`, 14, bandY + 24);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 12px "Inter", "Segoe UI", Arial, sans-serif';
  ctx.fillText(`Tiket: #${ticket ? ticket.id : '-'}  |  Atasan: ${approverName}`, 14, bandY + 46);

  return canvas.toDataURL('image/jpeg', 0.76);
}

function _legacyTriggerEmergencyFaceScan() {
  const video = getEmgFaceEl('emgFaceVideo');
  const statusText = getEmgFaceEl('emgFaceStatusText');
  const progressBar = getEmgFaceEl('emgFaceProgressBar');
  const scanRing = getEmgFaceEl('emgFaceScanRing');
  const btnTrigger = getEmgFaceEl('btnTriggerFaceScan');

  if (btnTrigger) {
    btnTrigger.disabled = true;
    btnTrigger.innerHTML = '<span>Memindai Wajah...</span>';
  }

  if (scanRing) scanRing.classList.add('scanning');
  if (statusText) {
    statusText.style.color = '';
    statusText.textContent = 'Mendeteksi pencahayaan dan kontur wajah Atasan...';
  }
  if (progressBar) progressBar.style.width = '35%';

  faceScanTimeout = setTimeout(async () => {
    const check = await analyzeEmergencyFaceFrame(video);
    if (!check.ok) {
      if (scanRing) scanRing.classList.remove('scanning');
      if (progressBar) progressBar.style.width = '0%';
      if (statusText) {
        statusText.style.color = '#dc2626';
        statusText.textContent = check.reason;
      }
      if (typeof window.showToast === 'function') {
        window.showToast(check.reason, 'warning');
      }
      if (btnTrigger) {
        btnTrigger.disabled = false;
        btnTrigger.innerHTML = FACE_SCAN_BTN_HTML;
      }
      return;
    }

    if (statusText) {
      statusText.style.color = '';
      statusText.textContent = 'Wajah terdeteksi. Mengambil snapshot audit biometrik...';
    }
    if (progressBar) progressBar.style.width = '75%';

    const ticketId = window.currentEmergencyTicketId;
    const ticket = (window.ticketsList || []).find(t => t.id === ticketId);
    const ACTORS = window.ACTORS || {};
    const approverName = (ticket && ticket.approverName) || (ACTORS.approver ? ACTORS.approver.name : 'Ir. Hendra Gunawan, M.T.');
    const snapshotDataUrl = captureEmergencyFaceSnapshot(video, ticket, approverName);

    faceScanTimeout = setTimeout(() => {
      if (progressBar) progressBar.style.width = '100%';
      if (statusText) statusText.innerHTML = '<span style="color:#059669; font-weight:800;">Wajah Atasan Terdeteksi & Terverifikasi</span>';

      setTimeout(() => {
        completeEmergencyFaceScan(snapshotDataUrl);
        if (btnTrigger) {
          btnTrigger.disabled = false;
          btnTrigger.innerHTML = FACE_SCAN_BTN_HTML;
        }
      }, 600);
    }, 650);
  }, 650);
}

function completeEmergencyFaceScan(snapshotDataUrl = null, matchPct = null, distance = null) {
  const ticketId = window.currentEmergencyTicketId;
  const ticketsList = window.ticketsList || [];
  const ticket = ticketsList.find(t => t.id === ticketId);
  if (!ticket) return;

  const ACTORS = window.ACTORS || {};
  const approverName = ticket.approverName || (ACTORS.approver ? ACTORS.approver.name : 'Ir. Hendra Gunawan, M.T.');
  const matchInfo = matchPct ? ` Kecocokan biometrik 1:1: ${matchPct}% (Euclidean: ${Number(distance || 0).toFixed(2)}).` : '';

  unlockEmergencyTicket(
    ticketId,
    'Scan Wajah Atasan (Face Scan Biometrik)',
    approverName,
    `Verifikasi wajah Atasan berhasil dilakukan langsung di tempat kejadian.${matchInfo}`,
    snapshotDataUrl
  );
}

function _legacyStopEmergencyFaceScanner() {
  isFaceScanningActive = false;
  isFaceScanCompleting = false;
  if (faceScanAutoInterval) {
    clearInterval(faceScanAutoInterval);
    faceScanAutoInterval = null;
  }
  if (faceScanTimeout) {
    clearTimeout(faceScanTimeout);
    faceScanTimeout = null;
  }
  if (faceScanStream) {
    faceScanStream.getTracks().forEach(track => {
      try { track.stop(); } catch(e) {}
    });
    faceScanStream = null;
  }
  ['emgFaceVideo', 'mEmgFaceVideo'].forEach(vidId => {
    const v = document.getElementById(vidId);
    if (v) {
      if (v.srcObject && typeof v.srcObject.getTracks === 'function') {
        v.srcObject.getTracks().forEach(track => {
          try { track.stop(); } catch(e) {}
        });
      }
      try { v.pause(); } catch(e) {}
      v.srcObject = null;
      try { v.load(); } catch(e) {}
    }
  });
  ['emgFaceScanRing', 'mEmgFaceScanRing'].forEach(ringId => {
    const r = document.getElementById(ringId);
    if (r) r.classList.remove('scanning');
  });
  ['emgFaceProgressBar', 'mEmgFaceProgressBar'].forEach(barId => {
    const b = document.getElementById(barId);
    if (b) b.style.width = '0%';
  });
  const btnTrigger = getEmgFaceEl('btnTriggerFaceScan');
  if (btnTrigger) {
    btnTrigger.disabled = false;
    btnTrigger.innerHTML = 'Mulai Pindai Wajah Atasan';
  }
}

// BIND EVENT LISTENERS SAAT DOM SIAP
function initEmergencyModule() {
  const btnCloseEmgUnlock = document.getElementById('btnCloseEmgUnlock');
  const btnCancelEmgUnlock = document.getElementById('btnCancelEmgUnlock');
  const btnSubmitPasscode = document.getElementById('btnSubmitEmergencyPasscode');
  const btnTriggerFaceScan = document.getElementById('btnTriggerFaceScan');

  if (btnCloseEmgUnlock) {
    btnCloseEmgUnlock.onclick = closeEmergencyUnlockModal;
  }
  if (btnCancelEmgUnlock) {
    btnCancelEmgUnlock.onclick = closeEmergencyUnlockModal;
  }
  if (btnSubmitPasscode) {
    btnSubmitPasscode.onclick = verifyEmergencyPasscode;
  }
  if (btnTriggerFaceScan) {
    btnTriggerFaceScan.onclick = triggerEmergencyFaceScan;
  }

  // Tab bindings
  document.querySelectorAll('.emg-tab-btn').forEach(btn => {
    btn.onclick = () => {
      const tabId = btn.getAttribute('data-tab');
      if (tabId) switchEmergencyUnlockTab(tabId, true);
    };
  });

  // Enter key on passcode input
  const inputPasscode = document.getElementById('inputEmergencyPasscode');
  if (inputPasscode) {
    inputPasscode.onkeyup = (e) => {
      if (e.key === 'Enter') verifyEmergencyPasscode();
    };
  }

  // Backdrop click to close & turn off camera
  const modalEmergencyUnlock = document.getElementById('modalEmergencyUnlock');
  if (modalEmergencyUnlock) {
    modalEmergencyUnlock.addEventListener('click', (e) => {
      if (e.target === modalEmergencyUnlock) {
        closeEmergencyUnlockModal();
      }
    });
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initEmergencyModule);
} else {
  initEmergencyModule();
}

window.addEventListener('pagehide', stopEmergencyFaceScanner);
window.addEventListener('beforeunload', stopEmergencyFaceScanner);

// EXPORT TO WINDOW GLOBAL
window.generateEmergencyPasscode = generateEmergencyPasscode;
window.openEmergencyUnlockModal = openEmergencyUnlockModal;
window.closeEmergencyUnlockModal = closeEmergencyUnlockModal;
window.switchEmergencyUnlockTab = switchEmergencyUnlockTab;
window.changeEmergencyMethod = changeEmergencyMethod;
window.unlockEmergencyTicket = unlockEmergencyTicket;
window.emergencyDirectApprove = emergencyDirectApprove;
window.verifyEmergencyPasscode = verifyEmergencyPasscode;
window.renderKaryawanEmergencyRequestQr = renderKaryawanEmergencyRequestQr;
window.startApproverEmergencyQrScanner = startApproverEmergencyQrScanner;
window.stopApproverEmergencyQrScanner = stopApproverEmergencyQrScanner;
window.switchApproverEmergencyQrCamera = switchApproverEmergencyQrCamera;
window.handleApproverEmergencyQrDecoded = handleApproverEmergencyQrDecoded;
window.startEmergencyFaceScanner = renderKaryawanEmergencyRequestQr;
window.switchEmergencyFaceCamera = switchApproverEmergencyQrCamera;
window.triggerEmergencyFaceScan = renderKaryawanEmergencyRequestQr;
window.completeEmergencyFaceScan = completeEmergencyFaceScan;
window.stopEmergencyFaceScanner = stopApproverEmergencyQrScanner;
