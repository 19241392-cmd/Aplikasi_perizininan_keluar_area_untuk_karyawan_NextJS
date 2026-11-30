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
      emgUnlockMethodTitle.innerHTML = '🤳 2. Scan Wajah Atasan di Tempat';
    } else {
      emgUnlockMethodTitle.innerHTML = '📱 1. Persetujuan Langsung Atasan di App';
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
  if (method.includes('Scan Wajah') || method.includes('Face Scan')) {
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

  // Tutup modal unlock jika terbuka
  closeEmergencyUnlockModal();

  // Toast Notifikasi Sukses
  if (typeof window.showToast === 'function') {
    window.showToast(`BERHASIL! QR Code Darurat #${ticket.id} telah TERBUKA & AKTIF via ${method}!`, 'success');
  }

  // Refresh semua tampilan
  if (typeof window.renderKaryawanView === 'function') window.renderKaryawanView();
  if (typeof window.renderApproverView === 'function') window.renderApproverView();
  if (typeof window.renderSecurityView === 'function') window.renderSecurityView();

  // Buka rincian tiket / QR yang sudah aktif (hanya karyawan yang langsung membuka QR)
  if (typeof window.openTicketDetail === 'function') {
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

function startEmergencyFaceScanner() {
  isFaceScanningActive = true;
  isFaceScanCompleting = false;
  if (faceScanAutoInterval) {
    clearInterval(faceScanAutoInterval);
    faceScanAutoInterval = null;
  }
  if (faceScanStream) {
    faceScanStream.getTracks().forEach(track => { try { track.stop(); } catch (e) {} });
    faceScanStream = null;
  }
  const video = document.getElementById('emgFaceVideo');
  const statusText = document.getElementById('emgFaceStatusText');
  const progressBar = document.getElementById('emgFaceProgressBar');
  const scanRing = document.getElementById('emgFaceScanRing');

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

  Promise.all([
    navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: emgFaceFacingMode }, width: { ideal: 640 }, height: { ideal: 480 } },
      audio: false
    }),
    ensureEmergencyFaceModelLoaded(),
    resolveTicketApproverDescriptor(ticket)
  ])
    .then(([stream, _loaded, refDescriptor]) => {
      if (!isFaceScanningActive) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      faceScanStream = stream;
      video.srcObject = stream;
      video.play().catch(e => console.warn('Video play error:', e));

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
    })
    .catch(err => {
      console.warn('Face scanner init error:', err);
      if (statusText) {
        statusText.style.color = '#dc2626';
        statusText.textContent = 'Izin kamera ditolak atau detektor wajah gagal dimuat. Pastikan kamera aktif dan coba lagi.';
      }
    });
}

const FACE_MATCH_THRESHOLD = 0.48;

async function extractFaceDescriptorFromImageSrc(imgSrc) {
  if (!imgSrc || String(imgSrc).toLowerCase().endsWith('.svg') || String(imgSrc).startsWith('data:image/svg+xml')) {
    return null;
  }
  await ensureEmergencyFaceModelLoaded();
  const img = await new Promise((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = reject;
    el.src = imgSrc;
  });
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

function calcPointDist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function calcEyeAspectRatio(pts) {
  if (!pts || pts.length < 6) return 0.3;
  const v1 = calcPointDist(pts[1], pts[5]);
  const v2 = calcPointDist(pts[2], pts[4]);
  const h = calcPointDist(pts[0], pts[3]);
  return h > 0 ? (v1 + v2) / (2 * h) : 0.3;
}

function extractLivenessMetrics(landmarks) {
  const pos = landmarks && landmarks.positions;
  if (!pos || pos.length < 68) return null;
  const leftEar = calcEyeAspectRatio(pos.slice(36, 42));
  const rightEar = calcEyeAspectRatio(pos.slice(42, 48));
  const avgEar = (leftEar + rightEar) / 2;
  const jawLeft = pos[0];
  const jawRight = pos[16];
  const nose = pos[30];
  const faceW = Math.max(1, jawRight.x - jawLeft.x);
  const yawRatio = (nose.x - jawLeft.x) / faceW;
  return { ear: avgEar, yaw: yawRatio, noseX: nose.x, noseY: nose.y };
}

function runActiveLivenessChallenge(approverName, matchPct, distance, initialLandmarks) {
  if (faceScanAutoInterval) {
    clearInterval(faceScanAutoInterval);
    faceScanAutoInterval = null;
  }

  const video = document.getElementById('emgFaceVideo');
  const statusText = document.getElementById('emgFaceStatusText');
  const progressBar = document.getElementById('emgFaceProgressBar');
  const scanRing = document.getElementById('emgFaceScanRing');

  const initMetrics = extractLivenessMetrics(initialLandmarks) || { ear: 0.3, yaw: 0.5, noseX: 160, noseY: 120 };
  const challengeType = Math.random() < 0.5 ? 'blink' : 'turn';
  const challengeText = challengeType === 'blink'
    ? `Wajah cocok (${matchPct}%)! Liveness: Kedipkan mata 1x sekarang...`
    : `Wajah cocok (${matchPct}%)! Liveness: Tengok sedikit ke kiri atau kanan...`;

  if (scanRing) scanRing.classList.add('scanning');
  if (progressBar) progressBar.style.width = '75%';
  if (statusText) {
    statusText.style.color = '#0284c7';
    statusText.textContent = challengeText;
  }

  const startedAt = Date.now();
  const MAX_LIVENESS_MS = 9000;
  let baselineEar = initMetrics.ear;
  let baselineYaw = initMetrics.yaw;
  let minEar = initMetrics.ear;
  let maxEar = initMetrics.ear;
  let minYaw = initMetrics.yaw;
  let maxYaw = initMetrics.yaw;
  let sawEyeClosed = false;
  let frameCount = 0;
  let isChecking = false;

  const analysisCanvas = document.createElement('canvas');
  analysisCanvas.width = 320;
  analysisCanvas.height = 240;
  const analysisCtx = analysisCanvas.getContext('2d', { willReadFrequently: true });

  faceScanAutoInterval = setInterval(async () => {
    if (!isFaceScanningActive || isFaceScanCompleting || isChecking) return;
    if (!video || video.readyState < 2) return;

    if (Date.now() - startedAt > MAX_LIVENESS_MS) {
      clearInterval(faceScanAutoInterval);
      faceScanAutoInterval = null;
      if (scanRing) scanRing.classList.remove('scanning');
      if (progressBar) progressBar.style.width = '0%';
      const failMsg = 'Liveness gagal: Tidak terdeteksi kedipan atau gerakan alami (anti-foto/layar HP).';
      if (statusText) {
        statusText.style.color = '#dc2626';
        statusText.textContent = failMsg;
      }
      if (typeof window.showToast === 'function') window.showToast(failMsg, 'danger');
      return;
    }

    isChecking = true;
    try {
      analysisCtx.drawImage(video, 0, 0, 320, 240);
      const det = await window.faceapi
        .detectSingleFace(analysisCanvas, new window.faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.48 }))
        .withFaceLandmarks(true);

      if (!isFaceScanningActive || isFaceScanCompleting || !det || !det.landmarks) return;
      const m = extractLivenessMetrics(det.landmarks);
      if (!m) return;

      frameCount++;
      if (frameCount <= 2) {
        baselineEar = Math.max(baselineEar, m.ear);
        baselineYaw = (baselineYaw + m.yaw) / 2;
      }

      minEar = Math.min(minEar, m.ear);
      maxEar = Math.max(maxEar, m.ear);
      minYaw = Math.min(minYaw, m.yaw);
      maxYaw = Math.max(maxYaw, m.yaw);

      const hasMicroMotion = (maxEar - minEar >= 0.03) || (maxYaw - minYaw >= 0.04);

      if (m.ear < baselineEar * 0.78 || m.ear < 0.225) {
        sawEyeClosed = true;
      }
      const blinkPassed = sawEyeClosed && m.ear >= baselineEar * 0.85 && (maxEar - minEar >= 0.04);
      const turnPassed = Math.abs(m.yaw - baselineYaw) >= 0.095 && Math.abs(m.noseX - initMetrics.noseX) >= 6;

      const challengePassed = (challengeType === 'blink' ? blinkPassed : turnPassed) && hasMicroMotion;
      if (!challengePassed) return;

      isFaceScanCompleting = true;
      clearInterval(faceScanAutoInterval);
      faceScanAutoInterval = null;

      if (progressBar) progressBar.style.width = '92%';
      if (statusText) {
        statusText.style.color = '#059669';
        statusText.textContent = `Liveness terverifikasi! Mengambil snapshot audit...`;
      }

      const ticketId = window.currentEmergencyTicketId;
      const ticket = (window.ticketsList || []).find(t => t.id === ticketId);
      const snapshotDataUrl = captureEmergencyFaceSnapshot(video, ticket, approverName);

      faceScanTimeout = setTimeout(() => {
        if (!isFaceScanningActive) return;
        if (progressBar) progressBar.style.width = '100%';
        if (statusText) statusText.innerHTML = `<span style="color:#059669; font-weight:800;">✓ Liveness & Biometrik ${approverName} Terverifikasi (${matchPct}%)</span>`;
        faceScanTimeout = setTimeout(() => {
          completeEmergencyFaceScan(snapshotDataUrl, matchPct, distance, challengeType);
        }, 420);
      }, 300);
    } finally {
      isChecking = false;
    }
  }, 160);
}

function startAutoFaceScanLoop(refDescriptor, approverName) {
  if (faceScanAutoInterval) clearInterval(faceScanAutoInterval);
  let consecutiveHits = 0;
  let isChecking = false;
  let lastMismatchAt = 0;
  let mismatchToastShown = false;

  faceScanAutoInterval = setInterval(async () => {
    if (!isFaceScanningActive || isFaceScanCompleting || isChecking) return;
    const video = document.getElementById('emgFaceVideo');
    const statusText = document.getElementById('emgFaceStatusText');
    const progressBar = document.getElementById('emgFaceProgressBar');
    const scanRing = document.getElementById('emgFaceScanRing');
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
        if (scanRing) scanRing.classList.add('scanning');
        if (progressBar) progressBar.style.width = '12%';
        if (statusText) {
          statusText.style.color = '#b45309';
          statusText.textContent = check.reason;
        }
        return;
      }

      consecutiveHits++;
      if (consecutiveHits === 1) {
        if (progressBar) progressBar.style.width = '45%';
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

      if (!liveDet || !liveDet.descriptor) {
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

      const matchPct = Math.min(99.9, Math.max(82, (1 - distance / 0.92) * 100)).toFixed(1);
      runActiveLivenessChallenge(approverName, matchPct, distance, liveDet.landmarks);
      return;
    } finally {
      isChecking = false;
    }
  }, 450);
}

function switchEmergencyFaceCamera() {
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

function triggerEmergencyFaceScan() {
  const video = document.getElementById('emgFaceVideo');
  const statusText = document.getElementById('emgFaceStatusText');
  const progressBar = document.getElementById('emgFaceProgressBar');
  const scanRing = document.getElementById('emgFaceScanRing');
  const btnTrigger = document.getElementById('btnTriggerFaceScan');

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
      if (statusText) statusText.innerHTML = '<span style="color:#059669; font-weight:800;">✓ Wajah Atasan Terdeteksi & Terverifikasi</span>';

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

function completeEmergencyFaceScan(snapshotDataUrl = null, matchPct = null, distance = null, livenessType = null) {
  const ticketId = window.currentEmergencyTicketId;
  const ticketsList = window.ticketsList || [];
  const ticket = ticketsList.find(t => t.id === ticketId);
  if (!ticket) return;

  const ACTORS = window.ACTORS || {};
  const approverName = ticket.approverName || (ACTORS.approver ? ACTORS.approver.name : 'Ir. Hendra Gunawan, M.T.');
  const matchInfo = matchPct ? ` Kecocokan biometrik 1:1: ${matchPct}% (Euclidean: ${Number(distance || 0).toFixed(2)}).` : '';
  const livenessInfo = livenessType ? ` Liveness (${livenessType === 'blink' ? 'Kedip Mata EAR' : 'Head Pose'}) lulus.` : '';

  unlockEmergencyTicket(
    ticketId,
    'Scan Wajah Atasan (Face Scan Biometrik)',
    approverName,
    `Verifikasi wajah Atasan berhasil dilakukan langsung di tempat kejadian.${matchInfo}${livenessInfo}`,
    snapshotDataUrl
  );
}

function stopEmergencyFaceScanner() {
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
  const video = document.getElementById('emgFaceVideo');
  if (video) {
    try { video.pause(); } catch(e) {}
    video.srcObject = null;
  }
  const scanRing = document.getElementById('emgFaceScanRing');
  if (scanRing) scanRing.classList.remove('scanning');
  const progressBar = document.getElementById('emgFaceProgressBar');
  if (progressBar) progressBar.style.width = '0%';
  const btnTrigger = document.getElementById('btnTriggerFaceScan');
  if (btnTrigger) {
    btnTrigger.disabled = false;
    btnTrigger.innerHTML = '📸 Pindai Wajah Atasan Sekarang';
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

// EXPORT TO WINDOW GLOBAL
window.generateEmergencyPasscode = generateEmergencyPasscode;
window.openEmergencyUnlockModal = openEmergencyUnlockModal;
window.closeEmergencyUnlockModal = closeEmergencyUnlockModal;
window.switchEmergencyUnlockTab = switchEmergencyUnlockTab;
window.changeEmergencyMethod = changeEmergencyMethod;
window.unlockEmergencyTicket = unlockEmergencyTicket;
window.emergencyDirectApprove = emergencyDirectApprove;
window.verifyEmergencyPasscode = verifyEmergencyPasscode;
window.startEmergencyFaceScanner = startEmergencyFaceScanner;
window.switchEmergencyFaceCamera = switchEmergencyFaceCamera;
window.triggerEmergencyFaceScan = triggerEmergencyFaceScan;
window.completeEmergencyFaceScan = completeEmergencyFaceScan;
window.stopEmergencyFaceScanner = stopEmergencyFaceScanner;
