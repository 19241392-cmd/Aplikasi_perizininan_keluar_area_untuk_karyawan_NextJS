/**
 * SISTEM PERIZINAN KELUAR AREA KARYAWAN - PT Pupuk Kujang Cikampek
 * UI Utilities, Status Pills, Sound Effects, and Notifications
 */

/**
 * Format durasi keterlambatan sesuai permintaan bisnis:
 * - Jika < 60 menit: "XX mnt" (atau "XX menit")
 * - Jika >= 60 menit dan < 1440 menit (24 jam): disebut per jam saja (e.g. "1 jam", "2 jam")
 * - Jika >= 1440 menit (24 jam): disebut per hari saja (e.g. "1 hari", "2 hari")
 */
function formatLateDuration(lateMinutes) {
  const m = Number(lateMinutes) || 0;
  if (m <= 0) return '';
  if (m >= 1440) {
    const days = Math.floor(m / 1440);
    return `${days} hari`;
  }
  if (m >= 60) {
    const hours = Math.floor(m / 60);
    return `${hours} jam`;
  }
  return `${m} mnt`;
}

function formatLateDurationFull(lateMinutes) {
  const m = Number(lateMinutes) || 0;
  if (m <= 0) return '';
  if (m >= 1440) {
    const days = Math.floor(m / 1440);
    return `${days} hari`;
  }
  if (m >= 60) {
    const hours = Math.floor(m / 60);
    return `${hours} jam`;
  }
  return `${m} menit`;
}

function getStatusPill(status, ticket) {
  if (typeof status === 'object' && status !== null) {
    ticket = status;
    status = ticket.status;
  }

  if (typeof window.getCleanEmpStatus === 'function') {
    return window.getCleanEmpStatus(status, ticket);
  }

  const isLateCompleted = (status === 'Selesai') && ticket && (ticket.isLate || (ticket.scanInTime && ticket.scanInTime.includes('[Terlambat]')) || (ticket.lateMinutes > 0));
  if (isLateCompleted) {
    return `<span style="font-weight: 700; font-size: 0.8125rem; color: #b45309; letter-spacing: -0.01em;">Selesai (Terlambat)</span>`;
  }
  if (status === 'Terlambat') {
    return `<span style="font-weight: 700; font-size: 0.8125rem; color: #dc2626; letter-spacing: -0.01em;">Sedang di Luar (Terlambat)</span>`;
  }

  let color = '#059669';
  switch (status) {
    case 'Disetujui': color = '#059669'; break;
    case 'Menunggu Persetujuan': color = '#d97706'; break;
    case 'Menunggu Otorisasi Darurat':
    case 'Darurat Terkunci': color = '#b91c1c'; break;
    case 'Sedang di Luar': color = '#0284c7'; break;
    case 'Menunggu Verifikasi Atasan': color = '#2563eb'; break;
    case 'Menunggu Bukti Kedatangan': color = '#b45309'; break;
    case 'Terlambat': color = '#dc2626'; break;
    case 'Kedaluwarsa': color = '#64748b'; break;
    case 'Selesai': color = '#059669'; break;
    case 'Ditolak': color = '#dc2626'; break;
    case 'Dibatalkan': color = '#94a3b8'; break;
    default: color = '#d97706';
  }
  return `<span style="font-weight: 700; font-size: 0.8125rem; color: ${color}; letter-spacing: -0.01em;">${status}</span>`;
}

function normalizeReturnDateTime(val) {
  if (!val) return '';
  let s = String(val).trim();
  const dateMatches = s.match(/\d{4}-\d{2}-\d{2}/g);
  if (dateMatches && dateMatches.length > 1) {
    const lastDate = dateMatches[dateMatches.length - 1];
    const lastIdx = s.lastIndexOf(lastDate);
    if (lastIdx >= 0) s = s.slice(lastIdx);
  }
  s = s.replace(/\s*WIB(?::\d{2})?/gi, '');
  const m = s.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?/);
  if (m) {
    const pad = n => String(n).padStart(2, '0');
    return `${m[1]}T${pad(m[2])}:${pad(m[3])}:00`;
  }
  const tm = s.match(/^(\d{1,2})[:.](\d{2})/);
  if (tm) {
    const today = new Date().toISOString().split('T')[0];
    const pad = n => String(n).padStart(2, '0');
    return `${today}T${pad(tm[1])}:${pad(tm[2])}:00`;
  }
  return s;
}
window.normalizeReturnDateTime = normalizeReturnDateTime;

function formatDisplayDate(dateStr) {
  if (!dateStr) return '-';
  let cleanStr = normalizeReturnDateTime(dateStr);
  const d = (typeof window.parseTicketDateTime === 'function') ? window.parseTicketDateTime(cleanStr) : new Date(cleanStr);
  if (!d || isNaN(d.getTime())) return dateStr;
  const pad = (n) => String(n).padStart(2, '0');
  const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return `${days[d.getDay()]}, ${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}, ${pad(d.getHours())}.${pad(d.getMinutes())} WIB`;
}

function formatDayAndDate(dateStr) {
  if (!dateStr) return 'Hari ini';
  const d = (typeof window.parseTicketDateTime === 'function') ? window.parseTicketDateTime(dateStr) : new Date(dateStr);
  if (!d || isNaN(d.getTime())) return dateStr;
  const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return `${days[d.getDay()]}, ${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
}
window.formatDayAndDate = formatDayAndDate;

function formatDisplayCreatedDate(dateStr) {
  if (!dateStr) return '-';
  const d = (typeof window.parseTicketDateTime === 'function') ? window.parseTicketDateTime(dateStr) : new Date(dateStr);
  if (!d || isNaN(d.getTime())) return dateStr;
  const pad = (n) => String(n).padStart(2, '0');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return `${pad(d.getDate())} ${months[d.getMonth()]} ${d.getFullYear()}, ${pad(d.getHours())}.${pad(d.getMinutes())} WIB`;
}
window.formatDisplayCreatedDate = formatDisplayCreatedDate;

function formatDisplayDateOnly(dateStr) {
  if (!dateStr) return '-';
  const d = (typeof window.parseTicketDateTime === 'function') ? window.parseTicketDateTime(dateStr) : new Date(dateStr);
  if (!d || isNaN(d.getTime())) return dateStr;
  const pad = (n) => String(n).padStart(2, '0');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return `${pad(d.getDate())} ${months[d.getMonth()]} ${d.getFullYear()}`;
}
window.formatDisplayDateOnly = formatDisplayDateOnly;

function playScannerBeep() {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1760, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.15);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.15);
  } catch (e) {
    // Audio context may require user interaction first
  }
}

const toastCooldownMap = new Map();

function escapeToastHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getToastMetaByType(type) {
  if (type === 'danger' || type === 'error') {
    return {
      cls: 'danger',
      label: 'Pemberitahuan Penting',
      icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>'
    };
  }
  if (type === 'warning') {
    return {
      cls: 'warning',
      label: 'Perhatian',
      icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>'
    };
  }
  if (type === 'info') {
    return {
      cls: 'info',
      label: 'Informasi',
      icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>'
    };
  }
  return {
    cls: 'success',
    label: 'Berhasil',
    icon: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><polyline points="8.5 12.5 11 15 15.5 9.5"></polyline></svg>'
  };
}

function showToast(message, type = 'success', duration = 5000) {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const rawMsg = String(message || '').trim();
  if (!rawMsg) return;

  const normKey = `${type}:${rawMsg.toLowerCase()}`;
  const nowTs = Date.now();
  const isRoleSwitch = rawMsg.includes('Beralih ke mode');

  // Anti-Spam: cegah duplikasi pesan yang sedang tampil atau baru saja muncul (< 1800ms)
  const existingToasts = Array.from(container.querySelectorAll('.toast'));
  for (const existing of existingToasts) {
    if (existing.dataset.toastKey === normKey) {
      return;
    }
    if (isRoleSwitch && existing.dataset.isRoleSwitch === '1') {
      if (typeof existing._cleanupToast === 'function') existing._cleanupToast();
      existing.remove();
    }
  }

  const lastShown = toastCooldownMap.get(normKey) || 0;
  if (!isRoleSwitch && (nowTs - lastShown) < 1800) {
    return;
  }
  toastCooldownMap.set(normKey, nowTs);
  if (toastCooldownMap.size > 40) {
    const firstKey = toastCooldownMap.keys().next().value;
    if (firstKey) toastCooldownMap.delete(firstKey);
  }

  // Batasi maksimal 1 toast aktif pada satu waktu (Mobile & PC) agar tidak menumpuk
  const activeToasts = Array.from(container.querySelectorAll('.toast'));
  for (const existingToast of activeToasts) {
    if (typeof existingToast._cleanupToast === 'function') existingToast._cleanupToast();
    existingToast.remove();
  }

  const meta = getToastMetaByType(type);
  const isLong = rawMsg.length > 52;
  const titleText = isLong ? `${rawMsg.slice(0, 48).trim()}...` : rawMsg;
  const detailText = isLong ? rawMsg : `${rawMsg} — Aksi telah diproses oleh sistem perizinan.`;

  // Durasi countdown (Role switch 2 detik, notifikasi aksi minimal 5 detik agar mudah dibaca & dihentikan)
  const effectiveMs = isRoleSwitch ? 2000 : Math.max(duration || 5000, 4000);
  let remainingSec = Math.max(1, Math.ceil(effectiveMs / 1000));

  const toast = document.createElement('div');
  toast.className = `toast ${meta.cls}`;
  toast.dataset.toastKey = normKey;
  if (isRoleSwitch) toast.dataset.isRoleSwitch = '1';
  toast.setAttribute('role', 'status');

  toast.innerHTML = `
    <div class="toast-main">
      <div class="toast-header">
        <span class="toast-status-icon">${meta.icon}</span>
        <span class="toast-title">${escapeToastHtml(titleText)}</span>
        <div class="toast-controls">
          <button type="button" class="toast-icon-btn toast-chevron-btn" title="Lihat rincian" aria-label="Lihat rincian" aria-expanded="false">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
          </button>
          <button type="button" class="toast-icon-btn toast-close-btn" title="Tutup" aria-label="Tutup notifikasi">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>
        </div>
      </div>
      <div class="toast-expandable">
        <p class="toast-detail-text">${escapeToastHtml(detailText)}</p>
        <div class="toast-detail-actions">
          <button type="button" class="toast-okay-btn">Oke</button>
        </div>
      </div>
    </div>
    <div class="toast-footer">
      <span>Pesan ini akan ditutup dalam <strong class="toast-countdown-num">${remainingSec}</strong> detik. <button type="button" class="toast-stop-btn">Klik untuk hentikan.</button></span>
    </div>
    <div class="toast-progress-track">
      <div class="toast-progress-fill" style="width: 100%; transition: width ${effectiveMs}ms linear;"></div>
    </div>
  `;

  container.appendChild(toast);

  const chevronBtn = toast.querySelector('.toast-chevron-btn');
  const closeBtn = toast.querySelector('.toast-close-btn');
  const okayBtn = toast.querySelector('.toast-okay-btn');
  const stopBtn = toast.querySelector('.toast-stop-btn');
  const countdownEl = toast.querySelector('.toast-countdown-num');
  const footerEl = toast.querySelector('.toast-footer');
  const progressTrackEl = toast.querySelector('.toast-progress-track');
  const progressFillEl = toast.querySelector('.toast-progress-fill');

  let countdownInterval = null;
  let autoCloseTimer = null;
  let isClosing = false;

  const cleanupTimers = () => {
    if (countdownInterval) {
      clearInterval(countdownInterval);
      countdownInterval = null;
    }
    if (autoCloseTimer) {
      clearTimeout(autoCloseTimer);
      autoCloseTimer = null;
    }
  };
  toast._cleanupToast = cleanupTimers;

  const dismissToast = () => {
    if (isClosing) return;
    isClosing = true;
    cleanupTimers();
    toast.classList.add('toast-closing');
    setTimeout(() => {
      if (toast.parentNode) toast.remove();
    }, 220);
  };

  if (chevronBtn) {
    chevronBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const expanded = toast.classList.toggle('expanded');
      chevronBtn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
    });
  }

  if (closeBtn) {
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      dismissToast();
    });
  }

  if (okayBtn) {
    okayBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      dismissToast();
    });
  }

  if (stopBtn) {
    stopBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      cleanupTimers();
      if (footerEl) footerEl.style.display = 'none';
      if (progressTrackEl) progressTrackEl.style.display = 'none';
      toast.classList.add('toast-stopped');
    });
  }

  // Swipe-to-Dismiss (Geser ke kiri/kanan dengan sentuhan atau mouse untuk menghilangkan notifikasi)
  let dragStartX = 0;
  let dragStartY = 0;
  let dragCurrentX = 0;
  let isDragging = false;
  let dragLockedHorizontal = false;

  const startDrag = (clientX, clientY, targetEl) => {
    if (isClosing) return;
    if (targetEl && targetEl.closest('button')) return;
    dragStartX = clientX;
    dragStartY = clientY;
    dragCurrentX = 0;
    isDragging = true;
    dragLockedHorizontal = false;
  };

  const moveDrag = (clientX, clientY, e) => {
    if (!isDragging || isClosing) return;
    const dx = clientX - dragStartX;
    const dy = clientY - dragStartY;
    if (!dragLockedHorizontal) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        isDragging = false;
        return;
      }
      dragLockedHorizontal = true;
      toast.classList.add('toast-dragging');
      toast.style.transition = 'none';
    }
    if (e && e.cancelable) e.preventDefault();
    dragCurrentX = dx;
    toast.style.transform = `translateX(${dx}px)`;
    toast.style.opacity = String(Math.max(0.2, 1 - Math.abs(dx) / 180));
  };

  const endDrag = () => {
    if (!isDragging) return;
    isDragging = false;
    toast.classList.remove('toast-dragging');
    if (!dragLockedHorizontal) return;

    if (Math.abs(dragCurrentX) >= 70) {
      if (isClosing) return;
      isClosing = true;
      cleanupTimers();
      const exitX = dragCurrentX > 0 ? '115%' : '-115%';
      toast.style.transition = 'transform 0.2s cubic-bezier(0.32, 0, 0.67, 0), opacity 0.2s ease';
      toast.style.transform = `translateX(${exitX})`;
      toast.style.opacity = '0';
      setTimeout(() => {
        if (toast.parentNode) toast.remove();
      }, 210);
    } else {
      toast.style.transition = 'transform 0.22s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.22s ease';
      toast.style.transform = 'translateX(0)';
      toast.style.opacity = '1';
    }
  };

  toast.addEventListener('touchstart', (e) => {
    if (e.touches && e.touches[0]) startDrag(e.touches[0].clientX, e.touches[0].clientY, e.target);
  }, { passive: true });
  toast.addEventListener('touchmove', (e) => {
    if (e.touches && e.touches[0]) moveDrag(e.touches[0].clientX, e.touches[0].clientY, e);
  }, { passive: false });
  toast.addEventListener('touchend', endDrag);
  toast.addEventListener('touchcancel', endDrag);

  toast.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    startDrag(e.clientX, e.clientY, e.target);
  });
  const onWindowMouseMove = (e) => moveDrag(e.clientX, e.clientY, e);
  const onWindowMouseUp = () => endDrag();
  window.addEventListener('mousemove', onWindowMouseMove);
  window.addEventListener('mouseup', onWindowMouseUp);

  const origCleanup = toast._cleanupToast;
  toast._cleanupToast = () => {
    if (origCleanup) origCleanup();
    window.removeEventListener('mousemove', onWindowMouseMove);
    window.removeEventListener('mouseup', onWindowMouseUp);
  };

  // Jalankan animasi progress bar setelah frame pertama
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (progressFillEl) progressFillEl.style.width = '0%';
    });
  });

  countdownInterval = setInterval(() => {
    remainingSec -= 1;
    if (remainingSec <= 0) {
      dismissToast();
      return;
    }
    if (countdownEl) countdownEl.textContent = String(remainingSec);
  }, 1000);

  autoCloseTimer = setTimeout(() => {
    dismissToast();
  }, effectiveMs + 50);
}

// Expose globally
window.getStatusPill = getStatusPill;
// FILTER PERIODE WAKTU (Hari Ini, Minggu Ini, Bulan Ini, Tahun Ini)
function matchesPeriodFilter(ticket, period) {
  if (!period || period === 'all') return true;
  let d = null;
  const parseFn = (typeof window !== 'undefined' && typeof window.parseTicketDateTime === 'function') 
    ? window.parseTicketDateTime 
    : (typeof parseTicketDateTime === 'function' ? parseTicketDateTime : null);

  const rawDate = ticket.plannedExit || ticket.createdAt || ticket.approvedAt || ticket.scanOutTime;
  if (rawDate) {
    if (parseFn) {
      const parsed = parseFn(rawDate);
      if (parsed && !isNaN(parsed.getTime())) d = parsed;
    }
    if (!d) {
      const pd = new Date(rawDate);
      if (!isNaN(pd.getTime())) d = pd;
    }
  }

  if (!d && ticket.createdAt) {
    const months = { 'Jan': 0, 'Feb': 1, 'Mar': 2, 'Apr': 3, 'Mei': 4, 'Jun': 5, 'Jul': 6, 'Agu': 7, 'Sep': 8, 'Okt': 9, 'Nov': 10, 'Des': 11 };
    const m = String(ticket.createdAt).match(/(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})/);
    if (m && months[m[2]] !== undefined) {
      d = new Date(parseInt(m[3], 10), months[m[2]], parseInt(m[1], 10));
    }
  }

  if (!d && ticket.id) {
    const idMatch = ticket.id.match(/(?:TK|IZ)-(?:EMG-)?(\d{4})(\d{2})(\d{2})/);
    if (idMatch) {
      d = new Date(parseInt(idMatch[1], 10), parseInt(idMatch[2], 10) - 1, parseInt(idMatch[3], 10));
    }
  }
  if (!d) return true;
  const now = new Date();
  if (period === 'today') {
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
  }
  if (period === 'week') {
    const startOfWeek = new Date(now);
    const day = startOfWeek.getDay();
    const diff = (day === 0 ? -6 : 1) - day;
    startOfWeek.setDate(now.getDate() + diff);
    startOfWeek.setHours(0, 0, 0, 0);
    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 6);
    endOfWeek.setHours(23, 59, 59, 999);
    return d >= startOfWeek && d <= endOfWeek;
  }
  if (period === 'month') {
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  }
  if (period === 'year') {
    return d.getFullYear() === now.getFullYear();
  }
  return true;
}

/**
 * Auto-resize semua textarea agar tinggi kolom mengikuti isi teks tanpa scrollbar internal
 */
function autoResizeTextarea(el) {
  if (!el || el.tagName !== 'TEXTAREA') return;
  el.style.overflowY = 'hidden';
  el.style.resize = 'none';
  el.style.height = 'auto';
  const minH = parseInt(el.getAttribute('data-min-height') || '0', 10) || 68;
  el.style.height = Math.max(minH, el.scrollHeight) + 'px';
}

if (typeof document !== 'undefined') {
  document.addEventListener('input', (e) => {
    if (e.target && e.target.tagName === 'TEXTAREA') {
      autoResizeTextarea(e.target);
    }
  });
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('textarea').forEach(autoResizeTextarea);
  });
}
if (typeof window !== 'undefined') {
  window.autoResizeTextarea = autoResizeTextarea;
  window.formatCleanCardText = function (val, fallback = '-') {
    const raw = (val === undefined || val === null || val === '') ? fallback : String(val);
    return raw
      .replace(/[\r\n]+/g, ' ')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  };
}

// UNIVERSAL CONFIRMATION DIALOG MODAL
function openConfirmDialog({ title = 'Konfirmasi', message = '', confirmText = 'Ya', cancelText = 'Batal', isDanger = false, onConfirm }) {
  // Cek apakah user telah memilih untuk melewati konfirmasi hapus selama sesi ini
  if (isDanger && sessionStorage.getItem('kujang_skip_confirm_delete') === 'true') {
    if (typeof onConfirm === 'function') onConfirm();
    return;
  }

  const modal = document.getElementById('modalDeleteConfirm');
  const titleEl = document.getElementById('deleteModalTitle');
  const msgEl = document.getElementById('deleteModalMessage');
  const btnExec = document.getElementById('btnExecuteDeleteConfirm');
  const btnCancel = document.getElementById('btnCancelDeleteConfirm');
  const chkDontShow = document.getElementById('chkDontShowDeleteConfirm');
  const labelDontShow = document.getElementById('labelDontShowDeleteConfirm');

  if (!modal) {
    if (confirm(message.replace(/<[^>]+>/g, ''))) {
      if (typeof onConfirm === 'function') onConfirm();
    }
    return;
  }
  if (titleEl) titleEl.textContent = title;
  if (msgEl) msgEl.innerHTML = message;
  if (btnCancel) btnCancel.textContent = cancelText;

  // Tampilkan opsi jangan ingatkan lagi hanya untuk dialog yang relevan (misal hapus)
  if (labelDontShow) {
    labelDontShow.style.display = isDanger ? 'flex' : 'none';
  }
  if (chkDontShow) {
    chkDontShow.checked = false;
  }

  if (btnExec) {
    btnExec.textContent = confirmText;
    btnExec.style.background = isDanger ? '#dc2626' : '#059669';
    btnExec.style.borderColor = isDanger ? '#dc2626' : '#059669';
    btnExec.onclick = () => {
      if (chkDontShow && chkDontShow.checked) {
        try { sessionStorage.setItem('kujang_skip_confirm_delete', 'true'); } catch (e) { }
      }
      closeDeleteConfirmModal();
      if (typeof onConfirm === 'function') onConfirm();
    };
  }
  modal.classList.add('open');
}

// UNIVERSAL DELETE CONFIRMATION MODAL
function openDeleteConfirmModal({ title = 'Konfirmasi Hapus', message = 'Apakah Anda yakin ingin menghapus pengajuan ini dari riwayat? Tindakan ini tidak dapat dibatalkan.', onConfirm }) {
  openConfirmDialog({
    title,
    message,
    confirmText: 'Ya, Hapus',
    cancelText: 'Batal',
    isDanger: true,
    onConfirm
  });
}

function closeDeleteConfirmModal() {
  const modal = document.getElementById('modalDeleteConfirm');
  if (modal) modal.classList.remove('open');
}

window.formatLateDuration = formatLateDuration;
window.formatLateDurationFull = formatLateDurationFull;
window.formatDisplayDate = formatDisplayDate;
window.playScannerBeep = playScannerBeep;
window.showToast = showToast;
window.matchesPeriodFilter = matchesPeriodFilter;
window.openDeleteConfirmModal = openDeleteConfirmModal;
window.closeDeleteConfirmModal = closeDeleteConfirmModal;
window.openConfirmDialog = openConfirmDialog;


// UNIVERSAL NOTICE MODAL (GANTI BROWSER ALERT DENGAN TAMPILAN KARTU FIGMA & TOMBOL BATAL)
function openNoticeModal({ title = 'Pemberitahuan', message = '', buttonText = 'Batal' } = {}) {
  const modal = document.getElementById('modalNoticeAlert');
  const titleEl = document.getElementById('noticeModalTitle');
  const msgEl = document.getElementById('noticeModalMessage');
  const btnDismiss = document.getElementById('btnNoticeDismiss');
  if (!modal) {
    alert(typeof message === 'string' ? message.replace(/<[^>]+>/g, '') : message);
    return;
  }
  if (titleEl) titleEl.textContent = title;
  if (msgEl) msgEl.innerHTML = typeof message === 'string' ? message.replace(/\n/g, '<br>') : message;
  if (btnDismiss) btnDismiss.textContent = buttonText;
  modal.classList.add('open');
}

function closeNoticeModal() {
  const modal = document.getElementById('modalNoticeAlert');
  if (modal) modal.classList.remove('open');
}

window.openNoticeModal = openNoticeModal;
window.closeNoticeModal = closeNoticeModal;


// ===================================================================
// UNIVERSAL FIGMA PAGINATION CONTROLLER (Sesuai Gambar 1 User)
// Digunakan di: Riwayat Pos Jaga, Pelacakan Pos Jaga, Pelacakan Atasan,
// Riwayat Atasan, Rekapitulasi Admin, Audit Trail Admin, Hak Akses Admin
// ===================================================================
function renderGenericPaginationButtons(btnsContainer, totalPages, currentPage, onPageChange) {
  if (!btnsContainer) return;
  if (!totalPages || totalPages < 1) {
    totalPages = 1;
  }

  let html = '<button type="button" class="btn-figma-page btn-page-prev"' + (currentPage <= 1 ? ' disabled style="opacity: 0.5; cursor: not-allowed;"' : '') + '>Sebelumnya</button>';

  let startP = Math.max(1, currentPage - 2);
  let endP = Math.min(totalPages, startP + 4);
  if (endP - startP < 4) {
    startP = Math.max(1, endP - 4);
  }

  if (startP > 1) {
    html += '<button type="button" class="btn-figma-page" data-page="1">1</button>';
    if (startP > 2) {
      html += '<span style="padding: 0 4px; color: var(--text-muted); font-size: 0.8rem;">...</span>';
    }
  }

  for (let i = startP; i <= endP; i++) {
    html += '<button type="button" class="btn-figma-page ' + (i === currentPage ? 'active' : '') + '" data-page="' + i + '">' + i + '</button>';
  }

  if (endP < totalPages) {
    if (endP < totalPages - 1) {
      html += '<span style="padding: 0 4px; color: var(--text-muted); font-size: 0.8rem;">...</span>';
    }
    html += '<button type="button" class="btn-figma-page" data-page="' + totalPages + '">' + totalPages + '</button>';
  }

  html += '<button type="button" class="btn-figma-page btn-page-next"' + (currentPage >= totalPages ? ' disabled style="opacity: 0.5; cursor: not-allowed;"' : '') + '>Berikutnya</button>';

  btnsContainer.innerHTML = html;

  const prevBtn = btnsContainer.querySelector('.btn-page-prev');
  const nextBtn = btnsContainer.querySelector('.btn-page-next');

  if (prevBtn) {
    prevBtn.onclick = (e) => {
      e.preventDefault();
      if (currentPage > 1 && typeof onPageChange === 'function') onPageChange(currentPage - 1);
    };
  }

  if (nextBtn) {
    nextBtn.onclick = (e) => {
      e.preventDefault();
      if (currentPage < totalPages && typeof onPageChange === 'function') onPageChange(currentPage + 1);
    };
  }

  btnsContainer.querySelectorAll('[data-page]').forEach(btn => {
    btn.onclick = (e) => {
      e.preventDefault();
      const p = parseInt(btn.getAttribute('data-page'), 10);
      if (p !== currentPage && typeof onPageChange === 'function') onPageChange(p);
    };
  });
}

window.renderGenericPaginationButtons = renderGenericPaginationButtons;

/**
 * Dukungan Scroll Horizontal untuk Tabel Data Figma
 * Menggunakan scrollbar bawaan yang rapi dan roda mouse (horizontal / shift-wheel)
 */
function enableDragScroll(slider) {
  if (!slider || slider._dragInitialized) return;
  slider._dragInitialized = true;

  // Dukungan scroll roda mouse (horizontal / shift-wheel)
  slider.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaX) > 0 || e.shiftKey) {
      slider.scrollLeft += (e.deltaX || e.deltaY);
    }
  }, { passive: true });
}

function initAllTableDragScroll() {
  const tableCards = document.querySelectorAll('.figma-table-card, .table-card-scroll, #adminTableMusterRollWrap, .table-responsive');
  tableCards.forEach(card => enableDragScroll(card));
}

window.enableDragScroll = enableDragScroll;
window.initAllTableDragScroll = initAllTableDragScroll;

// ==========================================
// MULTI-SELECT DELETE RIWAYAT (KARYAWAN, ATASAN, POS JAGA)
// ==========================================
window.riwayatSelectState = window.riwayatSelectState || {
  karyawan: { active: false, selected: new Set(), visibleIds: [] },
  approver: { active: false, selected: new Set(), visibleIds: [] },
  security: { active: false, selected: new Set(), visibleIds: [] }
};

function getRiwayatRoleConfig(role) {
  if (role === 'approver') {
    return {
      btnId: 'btnSelectApproverRiwayat',
      barId: 'approverRiwayatSelectionBar',
      refresh: () => { if (typeof window.renderApproverView === 'function') window.renderApproverView(); }
    };
  }
  if (role === 'security') {
    return {
      btnId: 'btnSelectSecurityRiwayat',
      barId: 'securityRiwayatSelectionBar',
      refresh: () => { if (typeof window.renderSecurityView === 'function') window.renderSecurityView(); }
    };
  }
  return {
    btnId: 'btnSelectEmpRiwayat',
    barId: 'empRiwayatSelectionBar',
    refresh: () => {
      if (typeof window.renderRiwayatView === 'function') window.renderRiwayatView();
      if (typeof window.renderKaryawanView === 'function') window.renderKaryawanView();
    }
  };
}

window.toggleRiwayatSelectMode = function (role, forceState) {
  const st = window.riwayatSelectState[role];
  if (!st) return;
  const next = typeof forceState === 'boolean' ? forceState : !st.active;
  st.active = next;
  if (!next) st.selected.clear();
  const cfg = getRiwayatRoleConfig(role);
  const btn = document.getElementById(cfg.btnId);
  if (btn) btn.classList.toggle('active', next);
  cfg.refresh();
};

window.toggleRiwayatTicketSelection = function (role, ticketId, isChecked) {
  const st = window.riwayatSelectState[role];
  if (!st || !ticketId) return;
  if (typeof isChecked === 'undefined') {
    isChecked = !st.selected.has(ticketId);
  }
  if (isChecked) {
    st.selected.add(ticketId);
  } else {
    st.selected.delete(ticketId);
  }
  const cards = document.querySelectorAll(`[data-select-role="${role}"][data-ticket-id="${ticketId}"]`);
  cards.forEach(el => {
    el.classList.toggle('riwayat-card-selected', !!isChecked);
    const cb = el.querySelector('input.riwayat-select-checkbox');
    if (cb) cb.checked = !!isChecked;
  });
  window.renderRiwayatSelectionBar(role, st.visibleIds || []);
};

window.handleRiwayatItemClick = function (role, ticketId, evt) {
  const st = window.riwayatSelectState[role];
  if (!st || !st.active) return;
  if (evt) {
    // Abaikan jika klik tepat di tombol aksi, link, atau checkbox itu sendiri
    if (evt.target.closest('button, a, input, select, .action-pills-row, .btn-action-more-dots')) {
      return;
    }
    evt.preventDefault();
    evt.stopPropagation();
  }
  window.toggleRiwayatTicketSelection(role, ticketId);
};

window.selectAllVisibleRiwayat = function (role, isChecked) {
  const st = window.riwayatSelectState[role];
  if (!st) return;
  const ids = st.visibleIds || [];
  ids.forEach(id => {
    if (isChecked) st.selected.add(id);
    else st.selected.delete(id);
  });
  const cfg = getRiwayatRoleConfig(role);
  cfg.refresh();
};

window.renderRiwayatSelectionBar = function (role, visibleIds) {
  const st = window.riwayatSelectState[role];
  if (!st) return;
  st.visibleIds = Array.isArray(visibleIds) ? visibleIds : [];
  const cfg = getRiwayatRoleConfig(role);
  const btn = document.getElementById(cfg.btnId);
  if (btn) btn.classList.toggle('active', Boolean(st.active));
  const bar = document.getElementById(cfg.barId);
  if (!bar) return;

  if (!st.active) {
    bar.style.display = 'none';
    bar.innerHTML = '';
    return;
  }

  const count = st.selected.size;
  const allVisibleChecked = st.visibleIds.length > 0 && st.visibleIds.every(id => st.selected.has(id));
  bar.style.display = 'flex';
  bar.innerHTML = `
    <label class="riwayat-select-all-wrap">
      <input type="checkbox" class="riwayat-select-checkbox" ${allVisibleChecked ? 'checked' : ''} onchange="window.selectAllVisibleRiwayat('${role}', this.checked)">
      <span>Pilih Semua (${st.visibleIds.length})</span>
    </label>
    <div style="display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap;">
      <span class="riwayat-selected-count">${count} dipilih</span>
      <button type="button" class="btn-danger-solid" style="padding: 0.4rem 0.85rem; font-size: 0.78rem; border-radius: 6px; font-weight: 700; cursor: ${count === 0 ? 'not-allowed' : 'pointer'}; opacity: ${count === 0 ? '0.5' : '1'};" ${count === 0 ? 'disabled' : ''} onclick="window.deleteSelectedRiwayat('${role}')">
        Hapus Terpilih (${count})
      </button>

    </div>
  `;
};

window.deleteSelectedRiwayat = function (role) {
  const st = window.riwayatSelectState[role];
  if (!st || st.selected.size === 0) {
    if (typeof window.showToast === 'function') window.showToast('Pilih minimal 1 riwayat terlebih dahulu.', 'warning');
    return;
  }

  const idsToDelete = new Set(st.selected);
  const count = idsToDelete.size;
  const cfg = getRiwayatRoleConfig(role);

  const savedScrollY = window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0;

  const handler = () => {
    const ticketsList = window.ticketsList || [];
    const deletedIds = [];
    const isApprover2 = (window.currentActor === 'approver2');
    const currentApprover = (typeof window.getCurrentApproverActor === 'function') ? window.getCurrentApproverActor() : null;
    const approverNip = currentApprover ? currentApprover.nip : null;
    const currentEmp = (typeof window.getCurrentEmployeeActor === 'function') ? window.getCurrentEmployeeActor() : null;
    const empNip = (currentEmp && currentEmp.nip) || 'PK-2024-8841';

    ticketsList.forEach(t => {
      if (!idsToDelete.has(t.id)) return;
      if (role === 'karyawan') {
        if (!Array.isArray(t.deletedByKaryawanNips)) t.deletedByKaryawanNips = [];
        if (empNip && !t.deletedByKaryawanNips.includes(empNip)) t.deletedByKaryawanNips.push(empNip);
        t.deletedByKaryawan = true;
        deletedIds.push(t.id);
      } else if (role === 'approver') {
        if (!Array.isArray(t.deletedByApproverNips)) t.deletedByApproverNips = [];
        if (approverNip && !t.deletedByApproverNips.includes(approverNip)) t.deletedByApproverNips.push(approverNip);
        if (isApprover2) t.deletedByApprover2 = true;
        else t.deletedByApprover1 = true;
        t.deletedByApprover = true;
        deletedIds.push(t.id);
      } else if (role === 'security') {
        t.deletedBySecurity = true;
        deletedIds.push(t.id);
      }
    });
    const deletedCount = deletedIds.length;

    if (typeof window.saveTickets === 'function') window.saveTickets(ticketsList);
    if (deletedIds.length > 0 && window.SyncEngine && typeof window.SyncEngine.softDeleteTickets === 'function') {
      const apiRole = role === 'approver' ? (isApprover2 ? 'approver2' : 'approver') : role;
      const actorNip = role === 'approver' ? (approverNip || '') : (role === 'karyawan' ? empNip : '');
      window.SyncEngine.softDeleteTickets(deletedIds, apiRole, actorNip);
    }
    st.selected.clear();
    st.active = false;
    cfg.refresh();

    window.scrollTo({ top: savedScrollY, behavior: 'instant' });
    requestAnimationFrame(() => {
      window.scrollTo({ top: savedScrollY, behavior: 'instant' });
    });

    if (typeof window.showToast === 'function') {
      window.showToast(`${deletedCount} riwayat terpilih berhasil dihapus.`, 'success');
    }
  };

  if (typeof window.openDeleteConfirmModal === 'function') {
    window.openDeleteConfirmModal({
      title: 'Hapus Riwayat Terpilih',
      message: `Apakah Anda yakin ingin menghapus <strong>${count}</strong> riwayat yang dipilih dari daftar?`,
      onConfirm: handler
    });
  } else if (confirm(`Apakah Anda yakin ingin menghapus ${count} riwayat yang dipilih?`)) {
    handler();
  }
};

window.toggleRowActionDropdown = function (btn, role, ticketId, isRiwayat, extraParam1, extraParam2) {
  const popover = document.getElementById('tableRowActionPopover');
  if (!popover || !btn) return;

  const isCurrentOpen = popover.classList.contains('open') && popover._currentTicketId === ticketId && popover._currentRole === role;
  if (isCurrentOpen) {
    window.closeTableRowActionPopover();
    return;
  }

  const rect = btn.getBoundingClientRect();
  const popoverWidth = 160;
  let leftPos = rect.right - popoverWidth;
  if (leftPos < 10) leftPos = 10;

  popover.style.top = `${Math.round(rect.bottom + 4)}px`;
  popover.style.left = `${Math.round(leftPos)}px`;
  popover._currentTicketId = ticketId;
  popover._currentRole = role;
  popover._triggerBtn = btn;
  popover._extraParam1 = extraParam1;
  popover._extraParam2 = extraParam2;

  if (role === 'admin-audit') {
    popover.innerHTML = `
      <button type="button" class="table-row-popover-item" onclick="event.stopPropagation(); window.closeTableRowActionPopover(); if (typeof window.viewAdminTicketDetail === 'function') { window.viewAdminTicketDetail('${ticketId}'); } else if (typeof openTicketDetail === 'function') { openTicketDetail('${ticketId}', 'detail'); }">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
        <span>Detail Pengajuan</span>
      </button>
    `;
    popover.classList.add('open');
    popover.setAttribute('aria-hidden', 'false');
    return;
  }

  // Aturan: Button Hapus HANYA ada di Riwayat.
  // Di Pelacakan, Antrean, dll TIDAK ADA button hapus, HANYA Detail Pengajuan.
  // Ini berlaku di semua role, kecuali karyawan (karyawan riwayat selalu ada hapus).
  let showDelete = false;
  if (role === 'karyawan') {
    showDelete = true;
  } else if (isRiwayat !== undefined) {
    showDelete = Boolean(isRiwayat);
  } else {
    if (role === 'approver') {
      showDelete = (window.currentApproverNav === 'riwayat');
    } else if (role === 'security') {
      showDelete = (window.currentSecurityNav === 'riwayat');
    }
  }

  // Pengaman ketat: jika tiket berstatus aktif/berjalan, mutlak BUKAN riwayat -> dilarang ada tombol hapus
  const ticketsList = window.ticketsList || [];
  const currentTicket = ticketsList.find(t => t.id === ticketId);
  if (currentTicket && role !== 'karyawan') {
    const ACTIVE_STATUSES = [
      'Sedang di Luar',
      'Terlambat',
      'Menunggu Persetujuan',
      'Menunggu Verifikasi Atasan',
      'Menunggu Bukti Kedatangan',
      'Menunggu Otorisasi Darurat',
      'Disetujui'
    ];
    if (ACTIVE_STATUSES.includes(currentTicket.status)) {
      showDelete = false;
    }
  }

  popover.innerHTML = `
    <button type="button" class="table-row-popover-item" onclick="event.stopPropagation(); window.closeTableRowActionPopover(); if (typeof openTicketDetail === 'function') openTicketDetail('${ticketId}', 'detail');">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
      <span>Detail Pengajuan</span>
    </button>
    ${showDelete ? `
    <button type="button" class="table-row-popover-item danger" onclick="event.stopPropagation(); window.closeTableRowActionPopover(); window.handleRowActionDelete('${role}', '${ticketId}');">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" clip-rule="evenodd" d="M8.5 2C7.4 2 6.5 2.9 6.5 4V4.5H3.5C2.67 4.5 2 5.17 2 6C2 6.83 2.67 7.5 3.5 7.5H4.5V17.5C4.5 20 6.5 22 9 22H15C17.5 22 19.5 20 19.5 17.5V7.5H20.5C21.33 7.5 22 6.83 22 6C22 5.17 21.33 4.5 20.5 4.5H17.5V4C17.5 2.9 16.6 2 15.5 2H8.5ZM7 7.5V17.5C7 18.6 7.9 19.5 9 19.5H15C16.1 19.5 17 18.6 17 17.5V7.5H7ZM9.75 10C10.44 10 11 10.56 11 11.25V15.75C11 16.44 10.44 17 9.75 17C9.06 17 8.5 16.44 8.5 15.75V11.25C8.5 10.56 9.06 10 9.75 10ZM14.25 10C14.94 10 15.5 10.56 15.5 11.25V15.75C15.5 16.44 14.94 17 14.25 17C13.56 17 13 16.44 13 15.75V11.25C13 10.56 13.56 10 14.25 10Z"/></svg>
      <span>Hapus</span>
    </button>
    ` : ''}
  `;

  popover.classList.add('open');
  popover.setAttribute('aria-hidden', 'false');
};

window.closeTableRowActionPopover = function () {
  const popover = document.getElementById('tableRowActionPopover');
  if (popover) {
    popover.classList.remove('open');
    popover.setAttribute('aria-hidden', 'true');
    popover._currentTicketId = null;
    popover._currentRole = null;
    popover._triggerBtn = null;
    popover._extraParam1 = null;
    popover._extraParam2 = null;
  }
};

window.handleRowActionDelete = function (role, ticketId, extraParam1, extraParam2) {
  if (role === 'karyawan') {
    if (typeof window.deleteEmpTicket === 'function') window.deleteEmpTicket(ticketId);
  } else if (role === 'approver') {
    if (typeof window.deleteApproverTicket === 'function') window.deleteApproverTicket(ticketId);
  } else if (role === 'security') {
    if (typeof window.deleteSecurityTicket === 'function') window.deleteSecurityTicket(ticketId, 'riwayat');
  } else if (role === 'admin-audit') {
    if (typeof window.deleteAdminAuditLog === 'function') {
      window.deleteAdminAuditLog(ticketId, extraParam1, extraParam2);
    }
  }
};

document.addEventListener('click', (e) => {
  const popover = document.getElementById('tableRowActionPopover');
  if (!popover || !popover.classList.contains('open')) return;
  if (!popover.contains(e.target) && (!popover._triggerBtn || !popover._triggerBtn.contains(e.target))) {
    window.closeTableRowActionPopover();
  }
});

window.addEventListener('scroll', () => {
  const popover = document.getElementById('tableRowActionPopover');
  if (popover && popover.classList.contains('open')) {
    window.closeTableRowActionPopover();
  }
}, { passive: true });

document.addEventListener('DOMContentLoaded', () => {
  initAllTableDragScroll();
});

// Native Date/Time Picker Trigger:
// Membuka kalender / datetime picker secara langsung saat mengklik area mana pun pada input datetime-local, date, atau time (tanpa harus menekan ikon kalender kecil di sisi kanan)
document.addEventListener('click', (e) => {
  const target = e.target;
  if (target && target.tagName === 'INPUT') {
    const type = target.type;
    if (type === 'datetime-local' || type === 'date' || type === 'time') {
      if (!target.disabled && !target.readOnly && typeof target.showPicker === 'function') {
        try {
          target.showPicker();
        } catch (err) {
          // Ignore if user cancelled or picker already open
        }
      }
    }
  }
});

/**
 * Format label tipe izin keluar/kepulangan agar mudah dipahami karyawan
 * @param {string} type
 * @returns {string}
 */
window.formatReturnTypeLabel = function (type) {
  if (!type) return 'Kembali ke Area Kerja';
  const s = String(type).trim();
  if (
    s === 'Pulang Mendahului' ||
    s.includes('Pulang Mendahului') ||
    s.includes('Pulang Lebih Awal') ||
    s.includes('Tidak Kembali') ||
    s === 'Langsung Pulang'
  ) {
    return 'Langsung Pulang';
  }
  if (s === 'Kembali ke Area' || s.includes('Kembali ke Area') || s === 'Keluar Sementara') {
    return 'Kembali ke Area Kerja';
  }
  return s;
};
