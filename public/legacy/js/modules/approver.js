/**
 * SISTEM PERIZINAN KELUAR AREA KARYAWAN - PT Pupuk Kujang Cikampek
 * Approver (Atasan) Module: Dashboard, Antrian Persetujuan, Pelacakan Izin, Approve & Reject Decision Flow
 */

const ICON_CAR_BADGE = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>';
const ICON_WARN_BADGE = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>';
const ICON_ALERT_BADGE = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>';

function cleanPersonName(str) {
  if (!str) return '';
  return str.toLowerCase()
    .replace(/^(ir\.|drs\.|dra\.|dr\.|sertu|kopda|praka|kopral)\s*/gi, '')
    .replace(/,\s*(s\.t\.|m\.t\.|m\.m\.|s\.tr\.|s\.tr\.t\.|s\.si\.|s\.e\.|s\.kom\.|a\.md\.)/gi, '')
    .trim();
}

function getCurrentApproverActor() {
  // Prioritaskan sesi login tab aktif (sessionStorage) agar 2 tab/akun berbeda tidak saling menimpa
  try {
    const sessionUser = typeof window.getKujangCurrentUser === 'function' ? window.getKujangCurrentUser() : null;
    const sRole = sessionUser ? (sessionUser.roleKey || sessionUser.role || '') : '';
    if (sessionUser && sessionUser.nip && (sRole === 'approver' || sRole === 'approver2')) {
      window.activeApproverUser = sessionUser;
      return sessionUser;
    }
  } catch (e) { }

  if (window.activeApproverUser && (window.currentActor === 'approver' || window.currentActor === 'approver2')) {
    return window.activeApproverUser;
  }
  try {
    const savedApprNip = sessionStorage.getItem('KUJANG_ACTIVE_APPR_NIP');
    if (savedApprNip) {
      const users = (typeof window.loadUsers === 'function' ? window.loadUsers() : window.MOCK_USERS) || [];
      const found = users.find(u => u.nip === savedApprNip);
      if (found) {
        window.activeApproverUser = found;
        return found;
      }
    }
  } catch (e) { }
  const ACTORS = window.ACTORS || {};
  const isApprover2 = (window.currentActor === 'approver2');
  if (isApprover2 && ACTORS.approver2 && ACTORS.approver2.name) return ACTORS.approver2;
  if (!isApprover2 && ACTORS.approver && ACTORS.approver.name) return ACTORS.approver;

  const users = (typeof window.loadUsers === 'function' ? window.loadUsers() : window.MOCK_USERS) || [];
  const activeApps = users.filter(u => (u.roleKey === 'approver' || u.roleKey === 'approver2') && u.status === 'Aktif');
  if (isApprover2) {
    const app2 = activeApps.find(u => u.roleKey === 'approver2') || activeApps[1] || activeApps[0];
    if (app2) return app2;
  } else {
    const app1 = activeApps.find(u => u.roleKey === 'approver') || activeApps[0];
    if (app1) return app1;
  }
  return isApprover2
    ? { name: 'Dewi Sartika, S.T., M.M.', title: 'Supervisor Operasional Lapangan (Plt. Manager)', nip: 'PK-2012-0845' }
    : { name: 'Dr. Ahmad Subagja, M.M.', title: 'Manager Produksi Amonia-1A', nip: 'PK-2012-0543' };
}

function isEmergencyQrScanMethod(t) {
  if (!t) return false;
  if (t.selectedMethod === 'facescan') return true;
  const note = String(t.approverNote || '').toLowerCase();
  return note.includes('tunjukkan qr') || note.includes('scan qr') || note.includes('menunjukkan qr') || note.includes('facescan');
}

function isTicketAssignedToCurrentApprover(ticket) {
  if (!ticket) return false;
  const currentActor = getCurrentApproverActor();
  const aName = (currentActor.name || '').trim();
  const aNip = (currentActor.nip || '').trim();
  const cActorName = cleanPersonName(aName);

  // Jika tiket telah dialihkan/dilimpahkan persetujuannya (reassignedTo):
  // HANYA atasan yang dituju pelimpahan (reassignedTo) yang berhak menyetujui di Antrian Persetujuan.
  // Atasan langsung pemohon TIDAK BISA memutuskan izin jika sudah dialihkan, melainkan hanya memantau status di menu Pelacakan.
  if (ticket.reassignedTo) {
    if (ticket.reassignedToNip && aNip && ticket.reassignedToNip === aNip) return true;
    const cReassignedTo = cleanPersonName(ticket.reassignedTo);
    if (cReassignedTo && cActorName && (cReassignedTo === cActorName || cReassignedTo.includes(cActorName) || cActorName.includes(cReassignedTo))) {
      return true;
    }
    return false;
  }

  // Jika tidak dialihkan, cek apakah tiket ditujukan ke Atasan ini:
  // 1. Direct NIP match (Paling presisi & terisolasi singular)
  if (ticket.approverNip && aNip) {
    return ticket.approverNip === aNip;
  }

  // 2. Direct name match (hanya untuk tiket legacy tanpa approverNip)
  const cTargetApprover = cleanPersonName(ticket.approverName);
  if (cTargetApprover && cActorName) {
    if (cTargetApprover === cActorName || cTargetApprover.includes(cActorName) || cActorName.includes(cTargetApprover)) {
      return true;
    }
  }

  // Akun terisolasi presisi: tidak ada fallback lintas akun (misal Ahmad Subagja tidak boleh masuk ke Dewi Sartika)
  return false;
}

function isTicketReassignedFromCurrentApprover(ticket) {
  if (!ticket) return false;
  // Jika tiket saat ini sedang ditujukan/dialihkan ke atasan ini (termasuk dialihkan kembali), maka bukan reassigned away
  if (isTicketAssignedToCurrentApprover(ticket)) {
    return false;
  }
  const currentActor = getCurrentApproverActor();
  const aName = (currentActor.name || '').trim();
  const aNip = (currentActor.nip || '').trim();
  const cActorName = cleanPersonName(aName);
  const cFromName = cleanPersonName(ticket.reassignedFrom);

  // 1. Jika tiket memiliki catatan pengalihan resmi (reassignedFrom)
  if (ticket.reassignedFrom) {
    if (ticket.reassignedFromNip && aNip && ticket.reassignedFromNip === aNip) return true;
    if (cFromName && cActorName && (cFromName === cActorName || cFromName.includes(cActorName) || cActorName.includes(cFromName))) {
      return true;
    }
  }

  // 2. Jika tiket diajukan oleh bawahan langsung, tetapi pemohon memilih atasan lain (dialihkan sejak awal):
  if (!isTicketAssignedToCurrentApprover(ticket)) {
    if (ticket.directSupervisorNip && aNip && ticket.directSupervisorNip === aNip) return true;
    const cDirectSup = cleanPersonName(ticket.directSupervisor);
    if (cDirectSup && cActorName && (cDirectSup === cActorName || cDirectSup.includes(cActorName) || cActorName.includes(cDirectSup))) {
      return true;
    }
    // Fallback: cek data master user pemohon jika directSupervisor belum tersimpan di objek tiket
    if (ticket.applicantNip) {
      const allUsers = (typeof window.loadUsers === 'function' ? window.loadUsers() : window.MOCK_USERS) || [];
      const u = allUsers.find(x => x.nip === ticket.applicantNip);
      if (u) {
        if (u.directSupervisorNip && aNip && u.directSupervisorNip === aNip) return true;
        const uSup = cleanPersonName(u.directSupervisor || u.supervisor || '');
        if (uSup && cActorName && (uSup === cActorName || uSup.includes(cActorName) || cActorName.includes(uSup))) {
          return true;
        }
      }
    }
  }

  return false;
}

// Cek apakah tiket dialihkan dari atasan lain ke atasan aktif saat ini (Incoming Reassignment - Kelompok 2)
function isTicketIncomingReassigned(ticket) {
  if (!ticket) return false;
  // Wajib saat ini ditugaskan ke atasan aktif (atasan ini yang memiliki wewenang putusan)
  if (!isTicketAssignedToCurrentApprover(ticket)) return false;

  const currentActor = (typeof getCurrentApproverActor === 'function') ? getCurrentApproverActor() : { name: '', nip: '' };
  const aNip = (currentActor.nip || '').trim();
  const cActorName = cleanPersonName(currentActor.name || '');

  // 1. Memiliki catatan pengalihan resmi (reassignedFrom, reassignedStatusLabel, reassignedBackTo)
  if (ticket.reassignedFrom || ticket.reassignedStatusLabel || ticket.reassignedBackTo) {
    if (ticket.reassignedFromNip && aNip && ticket.reassignedFromNip !== aNip) return true;
    const cFrom = cleanPersonName(ticket.reassignedFrom);
    if (cFrom && cActorName && cFrom !== cActorName && !cFrom.includes(cActorName) && !cActorName.includes(cFrom)) return true;
    if (ticket.reassignedStatusLabel || ticket.reassignedBackTo) return true;
  }

  // 2. Pemohon memiliki atasan langsung yang berbeda dengan atasan aktif saat ini
  if (ticket.directSupervisorNip && aNip && ticket.directSupervisorNip !== aNip) {
    return true;
  }
  if (ticket.directSupervisor) {
    const cDirectSup = cleanPersonName(ticket.directSupervisor);
    if (cDirectSup && cActorName && cDirectSup !== cActorName && !cDirectSup.includes(cActorName) && !cActorName.includes(cDirectSup)) {
      return true;
    }
  }

  // 3. Fallback master users (jika directSupervisor tidak tersimpan di objek tiket)
  if (ticket.applicantNip) {
    const allUsers = (typeof window.loadUsers === 'function' ? window.loadUsers() : window.MOCK_USERS) || [];
    const u = allUsers.find(x => x.nip === ticket.applicantNip);
    if (u) {
      if (u.directSupervisorNip && aNip && u.directSupervisorNip !== aNip) return true;
      const uSup = cleanPersonName(u.directSupervisor || u.supervisor || '');
      if (uSup && cActorName && uSup !== cActorName && !uSup.includes(cActorName) && !cActorName.includes(uSup)) {
        return true;
      }
    }
  }

  return false;
}
window.isTicketIncomingReassigned = isTicketIncomingReassigned;

// Cek apakah tiket diajukan langsung kepada atasan aktif (Direct Assigned - Kelompok 1)
function isTicketDirectAssigned(ticket) {
  if (!ticket) return false;
  if (!isTicketAssignedToCurrentApprover(ticket)) return false;
  return !isTicketIncomingReassigned(ticket);
}
window.isTicketDirectAssigned = isTicketDirectAssigned;

// Cek apakah tiket bawahan dialihkan ke atasan lain (Outgoing Reassignment - Kelompok 3)
function isTicketOutgoingReassigned(ticket) {
  if (!ticket) return false;
  if (isTicketAssignedToCurrentApprover(ticket)) return false;
  return isTicketReassignedFromCurrentApprover(ticket);
}
window.isTicketOutgoingReassigned = isTicketOutgoingReassigned;

// Helper check: apakah anggota rombongan dinas merupakan bawahan atasan aktif saat ini
function isMemberMySubordinate(m, aNip, cActorName) {
  if (!m || m.status === 'batal') return false;
  if (m.supervisorNip && aNip && m.supervisorNip === aNip) return true;
  if (m.supervisor) {
    const cSup = cleanPersonName(m.supervisor);
    if (cSup && cActorName && (cSup === cActorName || cSup.includes(cActorName) || cActorName.includes(cSup))) return true;
  }
  const allUsers = (typeof window.loadUsers === 'function' ? window.loadUsers() : window.MOCK_USERS) || [];
  const u = allUsers.find(x => x.nip === m.nip);
  if (u) {
    if (u.directSupervisorNip && aNip && u.directSupervisorNip === aNip) return true;
    const uSup = cleanPersonName(u.directSupervisor || u.supervisor || '');
    if (uSup && cActorName && (uSup === cActorName || uSup.includes(cActorName) || cActorName.includes(uSup))) return true;
  }
  return false;
}
window.isMemberMySubordinate = isMemberMySubordinate;

// Cek apakah tiket ini berada di bawah naungan atasan aktif saat ini (Menu Pelacakan & Riwayat)
// Setiap akun tunggal terisolasi presisi: Atasan Langsung HANYA bisa memantau status bawahannya
function isTicketUnderMySupervision(ticket) {
  if (!ticket) return false;
  const currentActor = getCurrentApproverActor();
  const aName = (currentActor.name || '').trim();
  const aNip = (currentActor.nip || '').trim();
  const cActorName = cleanPersonName(aName);

  // 1. Jika tiket memang ditugaskan langsung untuk diputuskan atasan ini
  if (isTicketAssignedToCurrentApprover(ticket)) return true;

  // 2. Karyawan bawahan langsung berdasarkan ticket.directSupervisor
  // Jika dialihkan ke atasan lain, Atasan Langsung tetap berhak memantau perjalanan status bawahannya di Pelacakan/Riwayat
  if (ticket.directSupervisorNip && aNip && ticket.directSupervisorNip === aNip) {
    return true;
  }
  const cSupervisor = cleanPersonName(ticket.directSupervisor);
  if (cSupervisor && cActorName && (cSupervisor === cActorName || cSupervisor.includes(cActorName) || cActorName.includes(cSupervisor))) {
    return true;
  }

  // 3. Jika permohonan pernah dialihkan dari atasan ini
  if (isTicketReassignedFromCurrentApprover(ticket)) {
    return true;
  }

  // 4. Jika salah satu anggota rombongan dinas aktif adalah bawahan langsung atasan ini (Tembusan Pengawasan)
  if (ticket.isGroupDinas && Array.isArray(ticket.members) && ticket.members.length > 0) {
    const hasMySubordinateMember = ticket.members.some(m => isMemberMySubordinate(m, aNip, cActorName));
    if (hasMySubordinateMember) return true;
  }

  return false;
}
window.isTicketUnderMySupervision = isTicketUnderMySupervision;

// Cek apakah tiket dihapus khusus oleh atasan yang sedang aktif (riwayat terpisah dinamis per NIP atasan)
function isDeletedByCurrentApprover(ticket) {
  if (!ticket) return false;
  const currentApprover = (typeof getCurrentApproverActor === 'function') ? getCurrentApproverActor() : null;
  const nip = currentApprover ? currentApprover.nip : null;
  if (nip && Array.isArray(ticket.deletedByApproverNips)) {
    if (ticket.deletedByApproverNips.includes(nip)) return true;
  }
  const isApprover2 = (window.currentActor === 'approver2');
  return isApprover2 ? Boolean(ticket.deletedByApprover2) : Boolean(ticket.deletedByApprover1);
}
window.isDeletedByCurrentApprover = isDeletedByCurrentApprover;

function updateApproverMetrics() {
  const ticketsList = window.ticketsList || [];
  const currentApprover = getCurrentApproverActor();

  const pendingInitial = ticketsList.filter(t =>
    t.status !== 'Dibatalkan' &&
    t.status !== 'Ditolak' &&
    t.status !== 'Selesai' &&
    (t.status === 'Menunggu Persetujuan' || t.status === 'Menunggu Otorisasi Darurat' || t.status === 'Menunggu Verifikasi Atasan') &&
    isTicketAssignedToCurrentApprover(t)
  ).length;

  const pendingExtensions = ticketsList.filter(t =>
    (t.status === 'Sedang di Luar' || t.status === 'Terlambat') &&
    t.pendingExtension &&
    t.pendingExtension.status === 'Menunggu Persetujuan' &&
    t.status !== 'Menunggu Verifikasi Atasan' &&
    isTicketAssignedToCurrentApprover(t)
  ).length;

  const directOnlyCount = ticketsList.filter(t =>
    t.status !== 'Dibatalkan' &&
    t.status !== 'Ditolak' &&
    t.status !== 'Selesai' &&
    isTicketDirectAssigned(t) &&
    (t.status === 'Menunggu Persetujuan' ||
      t.status === 'Menunggu Otorisasi Darurat' ||
      t.status === 'Menunggu Verifikasi Atasan' ||
      (t.pendingExtension && t.pendingExtension.status === 'Menunggu Persetujuan'))
  ).length;

  // Tiket bawahan langsung yang dialihkan ke atasan lain
  const reassignedAwayCount = ticketsList.filter(t =>
    t.status !== 'Dibatalkan' &&
    t.status !== 'Ditolak' &&
    t.status !== 'Selesai' &&
    isTicketReassignedFromCurrentApprover(t) &&
    (t.status === 'Menunggu Persetujuan' || t.status === 'Menunggu Otorisasi Darurat')
  ).length;

  const aNip = (currentApprover.nip || '').trim();
  const cActorName = cleanPersonName(currentApprover.name || '');

  // Tiket dinas kantor bersama di mana salah satu anggota aktif adalah bawahan langsung atasan ini (tembusan pengawasan)
  const memberDinasPendingCount = ticketsList.filter(t =>
    t.status !== 'Dibatalkan' &&
    t.status !== 'Ditolak' &&
    t.status !== 'Selesai' &&
    !isTicketAssignedToCurrentApprover(t) &&
    !isTicketReassignedFromCurrentApprover(t) &&
    (t.status === 'Menunggu Persetujuan' || t.status === 'Menunggu Otorisasi Darurat') &&
    t.isGroupDinas &&
    Array.isArray(t.members) &&
    t.members.some(m => isMemberMySubordinate(m, aNip, cActorName))
  ).length;

  const directPending = pendingInitial + pendingExtensions;
  const totalQueue = directPending + reassignedAwayCount + memberDinasPendingCount;

  const approved = ticketsList.filter(t => t.status === 'Disetujui' && isTicketAssignedToCurrentApprover(t)).length;
  const rejected = ticketsList.filter(t => t.status === 'Ditolak' && isTicketAssignedToCurrentApprover(t)).length;
  const total = ticketsList.filter(t => isTicketAssignedToCurrentApprover(t)).length;

  const statAppPending = document.getElementById('statAppPending');
  const statAppApproved = document.getElementById('statAppApproved');
  const statAppRejected = document.getElementById('statAppRejected');
  const statAppTotal = document.getElementById('statAppTotal');

  if (statAppPending) statAppPending.textContent = totalQueue;
  if (statAppApproved) statAppApproved.textContent = approved;
  if (statAppRejected) statAppRejected.textContent = rejected;
  if (statAppTotal) statAppTotal.textContent = total;

  const sidebarPendingBadge = document.getElementById('sidebarPendingBadge');
  const headingPendingBadge = document.getElementById('headingPendingBadge');
  const bnavPendingBadge = document.getElementById('bnavPendingBadge');

  if (sidebarPendingBadge) {
    sidebarPendingBadge.textContent = totalQueue;
    sidebarPendingBadge.style.display = totalQueue > 0 ? 'inline-block' : 'none';
  }
  if (headingPendingBadge && window.currentApproverNav !== 'antrian') {
    headingPendingBadge.textContent = directOnlyCount;
    headingPendingBadge.style.display = directOnlyCount > 0 ? 'inline-flex' : 'none';
  }
  if (bnavPendingBadge) {
    bnavPendingBadge.textContent = totalQueue;
    bnavPendingBadge.style.display = totalQueue > 0 ? 'inline-block' : 'none';
  }
}

function renderApproverDashboard() {
  updateApproverMetrics();

  // Dynamic approver header based on active role (Ir. Hendra Gunawan vs Dewi Sartika)
  const approverHeroSub = document.getElementById('approverHeroSub');
  const approverProfilePill = document.getElementById('approverProfilePill');
  const ACTORS = window.ACTORS || {};
  const isApprover2 = (window.currentActor === 'approver2');
  const activeUser = (typeof window.getKujangCurrentUser === 'function' ? window.getKujangCurrentUser() : null) || window.activeApproverUser;
  const currentApproverActor = (activeUser && (activeUser.roleKey === (isApprover2 ? 'approver2' : 'approver') || activeUser.role === (isApprover2 ? 'approver2' : 'approver')))
    ? activeUser
    : (isApprover2 ? (ACTORS.approver2 || { name: 'Dewi Sartika, S.T., M.M.', title: 'Supervisor Operasional Lapangan (Plt. Manager)' }) : (ACTORS.approver || { name: 'Ir. Hendra Gunawan, M.T.', title: 'Manager Rekayasa & Pemeliharaan' }));

  const appHeroGreeting = document.getElementById('appHeroGreeting');
  if (appHeroGreeting) {
    const nowH = new Date().getHours();
    let timeGreeting = 'pagi';
    if (nowH >= 11 && nowH < 15) timeGreeting = 'siang';
    else if (nowH >= 15 && nowH < 18) timeGreeting = 'sore';
    else if (nowH >= 18 || nowH < 5) timeGreeting = 'malam';
    appHeroGreeting.innerHTML = `Selamat ${timeGreeting}, ${window.renderUserPhoto(currentApproverActor.name, 32)} <span>${currentApproverActor.name}</span>`;
  }

  if (approverHeroSub) {
    const roleLabel = isApprover2 ? 'Atasan 2 (Supervisor / Plt)' : 'Atasan 1 (Manager)';
    const dept = currentApproverActor.department || 'Departemen Rekayasa & Pemeliharaan';
    approverHeroSub.textContent = `${roleLabel} | ${dept} | Prinsip: No Approval, No Exit`;
  }
  if (approverProfilePill) {
    approverProfilePill.textContent = `Approver: ${currentApproverActor.name} (${isApprover2 ? 'Atasan 2 / Supervisor' : 'Atasan 1 / Manager'})`;
  }

  const ticketsList = window.ticketsList || [];
  const waitingVerificationTickets = ticketsList.filter(t => t.status === 'Menunggu Verifikasi Atasan' && isTicketAssignedToCurrentApprover(t));
  const pendingTickets = ticketsList.filter(t => !t.isEmergency && !(t.id && t.id.startsWith('TK-EMG-')) && t.status === 'Menunggu Persetujuan' && isTicketAssignedToCurrentApprover(t));
  const pendingExtensions = ticketsList.filter(t => (t.status === 'Sedang di Luar' || t.status === 'Terlambat') && t.pendingExtension && t.pendingExtension.status === 'Menunggu Persetujuan' && t.status !== 'Menunggu Verifikasi Atasan' && isTicketAssignedToCurrentApprover(t));
  const outsideTickets = ticketsList.filter(t => !isDeletedByCurrentApprover(t) && (t.status === 'Sedang di Luar' || t.status === 'Terlambat') && isTicketUnderMySupervision(t));
  const lockedEmergencyTickets = ticketsList.filter(t => t.isEmergency && t.status === 'Menunggu Otorisasi Darurat' && isTicketAssignedToCurrentApprover(t));
  const activeEmergencyTickets = ticketsList.filter(t => (t.isEmergency || (t.id && t.id.startsWith('TK-EMG'))) && !t.emergencyLocked && (t.status === 'Disetujui' || t.status === 'Sedang di Luar' || t.status === 'Terlambat') && isTicketAssignedToCurrentApprover(t));
  const emergencyTickets = ticketsList.filter(t => (t.isEmergency || (t.id && t.id.startsWith('TK-EMG'))) && t.status !== 'Selesai' && t.status !== 'Ditolak' && t.status !== 'Dibatalkan' && isTicketAssignedToCurrentApprover(t));

  // Update Hero Strip (Identik Gambar 1 Karyawan)
  const appHeroStripStatus = document.getElementById('appHeroStripStatus');
  const appHeroStripSub = document.getElementById('appHeroStripSub');
  if (appHeroStripStatus && appHeroStripSub) {
    const pendingCount = pendingTickets.length + pendingExtensions.length + lockedEmergencyTickets.length + waitingVerificationTickets.length;
    if (pendingCount > 0) {
      appHeroStripStatus.textContent = `Status Antrean: ${pendingCount} Pengajuan Menunggu Keputusan`;
      appHeroStripSub.textContent = `Tinjau dan berikan keputusan perizinan karyawan bawahan.`;
    } else {
      appHeroStripStatus.textContent = `Status Antrean: Tidak Ada Pengajuan Menunggu`;
      appHeroStripSub.textContent = `Semua pengajuan izin bawahan telah diproses secara tepat waktu.`;
    }
  }

  const approverUrgentBanner = document.getElementById('approverUrgentBanner');
  const approverDashboardPendingList = document.getElementById('approverDashboardPendingList');
  const approverDashboardOutsideList = document.getElementById('approverDashboardOutsideList');

  // Pengajuan yang dialihkan dari atasan ini ke atasan lain (hanya yang masih aktif / belum final)
  const reassignedAwayTickets = ticketsList.filter(t =>
    isTicketReassignedFromCurrentApprover(t) &&
    t.status !== 'Selesai' &&
    t.status !== 'Ditolak' &&
    t.status !== 'Dibatalkan' &&
    t.status !== 'Kedaluwarsa' &&
    t.status !== 'Kadaluwarsa'
  );

  // Urgent Attention Banner (dihapus sesuai permintaan agar dashboard bersih)
  if (approverUrgentBanner) {
    approverUrgentBanner.innerHTML = '';
    approverUrgentBanner.style.display = 'none';
  }

  // Pending queue quick inline list (Verifikasi Tiba + Permohonan Darurat + Initial approvals + Extension requests)
  if (approverDashboardPendingList) {
    if (waitingVerificationTickets.length === 0 && lockedEmergencyTickets.length === 0 && pendingTickets.length === 0 && pendingExtensions.length === 0 && reassignedAwayTickets.length === 0) {
      approverDashboardPendingList.innerHTML = `
        <div style="padding: 1.5rem; text-align: center; color: var(--text-secondary); font-size: 0.85rem;">
          Tidak ada antrian izin yang menunggu keputusan. Semua beres!
        </div>
      `;
    } else {
      let html = '';
      let renderedFeedCount = 0;
      const MAX_DASHBOARD_FEED = 10;

      // Render Verifikasi Kedatangan (Tap In Gerbang / Bukti Foto Karyawan)
      waitingVerificationTickets.forEach(t => {
        if (renderedFeedCount >= MAX_DASHBOARD_FEED) return;
        renderedFeedCount++;
        const hasProofPhoto = Boolean(t.arrivalProofPhoto);
        html += `
          <div class="feed-item" style="border: 1px solid var(--border-color, #e2e8f0); background: #ffffff; flex-direction: column; align-items: stretch; gap: 0.65rem; padding: 0.85rem; border-radius: 8px; margin-bottom: 0.65rem;">
            <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.4rem;">
              <div style="display: flex; align-items: center; gap: 0.5rem;">
                <span class="card-id-num" style="font-size: 0.85rem;">${t.id}</span>
                ${window.getStatusPill(t.status, t)}
              </div>
              <span style="font-size: 0.72rem; color: #475569; font-weight: 700;">Tap In: ${t.tapInTime || t.arrivalReportedTime || 'Terkunci'}</span>
            </div>
            <div style="font-size: 0.825rem; color: var(--text-primary); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; text-overflow: ellipsis; word-break: break-word;">
              <strong>${t.applicantName || 'Pemohon'}</strong> (${t.applicantNip || '-'}) — Tujuan: <strong>${typeof window.formatCleanCardText === 'function' ? window.formatCleanCardText(t.destination, '-') : (t.destination || '-')}</strong>
            </div>
            <div style="font-size: 0.775rem; color: #334155; line-height: 1.4;">
              ${hasProofPhoto
            ? `Karyawan mengirim ulang <strong>Foto Bukti Kedatangan (Putaran #${t.arrivalRejectionRound || 1})</strong>. Periksa foto &amp; konfirmasi kembali:`
            : `Personel telah melakukan Tap In di gerbang. Periksa kehadiran fisik di ruangan kerja:`}
            </div>
            ${hasProofPhoto ? `
              <div class="proof-photo-review-card" style="display: flex; gap: 0.65rem; align-items: center; padding: 0.55rem 0.65rem; border-radius: 8px; background: #ffffff; border: 1px solid var(--border-color, #e2e8f0);">
                <img src="${t.arrivalProofPhoto}" alt="Foto Bukti Kedatangan" class="proof-photo-thumb" onclick="event.stopPropagation(); if(typeof window.viewArrivalProofPhoto==='function') window.viewArrivalProofPhoto('${t.id}')" title="Klik untuk perbesar foto bukti">
                <div style="flex: 1; min-width: 0; font-size: 0.72rem; line-height: 1.4;">
                  <div style="font-weight: 800; color: var(--text-primary, #0f172a);">Foto Bukti Real-Time</div>
                  <div style="color: #64748b;">Oleh: <strong>${t.arrivalProofBy || t.applicantName || 'Karyawan'}</strong></div>
                  <div style="color: #059669; font-weight: 700;">${t.arrivalProofAt || '-'}</div>
                </div>
              </div>
            ` : ''}
            <div style="display: flex; justify-content: flex-end; gap: 0.4rem; flex-wrap: wrap; padding-top: 0.45rem; border-top: 1px solid rgba(59, 130, 246, 0.25);">
              <button type="button" class="btn-card-detail" style="width: 32px; height: 32px; padding: 0; display: inline-flex; align-items: center; justify-content: center; border-radius: 8px;" onclick="openTicketDetail('${t.id}', 'detail')" title="Detail Pengajuan" aria-label="Detail Pengajuan"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width: 18px; height: 18px; flex-shrink: 0;"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg></button>
              <button type="button" class="btn-reject" style="width: 32px; height: 32px; padding: 0; display: inline-flex; align-items: center; justify-content: center; font-size: 0.85rem; font-weight: 800; background: #dc2626; color: #ffffff; border: 1px solid #dc2626; border-radius: 8px;" onclick="window.rejectArrivalByApprover('${t.id}')" title="Belum Tiba" aria-label="Belum Tiba">✕</button>
              <button type="button" class="btn-approve" style="width: 32px; height: 32px; padding: 0; display: inline-flex; align-items: center; justify-content: center; font-size: 0.85rem; font-weight: 800; border-radius: 8px;" onclick="window.confirmArrivalByApprover('${t.id}')" title="Ya, Sudah Tiba" aria-label="Ya, Sudah Tiba">✓</button>
            </div>
          </div>
        `;
      });

      // Render Permohonan Izin Darurat di paling atas Antrean Persetujuan Cepat (Priority 1)
      lockedEmergencyTickets.forEach(emg => {
        if (renderedFeedCount >= MAX_DASHBOARD_FEED) return;
        renderedFeedCount++;
        const isFaceScanMethod = isEmergencyQrScanMethod(emg);
        html += `
          <div class="feed-item" style="border: 1px solid #fecdd3; background: #fff1f2; flex-direction: column; align-items: stretch; gap: 0.65rem; padding: 0.85rem; border-radius: 8px; margin-bottom: 0.65rem;">
            <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.4rem;">
              <div style="display: flex; align-items: center; gap: 0.5rem;">
                <span class="card-id-num" style="font-size: 0.85rem; color: #9f1239; font-weight: 800;">${emg.id}</span>
                <span class="tag-badge" style="background: #fee2e2; color: #b91c1c; font-weight: 800; font-size: 0.7rem; border: 1px solid #fca5a5;">PERMOHONAN IZIN DARURAT</span>
              </div>
              <span class="status-pill emergency-locked" style="font-size: 0.65rem; padding: 2px 8px;">QR TERKUNCI</span>
            </div>
            <div style="font-size: 0.825rem; color: #881337; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; text-overflow: ellipsis; line-height: 1.4; word-break: break-word;" title="${typeof window.formatCleanCardText === 'function' ? window.formatCleanCardText(emg.destination, '-') : ''}">
              <span style="display:inline-flex; align-items:center; gap:6px; vertical-align: middle;">${window.renderUserPhoto(emg.applicantName, 22)} <strong>${emg.applicantName}</strong></span> (${emg.applicantNip || 'PK-2024-8841'}) — Tujuan: <strong>${typeof window.formatCleanCardText === 'function' ? window.formatCleanCardText(emg.destination, '-') : (emg.destination || '-')}</strong>
            </div>
            <div style="font-size: 0.775rem; color: #9f1239; background: #ffe4e6; padding: 0.4rem 0.6rem; border-radius: 6px; border: 1px solid #fecdd3; line-height: 1.4;">
              <div style="display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; text-overflow: ellipsis; word-break: break-word;" title="${typeof window.formatCleanCardText === 'function' ? window.formatCleanCardText(emg.reason, '-') : ''}">
                <strong>Alasan Kedaruratan:</strong> "${typeof window.formatCleanCardText === 'function' ? window.formatCleanCardText(emg.reason, '-') : (emg.reason || '-')}"
              </div>
            </div>
            <div style="font-size: 0.75rem; color: ${isFaceScanMethod ? '#7e22ce' : '#047857'}; font-weight: 700;">
              ${isFaceScanMethod ? 'Metode: Tunjukkan QR ke Atasan (Scan QR Karyawan di Lokasi)' : 'Metode: Persetujuan Langsung via Aplikasi'}
            </div>
            <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 0.25rem; padding-top: 0.5rem; border-top: 1px solid #fecdd3; flex-wrap: wrap; gap: 0.5rem;">
              <span style="font-size: 0.725rem; color: #9f1239; font-family: var(--font-mono);">
                Diajukan: ${typeof window.formatDisplayCreatedDate === 'function' ? window.formatDisplayCreatedDate(emg.createdAt) : emg.createdAt}
              </span>
              <div style="display: flex; gap: 0.35rem; align-items: center;">
                <button class="btn-card-detail" style="width: 32px; height: 32px; padding: 0; display: inline-flex; align-items: center; justify-content: center; border-radius: 8px;" onclick="openTicketDetail('${emg.id}', 'detail')" title="Detail Pengajuan" aria-label="Detail Pengajuan"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width: 18px; height: 18px; flex-shrink: 0;"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg></button>
                ${isFaceScanMethod ? `
                  <button type="button" style="height: 32px; padding: 0 10px; display: inline-flex; align-items: center; justify-content: center; gap: 4px; font-size: 0.75rem; font-weight: 700; background: #2563eb; color: #ffffff; border: none; border-radius: 8px; cursor: pointer;" onclick="window.openApproverEmergencyQrModal('${emg.id}')" title="Scan QR Karyawan">
                    Scan QR Karyawan
                  </button>
                ` : `
                  <button class="btn-reject" style="width: 32px; height: 32px; padding: 0; display: inline-flex; align-items: center; justify-content: center; font-size: 0.85rem; font-weight: 800; border-radius: 8px;" onclick="openRejectModal('${emg.id}')" title="Tolak" aria-label="Tolak">✕</button>
                  <button class="btn-approve" style="width: 32px; height: 32px; padding: 0; display: inline-flex; align-items: center; justify-content: center; font-size: 0.85rem; font-weight: 800; border-radius: 8px;" onclick="openApproveModal('${emg.id}')" title="Setujui" aria-label="Setujui">✓</button>
                `}
              </div>
            </div>
          </div>
        `;
      });

      // Render perpanjangan waktu terlebih dahulu (urgent)
      pendingExtensions.forEach(t => {
        if (renderedFeedCount >= MAX_DASHBOARD_FEED) return;
        renderedFeedCount++;
        html += `
          <div class="feed-item approver-feed-warning" style="flex-direction: column; align-items: stretch; gap: 0.65rem;">
            <div style="display: flex; justify-content: space-between; align-items: center;">
              <div style="display: flex; align-items: center; gap: 0.5rem;">
                <span class="card-id-num" style="font-size: 0.85rem;">${t.id}</span>
                <span class="tag-badge badge-warning" style="font-weight: 800; font-size: 0.7rem;">⏱️ PERPANJANGAN WAKTU</span>
              </div>
              <span class="tag-badge badge-outside" style="font-weight: 700;">Sedang di Luar</span>
            </div>
            <div style="font-size: 0.825rem; color: var(--text-primary);">
              <strong>${t.applicantName || 'Budi Pratama'}</strong> (${t.applicantNip || 'PK-2024-8841'}) — Tujuan: <strong style="max-width: 160px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; display: inline-block; vertical-align: bottom;" title="${typeof window.formatCleanCardText === 'function' ? window.formatCleanCardText(t.destination, '-') : ''}">${typeof window.formatCleanCardText === 'function' ? window.formatCleanCardText(t.destination, '-') : (t.destination || '-')}</strong>
            </div>
            <div class="approver-detail-callout warning" style="border-radius: 6px; padding: 0.5rem 0.75rem; font-size: 0.775rem; line-height: 1.45;">
              <div><strong>Estimasi Kembali Semula:</strong> ${t.estimatedReturn ? t.estimatedReturn.replace('T', ' ') : '-'}</div>
              <div><strong>Permohonan Waktu Baru:</strong> <strong class="callout-highlight">${t.pendingExtension.newEstimatedReturn.replace('T', ' ')}</strong></div>
              <div style="margin-top: 2px; max-width: 240px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${typeof window.formatCleanCardText === 'function' ? window.formatCleanCardText(t.pendingExtension.reason, '-') : ''}"><strong>Alasan:</strong> "${typeof window.formatCleanCardText === 'function' ? window.formatCleanCardText(t.pendingExtension.reason, '-') : (t.pendingExtension.reason || '-')}"</div>
            </div>
            <div class="approver-feed-footer" style="display: flex; justify-content: space-between; align-items: center; margin-top: 0.25rem; padding-top: 0.5rem; flex-wrap: wrap; gap: 0.5rem;">
              <span style="font-size: 0.725rem; color: var(--text-muted);">
                Diajukan: ${t.pendingExtension.requestedAt}
              </span>
              <div style="display: flex; gap: 0.35rem; align-items: center;">
                <button class="btn-card-detail" style="width: 32px; height: 32px; padding: 0; display: inline-flex; align-items: center; justify-content: center; border-radius: 8px;" onclick="openTicketDetail('${t.id}', 'detail')" title="Detail Pengajuan" aria-label="Detail Pengajuan"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width: 18px; height: 18px; flex-shrink: 0;"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg></button>
                <button class="btn-reject" style="width: 32px; height: 32px; padding: 0; display: inline-flex; align-items: center; justify-content: center; font-size: 0.85rem; font-weight: 800; border-radius: 8px;" onclick="openRejectExtensionModal('${t.id}')" title="Tolak" aria-label="Tolak">✕</button>
                <button class="btn-approve" style="width: 32px; height: 32px; padding: 0; display: inline-flex; align-items: center; justify-content: center; font-size: 0.85rem; font-weight: 800; border-radius: 8px;" onclick="approveExtensionRequest('${t.id}')" title="Setujui" aria-label="Setujui">✓</button>
              </div>
            </div>
          </div>
        `;
      });

      // Render regular pending tickets
      pendingTickets.forEach(t => {
        if (renderedFeedCount >= MAX_DASHBOARD_FEED) return;
        renderedFeedCount++;
        html += `
          <div class="feed-item" style="flex-direction: column; align-items: stretch; gap: 0.65rem;">
            <div style="display: flex; justify-content: space-between; align-items: center;">
              <div style="display: flex; align-items: center; gap: 0.5rem;">
                <span class="card-id-num" style="font-size: 0.85rem;">${t.id}</span>
                <span style="font-weight: 700; font-size: 0.75rem; color: ${t.category === 'Dinas Kantor' ? '#059669' : '#d97706'};">${t.category}</span>
              </div>
              ${window.getStatusPill(t.status, t)}
            </div>
            <div style="font-size: 0.825rem; color: var(--text-primary);">
              <strong>${t.applicantName || 'Budi Pratama'}</strong> (${t.applicantNip || 'PK-2024-8841'}) — Tujuan: <strong style="max-width: 220px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; display: inline-block; vertical-align: bottom;" title="${typeof window.formatCleanCardText === 'function' ? window.formatCleanCardText(t.destination, '-') : ''}">${typeof window.formatCleanCardText === 'function' ? window.formatCleanCardText(t.destination, '-') : (t.destination || '-').replace(/\r?\n+/g, ' ')}</strong>
            </div>
            <div style="font-size: 0.775rem; color: var(--text-secondary); line-height: 1.4; max-width: 240px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${typeof window.formatCleanCardText === 'function' ? window.formatCleanCardText(t.reason, '-') : ''}">
              "${typeof window.formatCleanCardText === 'function' ? window.formatCleanCardText(t.reason, '-') : (t.reason || '-')}"
            </div>
            <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 0.25rem; padding-top: 0.5rem; border-top: 1px solid #f1f5f9; flex-wrap: wrap; gap: 0.5rem;">
              <span style="font-size: 0.725rem; color: var(--text-muted); font-family: var(--font-mono);">
                Keluar: ${t.plannedExit.replace('T', ' ')}
              </span>
              <div style="display: flex; gap: 0.35rem; align-items: center;">
                <button class="btn-card-detail" style="width: 32px; height: 32px; padding: 0; display: inline-flex; align-items: center; justify-content: center; border-radius: 8px;" onclick="openTicketDetail('${t.id}', 'detail')" title="Detail Pengajuan" aria-label="Detail Pengajuan"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width: 18px; height: 18px; flex-shrink: 0;"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg></button>
                <button class="btn-reject" style="width: 32px; height: 32px; padding: 0; display: inline-flex; align-items: center; justify-content: center; font-size: 0.85rem; font-weight: 800; border-radius: 8px;" onclick="openRejectModal('${t.id}')" title="Tolak" aria-label="Tolak">✕</button>
                <button class="btn-approve" style="width: 32px; height: 32px; padding: 0; display: inline-flex; align-items: center; justify-content: center; font-size: 0.85rem; font-weight: 800; border-radius: 8px;" onclick="openApproveModal('${t.id}')" title="Setujui" aria-label="Setujui">✓</button>
              </div>
            </div>
          </div>
        `;
      });

      // Render reassigned away tickets (so former approver can monitor them directly in feed)
      reassignedAwayTickets.forEach(t => {
        if (renderedFeedCount >= MAX_DASHBOARD_FEED) return;
        renderedFeedCount++;
        html += `
          <div class="feed-item approver-feed-reassign" style="flex-direction: column; align-items: stretch; gap: 0.65rem;">
            <div style="display: flex; justify-content: space-between; align-items: center;">
              <div style="display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap;">
                <span class="card-id-num" style="font-size: 0.85rem;">${t.id}</span>
                <span class="reassign-tag-text">Dialihkan ke ${t.approverName}</span>
              </div>
              <div>${window.getStatusPill(t.status, t)}</div>
            </div>
            <div style="font-size: 0.825rem; color: var(--text-primary);">
              <strong>${t.applicantName || 'Budi Pratama'}</strong> (${t.applicantNip || 'PK-2024-8841'}) — Tujuan: <strong>${typeof window.formatCleanCardText === 'function' ? window.formatCleanCardText(t.destination, '-') : (t.destination || '-')}</strong>
            </div>
            <div class="approver-feed-footer" style="display: flex; justify-content: space-between; align-items: center; margin-top: 0.25rem; padding-top: 0.5rem; flex-wrap: wrap; gap: 0.5rem;">
              <span style="font-size: 0.725rem; color: var(--text-muted); font-family: var(--font-mono);">
                Rencana: ${t.plannedExit ? t.plannedExit.replace('T', ' ') : '-'}
              </span>
              <button class="btn-card-detail" style="width: 32px; height: 32px; padding: 0; display: inline-flex; align-items: center; justify-content: center; border-radius: 8px;" onclick="openTicketDetail('${t.id}', 'detail')" title="Detail Pengajuan" aria-label="Detail Pengajuan"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width: 18px; height: 18px; flex-shrink: 0;"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg></button>
            </div>
          </div>
        `;
      });

      approverDashboardPendingList.innerHTML = html;
    }
  }

  // Outside subordinates list
  if (approverDashboardOutsideList) {
    if (outsideTickets.length === 0) {
      approverDashboardOutsideList.innerHTML = `
        <div style="padding: 1.5rem; text-align: center; color: var(--text-secondary); font-size: 0.85rem;">
          Semua staf/bawahan saat ini berada di dalam kawasan pabrik.
        </div>
      `;
    } else {
      approverDashboardOutsideList.innerHTML = outsideTickets.map(t => {
        const isOverdue = t.status === 'Terlambat';
        const isEmergency = t.isEmergency || (t.id && t.id.startsWith('TK-EMG'));
        return `
          <div class="feed-item" style="${isEmergency ? 'background: #fff1f2;' : (isOverdue ? 'background: #fff5f5;' : '')}">
            <div class="feed-item-left">
              <div class="feed-item-icon" style="background: ${isEmergency ? '#ffe4e6' : (isOverdue ? 'var(--rose-light)' : '#e0f2fe')}; color: ${isEmergency ? '#b91c1c' : (isOverdue ? 'var(--rose-danger)' : '#0284c7')};">
                ${isEmergency ? ICON_ALERT_BADGE : (isOverdue ? ICON_WARN_BADGE : ICON_CAR_BADGE)}
              </div>
              <div>
                <div class="feed-item-title" style="display: flex; align-items: center; gap: 0.4rem; flex-wrap: wrap;">
                  <span>${t.applicantName} — ${t.destination}</span>
                  ${isEmergency ? '<span style="color:#b91c1c; font-weight:800; font-size:0.75rem;">DARURAT</span>' : ''}
                </div>
                <div class="feed-item-sub">
                  ${t.id} — Est. Kembali: <span style="font-family: var(--font-mono); font-weight: 700;">${t.estimatedReturn ? t.estimatedReturn.replace('T', ' ') : 'Pulang Hari Ini'}</span>
                  ${t.emergencyContact ? ` — Kontak: <strong style="color: #9f1239;">${t.emergencyContact}</strong>` : ''}
                </div>
              </div>
            </div>
            <div>${window.getStatusPill(t.status, t)}</div>
          </div>
        `;
      }).join('');
    }
  }

  if (typeof window.renderApproverBarChart === 'function') {
    window.renderApproverBarChart();
  }
  if (typeof window.renderApproverSubordinateExitWidget === 'function') {
    window.renderApproverSubordinateExitWidget();
  }
}

function isTicketApproachingScanOut(t) {
  if (!t || !t.plannedExit) return false;
  if (t.status !== 'Menunggu Persetujuan' && t.status !== 'Menunggu Otorisasi Darurat') return false;
  const exitDate = typeof window.parseTicketDateTime === 'function'
    ? window.parseTicketDateTime(t.plannedExit)
    : new Date(t.plannedExit);
  if (!exitDate || isNaN(exitDate.getTime())) return false;
  const diffMins = Math.round((exitDate.getTime() - Date.now()) / 60000);
  return diffMins <= 15;
}

function updateAntrianScanOutBalloon(group1All, group2All, group3All, activeTab) {
  const balloon = document.getElementById('antrianScanOutBalloon');
  const countEl = document.getElementById('antrianBalloonCount');
  const pointerEl = document.getElementById('antrianBalloonPointer');
  const filterGroup = document.getElementById('antrianFilterGroup');
  if (!balloon || !countEl) return;

  const urgentMap = {
    direct: (group1All || []).filter(isTicketApproachingScanOut).length,
    incoming: (group2All || []).filter(isTicketApproachingScanOut).length,
    outgoing: (group3All || []).filter(isTicketApproachingScanOut).length
  };

  const order = ['direct', 'incoming', 'outgoing'];
  let targetTab = null;
  if (urgentMap[activeTab] > 0) {
    targetTab = activeTab;
  } else {
    targetTab = order.find(k => urgentMap[k] > 0) || null;
  }

  if (!targetTab || urgentMap[targetTab] === 0) {
    balloon.style.display = 'none';
    balloon.onclick = null;
    return;
  }

  const targetCount = urgentMap[targetTab];
  countEl.textContent = `${targetCount} pengajuan`;
  balloon.style.display = 'inline-flex';
  balloon.onclick = () => {
    if (typeof window.setApproverAntrianFilter === 'function') {
      window.setApproverAntrianFilter(targetTab);
    }
  };
  balloon.onkeydown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      balloon.click();
    }
  };

  const btnIdMap = {
    direct: 'btnFilterAntrianDirect',
    incoming: 'btnFilterAntrianIncoming',
    outgoing: 'btnFilterAntrianOutgoing'
  };
  const targetBtn = document.getElementById(btnIdMap[targetTab]);
  if (targetBtn && filterGroup) {
    requestAnimationFrame(() => {
      const btnCenter = targetBtn.offsetLeft + (targetBtn.offsetWidth / 2);
      const maxShift = Math.max(0, filterGroup.offsetWidth - balloon.offsetWidth);
      const desiredLeft = Math.max(0, Math.min(btnCenter - (balloon.offsetWidth / 2), maxShift));
      balloon.style.marginLeft = `${desiredLeft}px`;
      if (pointerEl) {
        const pointerLeft = Math.max(14, Math.min(btnCenter - desiredLeft - 6, balloon.offsetWidth - 22));
        pointerEl.style.left = `${pointerLeft}px`;
      }
    });
  }
}

function getApproverExitCountdownBadge(t) {
  if (!t) return '';
  const isPendingExt = Boolean(
    (t.status === 'Sedang di Luar' || t.status === 'Terlambat') &&
    t.pendingExtension &&
    t.pendingExtension.status === 'Menunggu Persetujuan'
  );
  const isWaitingExit = (t.status === 'Menunggu Persetujuan' || t.status === 'Menunggu Otorisasi Darurat');
  if (!isWaitingExit && !isPendingExt) return '';

  const targetTimeRaw = isPendingExt
    ? (t.estimatedReturn || t.pendingExtension.newEstimatedReturn)
    : t.plannedExit;
  if (!targetTimeRaw) return '';

  const exitDate = typeof window.parseTicketDateTime === 'function'
    ? window.parseTicketDateTime(targetTimeRaw)
    : new Date(targetTimeRaw);
  if (!exitDate || isNaN(exitDate.getTime())) return '';

  const labelText = isPendingExt ? 'Batas kembali' : 'Rencana keluar';

  const diffMins = Math.round((exitDate.getTime() - Date.now()) / 60000);
  let valueText = '';
  let stateClass = '';

  if (diffMins > 1440) {
    valueText = `${Math.floor(diffMins / 1440)} hari lagi`;
  } else if (diffMins >= 60) {
    const h = Math.floor(diffMins / 60);
    const m = diffMins % 60;
    valueText = m > 0 ? `${h} jam ${m} menit lagi` : `${h} jam lagi`;
  } else if (diffMins > 0) {
    valueText = `${diffMins} menit lagi`;
    if (diffMins <= 15) stateClass = 'is-soon';
  } else if (diffMins === 0) {
    valueText = 'Sekarang';
    stateClass = 'is-soon';
  } else {
    const absMins = Math.abs(diffMins);
    if (absMins >= 1440) {
      valueText = `Lewat ${Math.floor(absMins / 1440)} hari`;
    } else if (absMins >= 60) {
      const h = Math.floor(absMins / 60);
      const m = absMins % 60;
      valueText = m > 0 ? `Lewat ${h} jam ${m} menit` : `Lewat ${h} jam`;
    } else {
      valueText = `Lewat ${absMins} menit`;
    }
    stateClass = 'is-overdue';
  }

  if (t.isEmergency && !stateClass) {
    stateClass = 'is-overdue';
  }

  return `
    <div class="approver-exit-countdown-wrap">
      <div class="approver-exit-countdown-pill ${stateClass}">
        <div class="approver-exit-countdown-icon" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="13" r="8"></circle>
            <path d="M12 9v4l2.5 1.5"></path>
            <path d="M5 3 2 6"></path>
            <path d="m22 6-3-3"></path>
          </svg>
        </div>
        <div class="approver-exit-countdown-text">
          <span class="approver-exit-countdown-label">${labelText}</span>
          <span class="approver-exit-countdown-value">${valueText}</span>
        </div>
      </div>
    </div>
  `;
}

function renderApproverCards(list, containerElement, isTracking = false) {
  const containerApproverRequests = document.getElementById('containerApproverRequests');
  const target = containerElement || containerApproverRequests;
  if (!target) return;
  const isTrackingView = isTracking || (window.currentApproverNav === 'pelacakan') || (target === containerApproverRequests);
  const isRiwayatView = (window.currentApproverNav === 'riwayat');

  target.innerHTML = `
    <div class="cards-grid">
      ${list.map(t => {
    const isPending = t.status === 'Menunggu Persetujuan';
    const isEmergency = Boolean(t.isEmergency || (t.id && t.id.startsWith('TK-EMG')) || (t.category && t.category.toLowerCase().includes('darurat')));
    let displayCategory = t.category;
    if (!displayCategory || displayCategory === 'Izin Darurat' || displayCategory === 'Darurat') {
      displayCategory = (t.type === 'Pulang Mendahului' || (t.reason && t.reason.toLowerCase().includes('keluarga'))) ? 'Urusan Pribadi' : 'Dinas Kantor';
    }
    const isDinas = displayCategory === 'Dinas Kantor';
    const isGroupDinas = Boolean((t.isGroupDinas || (Array.isArray(t.members) && t.members.length > 0)) && isDinas);

    const appSelState = isRiwayatView && window.riwayatSelectState && window.riwayatSelectState.approver;
    const isSelectActive = Boolean(isRiwayatView && appSelState && appSelState.active);
    const isSelected = Boolean(isSelectActive && appSelState.selected && appSelState.selected.has(t.id));
    const exitCountdownHtml = (!isTrackingView && !isRiwayatView) ? getApproverExitCountdownBadge(t) : '';

    return `
          <div class="card-item${isRiwayatView ? ' card-history-item' : ''}${isSelected ? ' riwayat-card-selected' : ''}${isSelectActive ? ' riwayat-select-active-item' : ''}" data-select-role="approver" data-ticket-id="${t.id}" onclick="${isRiwayatView ? `window.handleRiwayatItemClick('approver', '${t.id}', event)` : ''}">
            ${exitCountdownHtml}
            <div class="card-top">
              <div style="display: flex; align-items: flex-start; gap: 0.5rem;">
                ${isSelectActive ? `<input type="checkbox" class="riwayat-select-checkbox" style="margin-top: 2px;" ${isSelected ? 'checked' : ''} onchange="window.toggleRiwayatTicketSelection('approver', '${t.id}', this.checked)" onclick="event.stopPropagation()">` : ''}
                <div>
                  <span class="card-id-num">${t.id}</span>
                  <div class="card-created-meta">Diajukan: ${typeof window.formatDisplayCreatedDate === 'function' ? window.formatDisplayCreatedDate(t.createdAt) : t.createdAt}</div>
                </div>
              </div>
              ${window.getStatusPill(t.status, t)}
            </div>

            <div style="background:var(--bg-subtle); padding:0.6rem 0.85rem; border-radius:6px; display:flex; align-items:flex-start; justify-content:space-between; gap: 0.75rem;">
              <div style="display: flex; align-items: flex-start; gap: 0.65rem; min-width: 0; flex: 1; overflow: hidden;">
                ${window.renderUserPhoto(t.applicantName || 'Budi Pratama, S.T.', 36, 'flex-shrink: 0 !important;')}
                <div style="display: flex; flex-direction: column; gap: 2px; min-width: 0; flex: 1; overflow: hidden;">
                  <div style="font-weight:700; font-size:0.85rem; color:var(--text-primary); line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${t.applicantName || 'Budi Pratama, S.T.'}">${t.applicantName || 'Budi Pratama, S.T.'}</div>
                  <div style="font-size:0.72rem; color:var(--text-secondary); font-family: var(--font-mono, monospace); line-height: 1.25; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="NIP: ${t.applicantNip || 'PK-2024-8841'}">NIP: ${t.applicantNip || 'PK-2024-8841'}</div>
                  <div style="font-size:0.72rem; color:var(--text-muted); line-height: 1.25; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${t.department || 'Departemen Rekayasa & Pemeliharaan'}">${t.department || 'Departemen Rekayasa & Pemeliharaan'}</div>
                </div>
              </div>
              <div style="text-align: right; flex-shrink: 0; display: flex; flex-direction: column; align-items: flex-end; gap: 3px;">
                <span style="font-weight: 700; font-size: 0.75rem; color: ${isRiwayatView ? 'var(--text-secondary, #475569)' : (isDinas ? '#059669' : '#d97706')}; white-space: nowrap;">${displayCategory}</span>
                ${isEmergency ? `<span style="font-size: 0.72rem; font-weight: 700; color: #be123c; white-space: nowrap;">Darurat</span>` : ''}
                ${isGroupDinas ? (() => {
        const groupCount = (t.initiatorCancelled ? 0 : 1) + (Array.isArray(t.members) ? t.members.filter(m => m.status !== 'batal').length : (t.memberCount || 2));
        return `<span style="font-size: 0.72rem; font-weight: 700; color: #0284c7; white-space: nowrap;" title="Tim Dinas (${groupCount} Orang)">Tim (${groupCount})</span>`;
      })() : ''}
              </div>
            </div>

            ${isTicketReassignedFromCurrentApprover(t) ? `
              <div class="approver-alert-banner reassign-away" style="border-radius: 6px; padding: 0.45rem 0.75rem; font-size: 0.75rem; display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; flex-wrap: wrap;">
                <span>↳ <strong>Status:</strong> Pengajuan ini dialihkan oleh pemohon ke <strong>${t.approverName}</strong></span>
                <span style="font-size: 0.7rem; opacity: 0.85;">${t.reassignedAt || ''}</span>
              </div>
            ` : (isTicketAssignedToCurrentApprover(t) && (t.reassignedFrom || t.reassignedStatusLabel || t.reassignedBackTo) ? `
              <div class="approver-alert-banner reassign-to" style="border-radius: 6px; padding: 0.45rem 0.75rem; font-size: 0.75rem; display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; flex-wrap: wrap;">
                <span>↳ <strong>Status:</strong> ${t.reassignedStatusLabel ? `<strong>${t.reassignedStatusLabel}</strong>` : `Pengajuan ini dialihkan dari <strong>${t.reassignedFrom}</strong> ke Anda`}</span>
                <span style="font-size: 0.7rem; opacity: 0.85;">${t.reassignedAt || ''}</span>
              </div>
            ` : (() => {
        if (t.isGroupDinas && Array.isArray(t.members)) {
          const currentActor = getCurrentApproverActor();
          const aNip = (currentActor.nip || '').trim();
          const cActorName = cleanPersonName(currentActor.name || '');
          const myMembers = t.members.filter(m => isMemberMySubordinate(m, aNip, cActorName));
          if (myMembers.length > 0 && !isTicketAssignedToCurrentApprover(t)) {
            const names = myMembers.map(m => m.name.split(',')[0]).join(', ');
            return `
                    <div class="approver-alert-banner" style="background: #ffffff; border: 1px solid var(--border-color, #e2e8f0); border-radius: 6px; padding: 0.45rem 0.75rem; font-size: 0.75rem; display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; flex-wrap: wrap;">
                      <span style="color: #334155;"><strong>Tembusan Pengawasan:</strong> Staf Anda (<strong>${names}</strong>) terdaftar dalam tim dinas ini</span>
                      <span style="font-size: 0.7rem; color: #475569; font-weight: 700;">Peninjau: ${t.approverName}</span>
                    </div>
                  `;
          }
        }
        if (isRiwayatView) {
          return `
            <div class="approver-alert-banner neutral-banner" style="border-radius: 6px; padding: 0.45rem 0.75rem; font-size: 0.75rem; display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; flex-wrap: wrap;">
              <span style="color: var(--text-secondary, #475569);">↳ <strong>Status Pengalihan:</strong> -</span>
              <span style="font-size: 0.7rem; color: var(--text-muted, #94a3b8); font-weight: 600;">Langsung</span>
            </div>
          `;
        }
        return '';
      })())}

            <!-- Detail Box (Tujuan keluar, Keperluan, Rencana Waktu) Sesuai Gambar 2 (Titik Dua Sejajar) -->
            <div class="figma-card-detail-box" style="padding: 0.5rem 0.65rem; background: var(--bg-subtle, #f8fafc); border: 1px solid var(--border-color, #e2e8f0); border-radius: 6px; margin: 0.4rem 0;">
              <div class="realization-grid">
                <span class="realization-label">Tujuan keluar</span>
                <span class="realization-separator">:</span>
                <span class="realization-value" title="${typeof window.formatCleanCardText === 'function' ? window.formatCleanCardText(t.destination, '-') : ''}">${typeof window.formatCleanCardText === 'function' ? window.formatCleanCardText(t.destination, '-') : (t.destination || '-').replace(/\r?\n+/g, ' ')}</span>

                <span class="realization-label">Keperluan</span>
                <span class="realization-separator">:</span>
                <span class="realization-value" title="${typeof window.formatCleanCardText === 'function' ? window.formatCleanCardText(t.reason, '-') : ''}">${typeof window.formatCleanCardText === 'function' ? window.formatCleanCardText(t.reason, '-') : (t.reason || '-').replace(/\r?\n+/g, ' ')}</span>

                <span class="realization-label">Rencana Waktu</span>
                <span class="realization-separator">:</span>
                <div class="realization-value realization-schedule">${typeof window.formatTicketScheduleWithDay === 'function' ? window.formatTicketScheduleWithDay(t) : `<div class="schedule-time-text">${t.plannedExit.replace('T', ' ')} s/d ${t.estimatedReturn ? t.estimatedReturn.replace('T', ' ') : 'Pulang'}</div>`}</div>
              </div>
            </div>

            ${(t.suratPerintah || isRiwayatView) ? `
              <div class="card-document-box">
                ${t.suratPerintah ? `
                  <div style="display: flex; align-items: center; gap: 0.4rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0;">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink: 0; color: #64748b;"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
                    <span style="color: var(--text-primary, #334155); font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${(t.suratPerintah.name || 'Surat Perintah Dinas').replace(/"/g, '&quot;')}">${t.suratPerintah.name || 'Surat_Perintah_Dinas.pdf'}</span>
                  </div>
                  <button type="button" onclick="event.stopPropagation(); window.viewSuratPerintahDetail('${t.id}')" style="background: #ffffff; color: #334155; border: 1px solid #cbd5e1; border-radius: 4px; padding: 2px 8px; font-size: 0.7rem; font-weight: 700; cursor: pointer; white-space: nowrap; display: inline-flex; align-items: center; gap: 3px; flex-shrink: 0;">
                    Lihat Dokumen
                  </button>
                ` : `
                  <div style="display: flex; align-items: center; gap: 0.4rem; color: var(--text-secondary, #475569);">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink: 0; color: #94a3b8;"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
                    <span>Dokumen Lampiran : -</span>
                  </div>
                  <span style="font-size: 0.7rem; color: var(--text-muted, #94a3b8); font-style: italic;">Tidak Ada</span>
                `}
              </div>
            ` : ''}

            ${(t.status === 'Sedang di Luar' || t.status === 'Terlambat') && t.pendingExtension && t.pendingExtension.status === 'Menunggu Persetujuan' && t.status !== 'Menunggu Verifikasi Atasan' ? `
              <div class="approver-alert-banner extension" style="border-radius: 8px; padding: 0.65rem 0.85rem; font-size: 0.8rem; margin: 0.5rem 0;">
                <div style="font-weight: 800; display: flex; align-items: center; justify-content: space-between; margin-bottom: 0.35rem;">
                  <span>Permohonan Perpanjangan Waktu</span>
                  <span style="font-size:0.75rem; font-weight:700;">Grace Period</span>
                </div>
                <div class="realization-grid">
                  <span class="realization-label">Waktu Baru</span>
                  <span class="realization-separator">:</span>
                  <span class="realization-value" style="font-weight: 700;">${t.pendingExtension.newEstimatedReturn.replace('T', ' ')}</span>
                  <span class="realization-label">Alasan</span>
                  <span class="realization-separator">:</span>
                  <span class="realization-value">"${t.pendingExtension.reason}"</span>
                </div>
              </div>
            ` : ''}

            <!-- Catatan Keputusan (Terpisah di atas kolom Scan Out & Tap In) -->
            ${(t.approverNote || isRiwayatView) ? `
              <div class="card-decision-box" title="Catatan Keputusan: ${(t.approverNote || '-').replace(/"/g, '&quot;')}">
                <div class="realization-grid">
                  <span class="realization-label">Catatan Keputusan</span>
                  <span class="realization-separator">:</span>
                  <span class="realization-value">${t.approverNote ? `"${t.approverNote}"` : '-'}</span>
                </div>
              </div>
            ` : ''}

            ${isRiwayatView ? `
              <!-- Realization Summary Row (Scan Out & Tap In - Walaupun kedaluwarsa tetap ada, isinya - strip) -->
              <div class="card-realization-box" style="border: 1px solid var(--border-color); border-radius: 6px; padding: 0.5rem 0.65rem; font-size: 0.725rem; display: flex; flex-direction: column; gap: 0.3rem; margin-bottom: 0.75rem; flex: 0 0 auto; min-height: 52px; justify-content: center;">
                <div class="realization-grid">
                  <span class="realization-label">Scan Out</span>
                  <span class="realization-separator">:</span>
                  <span class="realization-value" title="${(t.scanOutTime || '-').replace(/"/g, '&quot;')}">${t.scanOutTime || '-'}</span>
                  <span class="realization-label">Tap In</span>
                  <span class="realization-separator">:</span>
                  <span class="realization-value" title="${(t.scanInTime || '-').replace(/"/g, '&quot;')}">${t.scanInTime || '-'}</span>
                </div>
              </div>
            ` : (isTrackingView && (t.scanOutTime || t.scanInTime) ? `
              <div class="card-realization-box" style="border: 1px solid var(--border-color); border-radius: 6px; padding: 0.5rem 0.65rem; font-size: 0.725rem; display: flex; flex-direction: column; gap: 0.3rem; margin-bottom: 0.75rem; flex: 0 0 auto; min-height: 52px; justify-content: center;">
                <div class="realization-grid">
                  <span class="realization-label">Scan Out</span>
                  <span class="realization-separator">:</span>
                  <span class="realization-value" title="${(t.scanOutTime || '-').replace(/"/g, '&quot;')}">${t.scanOutTime || '-'}</span>
                  <span class="realization-label">Tap In</span>
                  <span class="realization-separator">:</span>
                  <span class="realization-value" title="${(t.scanInTime || '-').replace(/"/g, '&quot;')}">${t.scanInTime || '-'}</span>
                </div>
              </div>
            ` : '')}

            ${(() => {
        const isReassignedAway = isTicketReassignedFromCurrentApprover(t);
        const isAssigned = isTicketAssignedToCurrentApprover(t);
        const canDecide = !isTrackingView && isAssigned && !isReassignedAway;
        const isEmergDeciding = isEmergency && (t.status === 'Menunggu Otorisasi Darurat' || (t.emergencyLocked && t.status !== 'Disetujui' && !['Selesai', 'Ditolak', 'Dibatalkan', 'Kedaluwarsa'].includes(t.status)));

        if (canDecide && (isPending || isEmergDeciding || ((t.status === 'Sedang di Luar' || t.status === 'Terlambat') && t.pendingExtension && t.pendingExtension.status === 'Menunggu Persetujuan'))) {
          // Decision Mode (Exclusive to Officially Assigned Approver)
          return `
                <div class="card-actions-bar" style="display: flex; flex-direction: column; gap: 0.5rem; width: 100%; margin-top: auto; padding-top: 0.65rem; border-top: 1px solid var(--border-color);">
                  <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 0.5rem; width: 100%;">
                    ${(t.status === 'Sedang di Luar' || t.status === 'Terlambat') && t.pendingExtension && t.pendingExtension.status === 'Menunggu Persetujuan' && t.status !== 'Menunggu Verifikasi Atasan' ? `
                      <button class="btn-reject" style="width: 100%; min-height: 38px; justify-content: center; font-size: 0.825rem; font-weight: 700; border-radius: 6px; display: inline-flex; align-items: center; gap: 0.35rem; background: #b91c1c; color: #ffffff; border: none;" onclick="openRejectExtensionModal('${t.id}')">
                        Tolak
                      </button>
                      <button class="btn-approve" style="width: 100%; min-height: 38px; justify-content: center; font-size: 0.825rem; font-weight: 700; border-radius: 6px; display: inline-flex; align-items: center; gap: 0.35rem; background: #047857; color: #ffffff; border: none;" onclick="approveExtensionRequest('${t.id}')">
                        Setujui
                      </button>
                    ` : (isEmergDeciding ? (isEmergencyQrScanMethod(t) ? `
                        <button type="button" style="grid-column: span 2; width: 100%; min-height: 38px; justify-content: center; font-size: 0.825rem; font-weight: 700; border-radius: 6px; display: inline-flex; align-items: center; gap: 0.4rem; background: #2563eb; color: #ffffff; border: none; cursor: pointer;" onclick="window.openApproverEmergencyQrModal('${t.id}')">
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M3 7V5a2 2 0 0 1 2-2h2"></path><path d="M17 3h2a2 2 0 0 1 2 2v2"></path><path d="M21 17v2a2 2 0 0 1-2 2h-2"></path><path d="M7 21H5a2 2 0 0 1-2-2v-2"></path><rect x="7" y="7" width="10" height="10" rx="1"></rect></svg>
                          <span>Scan QR Karyawan</span>
                        </button>
                      ` : `
                        <button class="btn-reject" style="width: 100%; min-height: 38px; justify-content: center; font-size: 0.825rem; font-weight: 700; border-radius: 6px; display: inline-flex; align-items: center; gap: 0.35rem; background: #b91c1c; color: #ffffff; border: none;" onclick="openRejectModal('${t.id}')">
                          Tolak Darurat
                        </button>
                        <button class="btn-approve" style="width: 100%; min-height: 38px; justify-content: center; font-size: 0.825rem; font-weight: 700; border-radius: 6px; display: inline-flex; align-items: center; gap: 0.35rem; background: #047857; color: #ffffff; border: none;" onclick="window.emergencyDirectApprove('${t.id}')">
                          Setujui
                        </button>
                      `) : `
                      <button class="btn-reject" style="width: 100%; min-height: 38px; justify-content: center; font-size: 0.85rem; font-weight: 700; border-radius: 6px; display: inline-flex; align-items: center; gap: 0.35rem; background: #b91c1c; color: #ffffff; border: none;" onclick="openRejectModal('${t.id}')">
                        Tolak
                      </button>
                      <button class="btn-approve" style="width: 100%; min-height: 38px; justify-content: center; font-size: 0.85rem; font-weight: 700; border-radius: 6px; display: inline-flex; align-items: center; gap: 0.35rem; background: #047857; color: #ffffff; border: none;" onclick="openApproveModal('${t.id}')">
                        Setujui
                      </button>
                    `)}
                  </div>
                  <button class="btn-card-detail" style="width: 100%; padding: 0.45rem 0.65rem; font-size: 0.8rem; font-weight: 600; min-height: 35px; justify-content: center; display: inline-flex; align-items: center; gap: 0.35rem; border-radius: 6px; border: 1.5px solid #cbd5e1; background: #ffffff; color: #334155;" onclick="openTicketDetail('${t.id}', 'detail')" title="Lihat Rincian Lengkap">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
                    <span>Detail Pengajuan</span>
                  </button>
                </div>`;
        }

        // Monitoring / Read-Only Mode (Subordinate pending with other approver OR Reassigned Away)
        if (!isTrackingView && (isReassignedAway || !isAssigned) && (isPending || isEmergDeciding || ((t.status === 'Sedang di Luar' || t.status === 'Terlambat') && t.pendingExtension && t.pendingExtension.status === 'Menunggu Persetujuan'))) {
          return `
                <div class="card-actions-bar" style="display: flex; flex-direction: column; gap: 0.45rem; width: 100%; margin-top: auto; padding-top: 0.6rem; border-top: 1px solid var(--border-color);">
                  <button class="btn-card-detail" style="width: 100%; padding: 0.45rem 0.65rem; font-size: 0.75rem; font-weight: 600; min-height: 34px; justify-content: center; display: inline-flex; align-items: center; gap: 0.35rem; border-radius: 6px;" onclick="openTicketDetail('${t.id}', 'detail')" title="Lihat Rincian Lengkap">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
                    <span>Detail Pengajuan</span>
                  </button>
                </div>`;
        }

        // Standard Tracking View (Pelacakan) & Antrean
        if (t.status === 'Menunggu Bukti Kedatangan') {
          return `
                <div class="card-actions-bar" style="display: flex; flex-direction: column; gap: 0.45rem; width: 100%; margin-top: auto; padding-top: 0.6rem; border-top: 1px solid var(--border-color);">
                  <div class="proof-reason-alert-box" style="padding: 0.5rem 0.7rem; border-radius: 6px; font-size: 0.725rem; line-height: 1.4; background: #ffffff; border: 1px solid var(--border-color, #e2e8f0); color: #0f172a;">
                    <strong>Menunggu Foto Bukti Kedatangan (Putaran #${t.arrivalRejectionRound || 1}):</strong><br>
                    Alasan Anda: "${t.arrivalRejectReason || '-'}"<br>
                    <span style="opacity: 0.9; color: #475569;">Tap In Gerbang (${t.tapInTime || t.arrivalReportedTime || 'Terkunci'}) tetap terkunci sampai bukti diunggah karyawan.</span>
                  </div>
                  <button class="btn-card-detail" style="width: 100%; padding: 0.35rem 0.5rem; font-size: 0.75rem; font-weight: 600; min-height: 32px; justify-content: center; display: inline-flex; align-items: center; gap: 0.35rem; border-radius: 6px;" onclick="openTicketDetail('${t.id}', 'detail')" title="Lihat Rincian Lengkap">
                    <span>Detail Pengajuan</span>
                  </button>
                </div>`;
        }

        if (t.status === 'Menunggu Verifikasi Atasan') {
          const isPrimary = isTicketAssignedToCurrentApprover(t);
          if (!isPrimary) {
            return `
                  <div class="card-actions-bar" style="display: flex; gap: 0.5rem; align-items: center; justify-content: space-between; margin-top: auto; padding-top: 0.6rem; border-top: 1px solid var(--border-color); width: 100%;">
                    <span style="font-size: 0.72rem; color: #475569; font-weight: 600;">Tap In gerbang tercatat (Menunggu konfirmasi ${t.approverName})</span>
                    <button type="button" class="btn-pill-action btn-pill-detail" onclick="openTicketDetail('${t.id}', 'detail')" title="Lihat Detail Pengajuan">
                      <span>Detail Pengajuan</span>
                    </button>
                  </div>`;
          }

          // KHUSUS MENU PELACAKAN: Hanya pemantauan status (read-only), DILARANG menampilkan tombol konfirmasi kedatangan
          if (window.currentApproverNav === 'pelacakan' || window.currentApproverNav === 'tim') {
            return `
                  <div class="card-actions-bar" style="display: flex; gap: 0.5rem; align-items: center; justify-content: space-between; margin-top: auto; padding-top: 0.6rem; border-top: 1px solid var(--border-color); width: 100%;">
                    <span style="font-size: 0.725rem; color: #475569; font-weight: 600; display: inline-flex; align-items: center; gap: 4px;">
                      <span>Tap In gerbang tercatat (${t.tapInTime || t.arrivalReportedTime || 'Terkunci'}) — Menunggu konfirmasi di Antrean</span>
                    </span>
                    <button type="button" class="btn-pill-action btn-pill-detail" onclick="openTicketDetail('${t.id}', 'detail')" title="Lihat Detail Pengajuan">
                      <span>Detail Pengajuan</span>
                    </button>
                  </div>`;
          }

          // MENU ANTREAN PERSETUJUAN & DASHBOARD ATASAN: Tampilkan foto bukti (jika ada) & tombol aksi konfirmasi
          const hasProofPhoto = Boolean(t.arrivalProofPhoto);
          return `
                <div class="card-actions-bar" style="display: flex; flex-direction: column; gap: 0.45rem; width: 100%; margin-top: auto; padding-top: 0.6rem; border-top: 1px solid var(--border-color);">
                  <div style="padding: 0.45rem 0.65rem; background: #ffffff; border: 1px solid var(--border-color, #e2e8f0); border-radius: 6px; font-size: 0.725rem; color: #334155; line-height: 1.4;">
                    <strong style="color: #0f172a;">Tap In Gerbang Masuk (${t.tapInTime || t.arrivalReportedTime || 'Terkunci'}):</strong><br>
                    ${hasProofPhoto
              ? `Karyawan mengirim ulang <strong>Foto Bukti Kedatangan (Putaran #${t.arrivalRejectionRound || 1})</strong>. Periksa foto & konfirmasi kembali:`
              : `Personel ${t.isGroupDinas ? 'tim dinas ' : ''}telah tap in di gerbang. Periksa kehadiran fisik di ruangan kerja dan berikan konfirmasi:`}
                  </div>
                  ${hasProofPhoto ? `
                    <div class="proof-photo-review-card" style="display: flex; gap: 0.65rem; align-items: center; padding: 0.55rem 0.65rem; border-radius: 8px; background: #ffffff; border: 1px solid var(--border-color, #e2e8f0);">
                      <img src="${t.arrivalProofPhoto}" alt="Foto Bukti Kedatangan" class="proof-photo-thumb" onclick="event.stopPropagation(); if(typeof window.viewArrivalProofPhoto==='function') window.viewArrivalProofPhoto('${t.id}')" title="Klik untuk perbesar foto bukti">
                      <div style="flex: 1; min-width: 0; font-size: 0.72rem; line-height: 1.4;">
                        <div style="font-weight: 800; color: var(--text-primary, #0f172a);">Foto Bukti Real-Time</div>
                        <div style="color: #64748b;">Oleh: <strong>${t.arrivalProofBy || t.applicantName || 'Karyawan'}</strong></div>
                        <div style="color: #059669; font-weight: 700;">${t.arrivalProofAt || '-'}</div>
                        ${t.arrivalProofNote ? `<div style="color: #334155; font-style: italic; margin-top: 2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${String(t.arrivalProofNote).replace(/"/g, '&quot;')}">"${t.arrivalProofNote}"</div>` : ''}
                      </div>
                    </div>
                  ` : ''}
                  <div style="display: flex; gap: 0.45rem; width: 100%;">
                    <button type="button" class="btn-reject" style="flex: 1; min-height: 34px; justify-content: center; font-size: 0.75rem; font-weight: 700; background: #dc2626; color: #ffffff; border: 1.5px solid #dc2626; border-radius: 6px; display: inline-flex; align-items: center; gap: 0.3rem;" onclick="window.rejectArrivalByApprover('${t.id}')">
                      Belum Tiba
                    </button>
                    <button type="button" class="btn-approve" style="flex: 1.3; min-height: 34px; justify-content: center; font-size: 0.75rem; font-weight: 800; border-radius: 6px; display: inline-flex; align-items: center; gap: 0.3rem;" onclick="window.confirmArrivalByApprover('${t.id}')">
                      Ya, Sudah Tiba
                    </button>
                  </div>
                  <button class="btn-card-detail" style="width: 100%; padding: 0.35rem 0.5rem; font-size: 0.75rem; font-weight: 600; min-height: 32px; justify-content: center; display: inline-flex; align-items: center; gap: 0.35rem; border-radius: 6px;" onclick="openTicketDetail('${t.id}', 'detail')" title="Lihat Rincian Lengkap">
                    <span>Detail Pengajuan</span>
                  </button>
                </div>`;
        }

        return `
              <div class="card-actions-bar" style="display: flex; gap: 0.5rem; align-items: center; justify-content: flex-end; margin-top: auto; padding-top: 0.6rem; border-top: 1px solid var(--border-color); flex-wrap: nowrap; width: 100%;">
                <button type="button" class="btn-pill-action btn-pill-detail" onclick="openTicketDetail('${t.id}', 'detail')" title="Lihat Detail Pengajuan">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
                  <span>Detail Pengajuan</span>
                </button>
                ${isRiwayatView ? `
                <button type="button" class="btn-pill-action btn-pill-delete" onclick="event.stopPropagation(); deleteApproverTicket('${t.id}')" title="Hapus Pengajuan #${t.id}">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" clip-rule="evenodd" d="M8.5 2C7.4 2 6.5 2.9 6.5 4V4.5H3.5C2.67 4.5 2 5.17 2 6C2 6.83 2.67 7.5 3.5 7.5H4.5V17.5C4.5 20 6.5 22 9 22H15C17.5 22 19.5 20 19.5 17.5V7.5H20.5C21.33 7.5 22 6.83 22 6C22 5.17 21.33 4.5 20.5 4.5H17.5V4C17.5 2.9 16.6 2 15.5 2H8.5ZM7 7.5V17.5C7 18.6 7.9 19.5 9 19.5H15C16.1 19.5 17 18.6 17 17.5V7.5H7ZM9.75 10C10.44 10 11 10.56 11 11.25V15.75C11 16.44 10.44 17 9.75 17C9.06 17 8.5 16.44 8.5 15.75V11.25C8.5 10.56 9.06 10 9.75 10ZM14.25 10C14.94 10 15.5 10.56 15.5 11.25V15.75C15.5 16.44 14.94 17 14.25 17C13.56 17 13 16.44 13 15.75V11.25C13 10.56 13.56 10 14.25 10Z"/></svg>
                  <span>Hapus</span>
                </button>` : ''}
              </div>`;
      })()}
          </div>
        `;
  }).join('')}
    </div>
  `;
}

window.currentApproverViewMode = window.currentApproverViewMode || 'card';

/**
 * Render Figma List / Table untuk Pelacakan Izin Karyawan di Atasan
 */
function renderApproverTable(list, containerElement, isReadOnlyMonitoring = false) {
  const target = containerElement || document.getElementById('containerApproverRequests');
  if (!target) return;

  const isRiwayatTable = (window.currentApproverNav === 'riwayat');
  const appSelState = isRiwayatTable && window.riwayatSelectState && window.riwayatSelectState.approver;
  const isSelectActive = Boolean(isRiwayatTable && appSelState && appSelState.active);
  const allVisibleChecked = isSelectActive && list.length > 0 && list.every(t => appSelState.selected.has(t.id));

  target.innerHTML = `
    <div class="figma-table-card" style="overflow-x: auto; -webkit-overflow-scrolling: touch;">
      <table class="figma-table" style="min-width: 980px;">
        <thead>
          <tr>
            ${isSelectActive ? `<th style="width: 40px; text-align: center;"></th>` : ''}
            <th style="white-space: nowrap; min-width: 170px;">Nomor Tiket & Kategori</th>
            <th style="white-space: nowrap; min-width: 180px;">Pemohon & Departemen</th>
            <th style="white-space: nowrap; min-width: 200px;">Tujuan & Keperluan</th>
            <th style="white-space: nowrap; min-width: 140px;">Rencana Waktu</th>
            <th style="white-space: nowrap; min-width: 95px;">Status</th>
            <th style="white-space: nowrap; min-width: 60px; text-align: center;">Aksi</th>
          </tr>
        </thead>
        <tbody>
          ${list.map(t => {
    const isEmergency = Boolean(t.isEmergency || (t.id && t.id.startsWith('TK-EMG')) || (t.category && t.category.toLowerCase().includes('darurat')));
    let displayCategory = t.category;
    if (!displayCategory || displayCategory === 'Izin Darurat' || displayCategory === 'Darurat') {
      displayCategory = (t.type === 'Pulang Mendahului' || (t.reason && t.reason.toLowerCase().includes('keluarga'))) ? 'Urusan Pribadi' : 'Dinas Kantor';
    }
    const isDinas = displayCategory === 'Dinas Kantor';
    const isGroupDinas = Boolean((t.isGroupDinas || (Array.isArray(t.members) && t.members.length > 0)) && isDinas);
    const statusHtml = typeof window.getCleanEmpStatus === 'function' ? window.getCleanEmpStatus(t.status, t) : window.getStatusPill(t.status, t);
    const scheduleWithDay = typeof window.formatTicketScheduleWithDay === 'function'
      ? window.formatTicketScheduleWithDay(t)
      : `<div style="font-weight: 600; color: var(--text-primary); font-size: 0.775rem; white-space: nowrap;">${(t.plannedExit || '').slice(0, 10)}</div><div style="font-size: 0.75rem; color: var(--text-secondary); font-family: var(--font-mono); margin-top: 2px; white-space: nowrap;">${(t.plannedExit || '').slice(11, 16)} WIB</div>`;

    let catatanHtml = `<span style="color: var(--text-muted); font-size: 0.75rem;">-</span>`;
    if (t.status === 'Menunggu Verifikasi Atasan') {
      catatanHtml = t.arrivalProofPhoto
        ? `<span style="color: #2563eb; font-size: 0.74rem; font-weight: 600;">Foto Bukti Kedatangan (Putaran #${t.arrivalRejectionRound || 1}) siap ditinjau</span>`
        : `<span style="color: #0f172a; font-size: 0.74rem; font-weight: 600;">Tap In Gerbang (${t.tapInTime || t.arrivalReportedTime || 'Terkunci'}) — Perlu konfirmasi fisik</span>`;
    } else if (t.status === 'Menunggu Bukti Kedatangan') {
      catatanHtml = `<span style="color: #d97706; font-size: 0.74rem; font-weight: 600;">Putaran #${t.arrivalRejectionRound || 1}: "${t.arrivalRejectReason || 'Menunggu bukti foto'}"</span>`;
    } else if (t.pendingExtension && t.pendingExtension.status === 'Menunggu Persetujuan') {
      catatanHtml = `<span style="color: #d97706; font-size: 0.74rem; font-weight: 600;">Perpanjangan s/d ${t.pendingExtension.newEstimatedReturn || t.pendingExtension.newReturn || '-'} (${t.pendingExtension.reason || '-'})</span>`;
    } else if (t.approverNote) {
      let noteText = t.approverNote;
      if (noteText.includes('[Otorisasi Darurat Sah]: QR Code dibuka melalui "Scan Wajah Atasan (Face Scan Biometrik)"') || (noteText.includes('[Otorisasi') && noteText.includes('Face Scan'))) {
        noteText = `[Otorisasi Sah]: QR Code dibuka via Face Scan Biometrik oleh ${t.approverName || 'Atasan Peninjau'}.`;
      } else if (noteText.includes('[Otorisasi Darurat Sah]:')) {
        noteText = noteText.replace(/\[Otorisasi Darurat Sah\]:?\s*/gi, '[Otorisasi Sah]: ')
          .replace(/melalui\s*"([^"]+)"/gi, 'via $1')
          .replace(/Verifikasi wajah biometrik berhasil dilakukan langsung di tempat kejadian\./gi, '')
          .replace(/Disetujui 1-Klik melalui Dashboard Atasan\./gi, '')
          .replace(/Verifikasi kode sandi otorisasi.*cocok secara sah\./gi, '')
          .replace(/\s{2,}/g, ' ')
          .trim();
      }
      catatanHtml = `<span style="color: var(--text-primary); font-size: 0.75rem; font-style: normal;" title="${(t.approverNote || '').replace(/"/g, '&quot;')}">"${noteText}"</span>`;
    } else if (t.rejectionReason) {
      catatanHtml = `<span style="color: #ef4444; font-size: 0.75rem;" title="${(t.rejectionReason || '').replace(/"/g, '&quot;')}">${t.rejectionReason}</span>`;
    } else if (t.reassignedStatusLabel) {
      catatanHtml = `<span style="color: #0284c7; font-size: 0.725rem; font-weight: 700;">${t.reassignedStatusLabel}</span>`;
    } else if (t.reassignedTo) {
      catatanHtml = `<span style="color: #f59e0b; font-size: 0.725rem;">Dialihkan ke ${t.reassignedTo}</span>`;
    }

    const isAntrianView = (window.currentApproverNav === 'antrian');
    const isRiwayatView = (window.currentApproverNav === 'riwayat');
    const isAssigned = isTicketAssignedToCurrentApprover(t);
    const isReassignedAway = isTicketReassignedFromCurrentApprover(t);
    const canDecide = !isReadOnlyMonitoring && isAssigned && !isReassignedAway;
    const isPending = (t.status === 'Menunggu Persetujuan');
    const isEmergDeciding = (t.status === 'Menunggu Otorisasi Darurat');

    let extraAntrianBtns = '';
    if (isAntrianView && canDecide) {
      if (t.status === 'Menunggu Verifikasi Atasan') {
        extraAntrianBtns = `
                  ${t.arrivalProofPhoto ? `
                    <button type="button" class="btn-pill-action btn-pill-detail" onclick="event.stopPropagation(); if(typeof window.viewArrivalProofPhoto==='function') window.viewArrivalProofPhoto('${t.id}')" title="Lihat Foto Bukti Kedatangan">
                      <span>Foto</span>
                    </button>
                  ` : ''}
                  <button type="button" class="btn-reject" style="width: 32px; height: 32px; padding: 0; display: inline-flex; align-items: center; justify-content: center; font-size: 0.85rem; font-weight: 800; background: #dc2626; color: #ffffff; border: 1px solid #dc2626; border-radius: 8px; cursor: pointer;" onclick="event.stopPropagation(); window.rejectArrivalByApprover('${t.id}')" title="Belum Tiba" aria-label="Belum Tiba">
                    ✕
                  </button>
                  <button type="button" class="btn-approve" style="width: 32px; height: 32px; padding: 0; display: inline-flex; align-items: center; justify-content: center; font-size: 0.85rem; font-weight: 800; border-radius: 8px; cursor: pointer;" onclick="event.stopPropagation(); window.confirmArrivalByApprover('${t.id}')" title="Sudah Tiba" aria-label="Sudah Tiba">
                    ✓
                  </button>
                `;
      } else if (t.pendingExtension && t.pendingExtension.status === 'Menunggu Persetujuan') {
        extraAntrianBtns = `
                  <button type="button" class="btn-reject" style="width: 32px; height: 32px; padding: 0; display: inline-flex; align-items: center; justify-content: center; font-size: 0.85rem; font-weight: 800; border-radius: 8px; cursor: pointer;" onclick="event.stopPropagation(); openRejectExtensionModal('${t.id}')" title="Tolak" aria-label="Tolak">
                    ✕
                  </button>
                  <button type="button" class="btn-approve" style="width: 32px; height: 32px; padding: 0; display: inline-flex; align-items: center; justify-content: center; font-size: 0.85rem; font-weight: 800; border-radius: 8px; cursor: pointer;" onclick="event.stopPropagation(); approveExtensionRequest('${t.id}')" title="Setujui" aria-label="Setujui">
                    ✓
                  </button>
                `;
      } else if (isEmergDeciding) {
        extraAntrianBtns = isEmergencyQrScanMethod(t) ? `
                  <button type="button" style="height: 32px; padding: 0 10px; display: inline-flex; align-items: center; justify-content: center; gap: 4px; font-size: 0.72rem; font-weight: 700; background: #2563eb; color: #ffffff; border: none; border-radius: 8px; cursor: pointer;" onclick="event.stopPropagation(); window.openApproverEmergencyQrModal('${t.id}')" title="Scan QR Permohonan Karyawan">
                    Scan QR Karyawan
                  </button>
                ` : `
                  <button type="button" class="btn-reject" style="width: 32px; height: 32px; padding: 0; display: inline-flex; align-items: center; justify-content: center; font-size: 0.85rem; font-weight: 800; border-radius: 8px; cursor: pointer;" onclick="event.stopPropagation(); openRejectModal('${t.id}')" title="Tolak" aria-label="Tolak">
                    ✕
                  </button>
                  <button type="button" class="btn-approve" style="width: 32px; height: 32px; padding: 0; display: inline-flex; align-items: center; justify-content: center; font-size: 0.85rem; font-weight: 800; border-radius: 8px; cursor: pointer; background: #059669;" onclick="event.stopPropagation(); window.emergencyDirectApprove('${t.id}')" title="Setujui" aria-label="Setujui">
                    ✓
                  </button>
                `;
      } else if (isPending) {
        extraAntrianBtns = `
                  <button type="button" class="btn-reject" style="width: 32px; height: 32px; padding: 0; display: inline-flex; align-items: center; justify-content: center; font-size: 0.85rem; font-weight: 800; border-radius: 8px; cursor: pointer;" onclick="event.stopPropagation(); openRejectModal('${t.id}')" title="Tolak" aria-label="Tolak">
                    ✕
                  </button>
                  <button type="button" class="btn-approve" style="width: 32px; height: 32px; padding: 0; display: inline-flex; align-items: center; justify-content: center; font-size: 0.85rem; font-weight: 800; border-radius: 8px; cursor: pointer;" onclick="event.stopPropagation(); openApproveModal('${t.id}')" title="Setujui" aria-label="Setujui">
                    ✓
                  </button>
                `;
      }
    }

    let tindakanHtml = `
              <div style="display: flex; justify-content: center; align-items: center; gap: 0.35rem;">
                ${isAntrianView ? `
                  <button type="button" class="btn-card-detail" style="width: 32px; height: 32px; padding: 0; display: inline-flex; align-items: center; justify-content: center; border-radius: 8px;" onclick="event.stopPropagation(); openTicketDetail('${t.id}', 'detail')" title="Detail Pengajuan #${t.id}" aria-label="Detail Pengajuan">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width: 18px; height: 18px; flex-shrink: 0;"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
                  </button>
                  ${extraAntrianBtns}
                ` : `
                  ${extraAntrianBtns}
                  <button type="button" class="btn-action-more-dots" onclick="event.stopPropagation(); window.toggleRowActionDropdown(this, 'approver', '${t.id}', ${isRiwayatView})" title="Opsi Tindakan #${t.id}" aria-label="Opsi Tindakan">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                      <circle cx="12" cy="5" r="2"></circle>
                      <circle cx="12" cy="12" r="2"></circle>
                      <circle cx="12" cy="19" r="2"></circle>
                    </svg>
                  </button>
                `}
              </div>
            `;

    const isRowSelected = Boolean(isSelectActive && appSelState.selected.has(t.id));

    return `
              <tr class="${isRowSelected ? 'riwayat-card-selected ' : ''}${isSelectActive ? 'riwayat-select-active-item' : ''}" data-select-role="approver" data-ticket-id="${t.id}" onclick="${isRiwayatView ? `window.handleRiwayatItemClick('approver', '${t.id}', event)` : ''}">
                ${isSelectActive ? `<td style="vertical-align: middle; text-align: center;"><input type="checkbox" class="riwayat-select-checkbox" ${isRowSelected ? 'checked' : ''} onchange="window.toggleRiwayatTicketSelection('approver', '${t.id}', this.checked)" onclick="event.stopPropagation()"></td>` : ''}
                <td style="vertical-align: middle;">
                  <div style="font-weight: 700; font-family: var(--font-mono); color: var(--text-primary); font-size: 0.8rem; white-space: nowrap;">${t.id}</div>
                  ${(isEmergency || isGroupDinas) ? `
                    <div style="display: flex; align-items: center; gap: 4px; margin-top: 3px; flex-wrap: wrap;">
                      ${isEmergency ? `<span style="font-size: 0.72rem; font-weight: 700; color: #be123c; white-space: nowrap;">Darurat</span>` : ''}
                      ${isGroupDinas ? (() => {
                        const groupCount = (t.initiatorCancelled ? 0 : 1) + (Array.isArray(t.members) ? t.members.filter(m => m.status !== 'batal').length : (t.memberCount || 2));
                        return `<span style="font-size: 0.72rem; font-weight: 700; color: #0284c7; white-space: nowrap;" title="Tim Dinas (${groupCount} Orang)">Tim (${groupCount})</span>`;
                      })() : ''}
                    </div>
                  ` : ''}
                  <div style="font-size: 0.725rem; color: var(--text-muted); margin-top: 3px; line-height: 1.35;">
                    <div>${displayCategory}</div>
                    <div>${typeof window.formatReturnTypeLabel === 'function' ? window.formatReturnTypeLabel(t.type) : (t.type || 'Kembali ke Pabrik')}</div>
                  </div>
                </td>
                <td style="vertical-align: middle;">
                  <div class="user-info-flex-cell" style="display: flex !important; flex-direction: row !important; align-items: center !important; gap: 0.65rem; min-width: 0;">
                    ${window.renderUserPhoto(t.applicantName || 'Budi Pratama', 32, 'flex-shrink: 0 !important; margin-right: 0 !important;')}
                    <div style="display: flex; flex-direction: column; gap: 2px; min-width: 0; flex: 1;">
                      <div style="font-weight: 700; color: var(--text-primary); font-size: 0.8rem; line-height: 1.3; max-width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${t.applicantName || 'Budi Pratama'}</div>
                      <div style="font-size: 0.72rem; color: var(--text-secondary); font-family: var(--font-mono, monospace); line-height: 1.25;">NIP: ${t.applicantNip || 'PK-2024-8841'}</div>
                      <div style="font-size: 0.72rem; color: var(--text-muted); line-height: 1.25; max-width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${t.department || '-'}</div>
                    </div>
                  </div>
                </td>
                <td style="vertical-align: middle;">
                  <div style="font-weight: 600; color: var(--text-primary); font-size: 0.8rem; line-height: 1.35; max-width: 240px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${typeof window.formatCleanCardText === 'function' ? window.formatCleanCardText(t.destination, '-') : ''}">${typeof window.formatCleanCardText === 'function' ? window.formatCleanCardText(t.destination, '-') : (t.destination || '-').replace(/\r?\n+/g, ' ')}</div>
                  <div style="font-size: 0.725rem; color: var(--text-muted); margin-top: 3px; max-width: 240px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${typeof window.formatCleanCardText === 'function' ? window.formatCleanCardText(t.reason, '-') : ''}">${typeof window.formatCleanCardText === 'function' ? window.formatCleanCardText(t.reason, '-') : (t.reason || '-').replace(/\r?\n+/g, ' ')}</div>
                </td>
                <td style="white-space: nowrap; vertical-align: middle;">${scheduleWithDay}</td>
                <td style="white-space: nowrap; vertical-align: middle;">${statusHtml}</td>
                <td style="white-space: nowrap; vertical-align: middle; text-align: center;">${tindakanHtml}</td>
              </tr>
            `;
  }).join('')}
        </tbody>
      </table>
    </div>
  `;

  const card = target.querySelector('.figma-table-card');
  if (card && typeof window.enableDragScroll === 'function') {
    window.enableDragScroll(card);
  }
}

/**
 * Helper untuk merender section kelompok tiket (1: Langsung, 2: Dialihkan ke Anda, 3: Dialihkan ke Atasan Lain)
 */
function renderQueueGroupSection(groupNum, title, subtitle, items, badgeColor, badgeBg, badgeText, isReadOnly, isTableMode, emptyText, isTracking = false) {
  const tempDiv = document.createElement('div');
  if (items.length > 0) {
    if (isTableMode) {
      renderApproverTable(items, tempDiv, isReadOnly);
    } else {
      renderApproverCards(items, tempDiv, isTracking);
    }
  } else {
    tempDiv.innerHTML = `
      <div style="padding: 1.1rem 1.25rem; text-align: center; color: var(--text-secondary); font-size: 0.825rem; background: var(--bg-card); border-radius: 8px; border: 1px dashed var(--border-color); margin-bottom: 0.5rem;">
        ${emptyText || 'Tidak ada permohonan pada kelompok ini.'}
      </div>
    `;
  }

  return `
    <div class="approver-queue-group" data-group="${groupNum}" style="margin-bottom: 1.5rem;">
      ${tempDiv.innerHTML}
    </div>
  `;
}

function renderApproverView() {
  updateApproverMetrics();
  const currentApproverNav = window.currentApproverNav || 'dashboard';
  const ticketsList = window.ticketsList || [];

  const containerApproverPendingQueue = document.getElementById('containerApproverPendingQueue');
  const emptyApproverPendingBox = document.getElementById('emptyApproverPendingBox');
  const containerApproverRequests = document.getElementById('containerApproverRequests');
  const emptyApproverBox = document.getElementById('emptyApproverBox');
  const filterAppViewMode = document.getElementById('filterAppViewMode');

  // 1. DASHBOARD SUBPAGE
  if (currentApproverNav === 'dashboard') {
    renderApproverDashboard();
    return;
  }

  // 2. ANTRIAN PERSETUJUAN (Termasuk Tiket Darurat Terkunci)
  if (currentApproverNav === 'antrian') {
    const isEmgTicket = (t) => Boolean(
      t.isEmergency ||
      (t.id && (t.id.includes('-EMG-') || t.id.startsWith('TK-EMG'))) ||
      t.status === 'Menunggu Otorisasi Darurat'
    );

    // Comparator: Izin Darurat SELALU diprioritaskan di paling awal antrean
    const priorityEmergencyComparator = (a, b) => {
      const aIsEmg = isEmgTicket(a);
      const bIsEmg = isEmgTicket(b);
      if (aIsEmg && !bIsEmg) return -1;
      if (!aIsEmg && bIsEmg) return 1;

      // Sekunder: terbaru diajukan tampil lebih dulu
      const parseTime = (ticket) => {
        const val = ticket.submittedAt || ticket.createdAt || ticket.plannedExit || 0;
        const d = typeof window.parseTicketDateTime === 'function' ? window.parseTicketDateTime(val) : new Date(val);
        return (d && !isNaN(d.getTime())) ? d.getTime() : 0;
      };
      return parseTime(b) - parseTime(a);
    };

    // 1. Pengajuan tertunda yang ditujukan ke atasan aktif saat ini (Termasuk izin langsung & dialihkan ke Anda)
    const pendingListAll = ticketsList.filter(t =>
      t.status !== 'Dibatalkan' &&
      t.status !== 'Ditolak' &&
      t.status !== 'Selesai' &&
      isTicketAssignedToCurrentApprover(t) &&
      (t.status === 'Menunggu Persetujuan' ||
        t.status === 'Menunggu Otorisasi Darurat' ||
        t.status === 'Menunggu Verifikasi Atasan' ||
        (t.pendingExtension && t.pendingExtension.status === 'Menunggu Persetujuan'))
    );
    pendingListAll.sort(priorityEmergencyComparator);

    // KELOMPOK 1: Pengajuan langsung di bawah naungan kerja atasan ini (Reguler & Darurat)
    const group1All = pendingListAll.filter(t => isTicketDirectAssigned(t));

    // KELOMPOK 2: Pengajuan yang dialihkan ke atasan ini (Karyawan pilih bukan atasan langsung, dan atasan ini wajib setujui/tolak)
    const group2All = pendingListAll.filter(t => isTicketIncomingReassigned(t));

    // 2. Pengajuan bawahan langsung yang dialihkan ke atasan lain
    const reassignedAwayListAll = ticketsList.filter(t =>
      t.status !== 'Dibatalkan' &&
      t.status !== 'Ditolak' &&
      t.status !== 'Selesai' &&
      isTicketReassignedFromCurrentApprover(t) &&
      (t.status === 'Menunggu Persetujuan' || t.status === 'Menunggu Otorisasi Darurat')
    );

    // 3. Pengajuan dinas rombongan di mana staf adalah bawahan langsung atasan ini (tembusan pengawasan)
    const currentApproverForQueue = getCurrentApproverActor();
    const currApproverNip = (currentApproverForQueue.nip || '').trim();
    const currApproverName = cleanPersonName(currentApproverForQueue.name || '');

    const memberDinasListAll = ticketsList.filter(t =>
      t.status !== 'Dibatalkan' &&
      t.status !== 'Ditolak' &&
      t.status !== 'Selesai' &&
      !isTicketAssignedToCurrentApprover(t) &&
      !isTicketReassignedFromCurrentApprover(t) &&
      (t.status === 'Menunggu Persetujuan' || t.status === 'Menunggu Otorisasi Darurat') &&
      t.isGroupDinas &&
      Array.isArray(t.members) &&
      t.members.some(m => isMemberMySubordinate(m, currApproverNip, currApproverName))
    );

    // KELOMPOK 3: Pengajuan bawahan yang dialihkan ke atasan lain (Hanya lihat detail pengajuan)
    const group3Map = new Map();
    reassignedAwayListAll.forEach(t => group3Map.set(t.id, t));
    memberDinasListAll.forEach(t => {
      if (!group3Map.has(t.id)) group3Map.set(t.id, t);
    });
    const group3All = Array.from(group3Map.values());
    group3All.sort(priorityEmergencyComparator);

    const searchAntrianInput = document.getElementById('searchApproverAntrianInput');
    const antrianSearchRaw = searchAntrianInput ? searchAntrianInput.value.trim() : '';
    const antrianSearchVal = antrianSearchRaw.toLowerCase();
    const matchesAntrianSearch = (t) => {
      if (!antrianSearchVal) return true;
      const memberNames = Array.isArray(t.members)
        ? t.members.map(m => `${m.name || ''} ${m.nip || ''}`).join(' ')
        : '';
      const matcher = typeof window.matchSearchTokens === 'function' ? window.matchSearchTokens : null;
      if (matcher) {
        return matcher(antrianSearchVal, t.id, t.applicantName, t.applicantNip, t.destination, t.reason, t.department, t.approverName, t.category, t.type, memberNames);
      }
      return (
        (t.id && t.id.toLowerCase().includes(antrianSearchVal)) ||
        (t.applicantName && t.applicantName.toLowerCase().includes(antrianSearchVal)) ||
        (t.applicantNip && t.applicantNip.toLowerCase().includes(antrianSearchVal)) ||
        (t.destination && t.destination.toLowerCase().includes(antrianSearchVal)) ||
        (t.reason && t.reason.toLowerCase().includes(antrianSearchVal)) ||
        (t.department && t.department.toLowerCase().includes(antrianSearchVal)) ||
        (memberNames && memberNames.toLowerCase().includes(antrianSearchVal))
      );
    };

    const group1Filtered = group1All.filter(matchesAntrianSearch);
    const group2Filtered = group2All.filter(matchesAntrianSearch);
    const group3Filtered = group3All.filter(matchesAntrianSearch);

    // Tab 3 Kelompok Antrean: 'direct' (Reguler & Darurat), 'incoming' (Persetujuan Pengalihan), 'outgoing' (Pantau Pengalihan)
    const validAntrianTabs = ['direct', 'incoming', 'outgoing'];
    const activeTab = validAntrianTabs.includes(window.currentApproverAntrianFilter) ? window.currentApproverAntrianFilter : 'direct';
    window.currentApproverAntrianFilter = activeTab;

    const btnDirect = document.getElementById('btnFilterAntrianDirect');
    const btnIncoming = document.getElementById('btnFilterAntrianIncoming');
    const btnOutgoing = document.getElementById('btnFilterAntrianOutgoing');

    if (btnDirect) btnDirect.classList.toggle('active', activeTab === 'direct');
    if (btnIncoming) btnIncoming.classList.toggle('active', activeTab === 'incoming');
    if (btnOutgoing) btnOutgoing.classList.toggle('active', activeTab === 'outgoing');

    const countDirect = document.getElementById('countAntrianDirect');
    const countIncoming = document.getElementById('countAntrianIncoming');
    const countOutgoing = document.getElementById('countAntrianOutgoing');
    const headingPendingBadge = document.getElementById('headingPendingBadge');
    const approverSectionHeading = document.getElementById('approverSectionHeading');

    if (countDirect) countDirect.textContent = group1Filtered.length;
    if (countIncoming) countIncoming.textContent = group2Filtered.length;
    if (countOutgoing) countOutgoing.textContent = group3Filtered.length;

    updateAntrianScanOutBalloon(group1All, group2All, group3All, activeTab);

    const tabConfig = {
      direct: {
        num: 1,
        headingTitle: 'Daftar Antrean Reguler & Darurat',
        title: 'Daftar antrean pengajuan (regular dan darurat)',
        subtitle: 'Pengajuan langsung di bawah naungan kerja Anda (Wajib Anda putuskan)',
        items: group1Filtered,
        badgeColor: '#047857',
        badgeBg: '#d1fae5',
        badgeText: '#065f46',
        isReadOnly: false,
        emptyText: antrianSearchRaw
          ? `Tidak ada antrean yang cocok dengan pencarian "${antrianSearchRaw}".`
          : 'Tidak ada antrean pengajuan reguler & darurat langsung saat ini.'
      },
      incoming: {
        num: 2,
        headingTitle: 'Daftar Antrean Persetujuan Pengalihan',
        title: 'Daftar antrean pengajuan yang dialihkan',
        subtitle: 'Karyawan memilih Anda sebagai peninjau pengganti (Wajib Anda setujui atau tolak)',
        items: group2Filtered,
        badgeColor: '#0284c7',
        badgeBg: '#e0f2fe',
        badgeText: '#0369a1',
        isReadOnly: false,
        emptyText: antrianSearchRaw
          ? `Tidak ada antrean yang cocok dengan pencarian "${antrianSearchRaw}".`
          : 'Tidak ada antrean pengajuan yang dialihkan ke Anda saat ini.'
      },
      outgoing: {
        num: 3,
        headingTitle: 'Daftar Pengajuan Bawahan Dialihkan',
        title: 'Daftar pengajuan bawahan yang dialihkan ke atasan lain',
        subtitle: 'Karyawan memilih atasan lain — Atasan langsung hanya bisa melihat detail pengajuannya',
        items: group3Filtered,
        badgeColor: '#d97706',
        badgeBg: '#fef3c7',
        badgeText: '#92400e',
        isReadOnly: true,
        emptyText: antrianSearchRaw
          ? `Tidak ada antrean yang cocok dengan pencarian "${antrianSearchRaw}".`
          : 'Tidak ada pengajuan bawahan yang dialihkan ke atasan lain saat ini.'
      }
    };

    const currentGroup = tabConfig[activeTab];
    if (approverSectionHeading) approverSectionHeading.textContent = currentGroup.headingTitle;
    if (headingPendingBadge) headingPendingBadge.textContent = currentGroup.items.length;
    if (window.currentActor === 'approver' || window.currentActor === 'approver2') {
      window.currentDetailTicketIds = currentGroup.items.map(t => t.id);
    }

    if (currentGroup.items.length === 0) {
      if (containerApproverPendingQueue) containerApproverPendingQueue.innerHTML = '';
      if (emptyApproverPendingBox) {
        emptyApproverPendingBox.style.display = 'flex';
        const emptyMsg = emptyApproverPendingBox.querySelector('p');
        if (emptyMsg) {
          emptyMsg.textContent = currentGroup.emptyText;
        }
      }
    } else {
      if (emptyApproverPendingBox) emptyApproverPendingBox.style.display = 'none';
      if (containerApproverPendingQueue) {
        const isAntrianTable = (window.currentApproverAntrianViewMode === 'table');
        const queueHtml = renderQueueGroupSection(
          currentGroup.num,
          currentGroup.title,
          currentGroup.subtitle,
          currentGroup.items,
          currentGroup.badgeColor,
          currentGroup.badgeBg,
          currentGroup.badgeText,
          currentGroup.isReadOnly,
          isAntrianTable,
          currentGroup.emptyText,
          false
        );

        containerApproverPendingQueue.innerHTML = queueHtml;
        if (isAntrianTable && typeof window.enableDragScroll === 'function') {
          containerApproverPendingQueue.querySelectorAll('.figma-table-card').forEach(card => {
            window.enableDragScroll(card);
          });
        }
      }
    }
    return;
  }

  // 3. PELACAKAN IZIN KARYAWAN (HANYA IZIN AKTIF / BERJALAN)
  if (currentApproverNav === 'pelacakan' || currentApproverNav === 'tim') {
    const activeStatuses = ['Sedang di Luar', 'Terlambat', 'Disetujui', 'Menunggu Verifikasi Atasan', 'Menunggu Bukti Kedatangan'];
    let list = ticketsList.filter(t =>
      !isDeletedByCurrentApprover(t) &&
      isTicketUnderMySupervision(t) &&
      activeStatuses.includes(t.status)
    );

    // Filter Pencarian (Cari tiket, alasan, tujuan, pemohon, NIP, departemen)
    const searchAppInput = document.getElementById('searchApproverInput');
    const searchVal = searchAppInput ? searchAppInput.value.trim().toLowerCase() : '';
    if (searchVal) {
      const matcher = typeof window.matchSearchTokens === 'function' ? window.matchSearchTokens : null;
      if (matcher) {
        list = list.filter(t => matcher(searchVal, t.id, t.applicantName, t.applicantNip, t.destination, t.reason, t.department, t.approverName, t.category, t.type));
      } else {
        list = list.filter(t =>
          (t.id && t.id.toLowerCase().includes(searchVal)) ||
          (t.applicantName && t.applicantName.toLowerCase().includes(searchVal)) ||
          (t.applicantNip && t.applicantNip.toLowerCase().includes(searchVal)) ||
          (t.destination && t.destination.toLowerCase().includes(searchVal)) ||
          (t.reason && t.reason.toLowerCase().includes(searchVal)) ||
          (t.department && t.department.toLowerCase().includes(searchVal))
        );
      }
    }

    // Filter Periode Tanggal
    const filterAppPeriod = document.getElementById('filterApproverPeriod');
    const period = filterAppPeriod ? filterAppPeriod.value : 'all';
    if (period !== 'all' && typeof window.matchesPeriodFilter === 'function') {
      list = list.filter(t => window.matchesPeriodFilter(t, period));
    }

    // Filter Kategori
    const filterAppCat = document.getElementById('filterApproverCategory');
    const catVal = filterAppCat ? filterAppCat.value : 'all';
    if (catVal !== 'all') {
      list = list.filter(t => t.category === catVal);
    }

    // Filter Tipe Izin
    const filterAppType = document.getElementById('filterApproverType');
    const typeVal = filterAppType ? filterAppType.value : 'all';
    if (typeVal !== 'all') {
      list = list.filter(t => t.type === typeVal);
    }

    // Filter Status (Hanya status aktif)
    const filterAppStatus = document.getElementById('filterApproverStatus');
    const statusVal = filterAppStatus ? filterAppStatus.value : 'all';
    if (statusVal === 'emergency') {
      list = list.filter(t => t.isEmergency || (t.id && (t.id.startsWith('TK-EMG') || t.id.includes('-EMG-'))));
    } else if (statusVal === 'outside') {
      list = list.filter(t => t.status === 'Sedang di Luar' || t.status === 'Terlambat');
    } else if (statusVal === 'Sedang di Luar') {
      list = list.filter(t => t.status === 'Sedang di Luar' && !t.isLate);
    } else if (statusVal === 'Terlambat') {
      list = list.filter(t => t.status === 'Terlambat' || t.isLate);
    } else if (statusVal !== 'all') {
      list = list.filter(t => t.status === statusVal);
    }

    // Sorting Pelacakan
    const sortAppEl = document.getElementById('sortApproverTracking');
    const sortAppOrder = sortAppEl ? sortAppEl.value : 'desc';

    list = [...list];
    list.sort((a, b) => {
      const parseD = (t) => {
        const raw = t.createdAt || t.plannedExit || 0;
        const d = (typeof window.parseTicketDateTime === 'function') ? window.parseTicketDateTime(raw) : new Date(raw);
        return (d && !isNaN(d.getTime())) ? d.getTime() : 0;
      };
      const dA = parseD(a);
      const dB = parseD(b);
      return sortAppOrder === 'asc' ? dA - dB : dB - dA;
    });

    // View toggle state
    const btnApproverViewCard = document.getElementById('btnApproverViewCard');
    const btnApproverViewTable = document.getElementById('btnApproverViewTable');
    if (btnApproverViewCard && btnApproverViewTable) {
      btnApproverViewCard.classList.toggle('active', window.currentApproverViewMode !== 'table');
      btnApproverViewTable.classList.toggle('active', window.currentApproverViewMode === 'table');
    }

    const metaEl = document.getElementById('figmaApproverPelacakanMeta');
    const btnsEl = document.getElementById('figmaApproverPelacakanBtns');
    const barEl = document.getElementById('figmaApproverPelacakanPagination');

    const isPelacakanTable = (window.currentApproverViewMode === 'table');
    const currentApproverForTracking = getCurrentApproverActor();
    const currApproverNip = (currentApproverForTracking.nip || '').trim();
    const currApproverName = cleanPersonName(currentApproverForTracking.name || '');

    // KELOMPOK 1: Pelacakan Izin Pengajuan Langsung (Reguler & Darurat)
    const pGroup1 = list.filter(t => isTicketDirectAssigned(t));

    // KELOMPOK 2: Pelacakan Pengajuan yang Dialihkan ke Anda
    const pGroup2 = list.filter(t => isTicketIncomingReassigned(t));

    // KELOMPOK 3: Pelacakan Pengajuan Bawahan yang Dialihkan ke Atasan Lain / Tembusan Rombongan
    const pGroup3 = list.filter(t =>
      isTicketOutgoingReassigned(t) ||
      (t.isGroupDinas && Array.isArray(t.members) && t.members.some(m => isMemberMySubordinate(m, currApproverNip, currApproverName)) && !isTicketAssignedToCurrentApprover(t))
    );

    const validPelacakanTabs = ['direct', 'incoming', 'outgoing'];
    const activePelacakanTab = validPelacakanTabs.includes(window.currentApproverPelacakanFilter) ? window.currentApproverPelacakanFilter : 'direct';
    window.currentApproverPelacakanFilter = activePelacakanTab;

    const btnPDirect = document.getElementById('btnFilterPelacakanDirect');
    const btnPIncoming = document.getElementById('btnFilterPelacakanIncoming');
    const btnPOutgoing = document.getElementById('btnFilterPelacakanOutgoing');
    if (btnPDirect) btnPDirect.classList.toggle('active', activePelacakanTab === 'direct');
    if (btnPIncoming) btnPIncoming.classList.toggle('active', activePelacakanTab === 'incoming');
    if (btnPOutgoing) btnPOutgoing.classList.toggle('active', activePelacakanTab === 'outgoing');

    const countPDirect = document.getElementById('countPelacakanDirect');
    const countPIncoming = document.getElementById('countPelacakanIncoming');
    const countPOutgoing = document.getElementById('countPelacakanOutgoing');
    if (countPDirect) countPDirect.textContent = pGroup1.length;
    if (countPIncoming) countPIncoming.textContent = pGroup2.length;
    if (countPOutgoing) countPOutgoing.textContent = pGroup3.length;

    const pelacakanTabConfig = {
      direct: {
        num: 1,
        title: 'Pelacakan izin pengajuan langsung (regular dan darurat)',
        subtitle: 'Izin aktif bawahan langsung di bawah naungan kerja Anda',
        items: pGroup1,
        badgeColor: '#047857',
        badgeBg: '#d1fae5',
        badgeText: '#065f46',
        isReadOnly: false,
        emptyText: 'Tidak ada izin aktif langsung saat ini.'
      },
      incoming: {
        num: 2,
        title: 'Pelacakan pengajuan yang dialihkan ke Anda',
        subtitle: 'Izin aktif yang dialihkan dari atasan lain ke Anda',
        items: pGroup2,
        badgeColor: '#0284c7',
        badgeBg: '#e0f2fe',
        badgeText: '#0369a1',
        isReadOnly: false,
        emptyText: 'Tidak ada izin aktif yang dialihkan ke Anda saat ini.'
      },
      outgoing: {
        num: 3,
        title: 'Pelacakan pengajuan bawahan yang dialihkan ke atasan lain',
        subtitle: 'Izin aktif staf bawahan yang disetujui / diproses atasan lain (Hanya Lihat Detail)',
        items: pGroup3,
        badgeColor: '#d97706',
        badgeBg: '#fef3c7',
        badgeText: '#92400e',
        isReadOnly: true,
        emptyText: 'Tidak ada izin aktif bawahan yang dialihkan ke atasan lain saat ini.'
      }
    };

    const currentPGroup = pelacakanTabConfig[activePelacakanTab];

    if (currentPGroup.items.length === 0) {
      if (containerApproverRequests) containerApproverRequests.innerHTML = '';
      if (emptyApproverBox) {
        emptyApproverBox.style.display = 'flex';
        const pMsg = emptyApproverBox.querySelector('p');
        if (pMsg) pMsg.textContent = currentPGroup.emptyText;
      }
      if (barEl) barEl.style.display = 'none';
      return;
    }

    if (emptyApproverBox) emptyApproverBox.style.display = 'none';
    if (window.currentActor === 'approver' || window.currentActor === 'approver2') {
      window.currentDetailTicketIds = currentPGroup.items.map(t => t.id);
    }

    const pelacakanHtml = renderQueueGroupSection(
      currentPGroup.num,
      currentPGroup.title,
      currentPGroup.subtitle,
      currentPGroup.items,
      currentPGroup.badgeColor,
      currentPGroup.badgeBg,
      currentPGroup.badgeText,
      currentPGroup.isReadOnly,
      isPelacakanTable,
      currentPGroup.emptyText,
      true
    );

    if (containerApproverRequests) {
      containerApproverRequests.innerHTML = pelacakanHtml;
      if (isPelacakanTable && typeof window.enableDragScroll === 'function') {
        containerApproverRequests.querySelectorAll('.figma-table-card').forEach(card => {
          window.enableDragScroll(card);
        });
      }
    }

    if (barEl) barEl.style.display = 'flex';
    if (metaEl) metaEl.textContent = `Menampilkan ${currentPGroup.items.length} izin aktif pada tab ini`;
    if (btnsEl) btnsEl.innerHTML = '';
    return;
  }

  // 4. RIWAYAT IZIN KARYAWAN (HANYA STATUS FINAL: SELESAI, DITOLAK, KEDALUWARSA — TIDAK TERMASUK DIBATALKAN)
  if (currentApproverNav === 'riwayat') {
    const finalStatuses = ['Selesai', 'Ditolak', 'Kedaluwarsa'];
    let list = ticketsList.filter(t =>
      !isDeletedByCurrentApprover(t) &&
      isTicketUnderMySupervision(t) &&
      finalStatuses.includes(t.status)
    );

    // Filter Pencarian
    const searchRiwayatInput = document.getElementById('searchApproverRiwayatInput');
    const searchVal = searchRiwayatInput ? searchRiwayatInput.value.trim().toLowerCase() : '';
    if (searchVal) {
      const matcher = typeof window.matchSearchTokens === 'function' ? window.matchSearchTokens : null;
      if (matcher) {
        list = list.filter(t => matcher(searchVal, t.id, t.applicantName, t.applicantNip, t.destination, t.reason, t.department, t.approverName, t.category, t.type));
      } else {
        list = list.filter(t =>
          (t.id && t.id.toLowerCase().includes(searchVal)) ||
          (t.applicantName && t.applicantName.toLowerCase().includes(searchVal)) ||
          (t.applicantNip && t.applicantNip.toLowerCase().includes(searchVal)) ||
          (t.destination && t.destination.toLowerCase().includes(searchVal)) ||
          (t.reason && t.reason.toLowerCase().includes(searchVal)) ||
          (t.department && t.department.toLowerCase().includes(searchVal))
        );
      }
    }

    // Filter Periode Tanggal
    const filterRiwayatPeriod = document.getElementById('filterApproverRiwayatPeriod');
    const period = filterRiwayatPeriod ? filterRiwayatPeriod.value : 'all';
    if (period !== 'all' && typeof window.matchesPeriodFilter === 'function') {
      list = list.filter(t => window.matchesPeriodFilter(t, period));
    }

    // Filter Kategori
    const filterRiwayatCat = document.getElementById('filterApproverRiwayatCategory');
    const catVal = filterRiwayatCat ? filterRiwayatCat.value : 'all';
    if (catVal !== 'all') {
      list = list.filter(t => t.category === catVal);
    }

    // Filter Tipe Izin
    const filterRiwayatType = document.getElementById('filterApproverRiwayatType');
    const typeVal = filterRiwayatType ? filterRiwayatType.value : 'all';
    if (typeVal !== 'all') {
      list = list.filter(t => t.type === typeVal);
    }

    // Filter Status Final
    const filterRiwayatStatus = document.getElementById('filterApproverRiwayatStatus');
    const statusVal = filterRiwayatStatus ? filterRiwayatStatus.value : 'all';
    if (statusVal === 'emergency') {
      list = list.filter(t => t.isEmergency || (t.id && (t.id.startsWith('TK-EMG') || t.id.includes('-EMG-'))));
    } else if (statusVal === 'Selesai') {
      list = list.filter(t => t.status === 'Selesai' || t.status === 'Selesai (Terlambat)');
    } else if (statusVal === 'Kedaluwarsa') {
      list = list.filter(t => t.status === 'Kedaluwarsa' || t.status === 'Kadaluwarsa');
    } else if (statusVal !== 'all') {
      list = list.filter(t => t.status === statusVal);
    }

    // Sorting Riwayat
    const sortRiwayatEl = document.getElementById('sortApproverRiwayat');
    const sortOrder = sortRiwayatEl ? sortRiwayatEl.value : 'desc';

    list = [...list];
    list.sort((a, b) => {
      const parseD = (t) => {
        const raw = t.approvedAt || t.rejectedAt || t.createdAt || t.plannedExit || 0;
        const d = (typeof window.parseTicketDateTime === 'function') ? window.parseTicketDateTime(raw) : new Date(raw);
        return (d && !isNaN(d.getTime())) ? d.getTime() : 0;
      };
      const dA = parseD(a);
      const dB = parseD(b);
      return sortOrder === 'asc' ? dA - dB : dB - dA;
    });

    const containerApproverRiwayatRequests = document.getElementById('containerApproverRiwayatRequests');
    const emptyApproverRiwayatBox = document.getElementById('emptyApproverRiwayatBox');

    // View toggle state
    const btnApproverRiwayatViewCard = document.getElementById('btnApproverRiwayatViewCard');
    const btnApproverRiwayatViewTable = document.getElementById('btnApproverRiwayatViewTable');
    if (btnApproverRiwayatViewCard && btnApproverRiwayatViewTable) {
      btnApproverRiwayatViewCard.classList.toggle('active', window.currentApproverRiwayatViewMode !== 'table');
      btnApproverRiwayatViewTable.classList.toggle('active', window.currentApproverRiwayatViewMode === 'table');
    }

    const totalItems = list.length;
    const pageSize = 6;
    const totalPages = Math.ceil(totalItems / pageSize) || 1;
    window.appRiwayatCurrentPage = window.appRiwayatCurrentPage || 1;
    if (window.appRiwayatCurrentPage > totalPages) window.appRiwayatCurrentPage = totalPages;
    const currentPage = window.appRiwayatCurrentPage;
    const startIndex = (currentPage - 1) * pageSize;
    const endIndex = Math.min(startIndex + pageSize, totalItems);
    if (window.currentActor === 'approver' || window.currentActor === 'approver2') {
      window.currentDetailTicketIds = list.map(t => t.id);
    }
    const pageItems = list.slice(startIndex, endIndex);

    const metaEl = document.getElementById('figmaApproverRiwayatMeta');
    const btnsEl = document.getElementById('figmaApproverRiwayatBtns');
    const barEl = document.getElementById('figmaApproverRiwayatPagination');
    if (barEl) barEl.style.display = totalItems === 0 ? 'none' : 'flex';
    if (metaEl) metaEl.textContent = totalItems === 0 ? 'Menampilkan 0 dari 0 data' : `Menampilkan ${startIndex + 1}–${endIndex} dari ${totalItems} data`;
    if (btnsEl && typeof window.renderGenericPaginationButtons === 'function') {
      window.renderGenericPaginationButtons(btnsEl, totalPages, currentPage, (newPage) => {
        window.appRiwayatCurrentPage = newPage;
        renderApproverView();
      });
    }

    if (totalItems === 0) {
      if (typeof window.renderRiwayatSelectionBar === 'function') window.renderRiwayatSelectionBar('approver', []);
      if (containerApproverRiwayatRequests) containerApproverRiwayatRequests.innerHTML = '';
      if (emptyApproverRiwayatBox) emptyApproverRiwayatBox.style.display = 'flex';
      return;
    }

    if (emptyApproverRiwayatBox) emptyApproverRiwayatBox.style.display = 'none';
    if (typeof window.renderRiwayatSelectionBar === 'function') {
      window.renderRiwayatSelectionBar('approver', pageItems.map(t => t.id));
    }
    if (window.currentApproverRiwayatViewMode === 'table') {
      renderApproverTable(pageItems, containerApproverRiwayatRequests);
    } else {
      renderApproverCards(pageItems, containerApproverRiwayatRequests, true);
    }
    return;
  }
}
// APPROVAL & REJECTION MODALS
function openApproveModal(ticketId) {
  const ticketsList = window.ticketsList || [];
  const ticket = ticketsList.find(t => t.id === ticketId);
  if (!ticket) return;

  if (!isTicketAssignedToCurrentApprover(ticket)) {
    if (typeof window.showToast === 'function') {
      window.showToast('Wewenang ditolak: Anda bukan atasan yang ditugaskan untuk menyetujui izin ini.', 'danger');
    }
    return;
  }

  if (!['Menunggu Persetujuan', 'Menunggu Otorisasi Darurat'].includes(ticket.status)) {
    if (typeof window.showToast === 'function') {
      window.showToast('Tiket ini sudah diproses dan tidak dapat disetujui ulang.', 'warning');
    }
    return;
  }

  const modalTicketDetail = document.getElementById('modalTicketDetail');
  if (modalTicketDetail && modalTicketDetail.classList.contains('open')) {
    const navIds = typeof window.getTicketDetailNavigationIds === 'function'
      ? window.getTicketDetailNavigationIds(ticketId)
      : (Array.isArray(window.currentDetailTicketIds) ? [...window.currentDetailTicketIds] : [ticketId]);
    window._detailDecisionOrigin = { ticketId, ids: navIds };
  } else {
    window._detailDecisionOrigin = null;
  }

  // Cek preferensi sesi: Jika user memilih lewati pop up konfirmasi approve
  if (sessionStorage.getItem('kujang_skip_confirm_approve') === 'true') {
    window.currentDecisionTicketId = ticketId;
    confirmApproveDecision();
    return;
  }

  if (modalTicketDetail) modalTicketDetail.classList.remove('open');

  window.currentDecisionTicketId = ticketId;
  const approveTicketId = document.getElementById('approveTicketId');
  const approveEmployeeName = document.getElementById('approveEmployeeName');
  const approveNoteInput = document.getElementById('approveNoteInput');
  const modalApproveDecision = document.getElementById('modalApproveDecision');
  const chkDontShowApprove = document.getElementById('chkDontShowApproveConfirm');

  if (approveTicketId) approveTicketId.textContent = ticket.id;
  if (approveEmployeeName) approveEmployeeName.textContent = ticket.applicantName || 'Budi Pratama';
  if (approveNoteInput) approveNoteInput.value = '';
  if (chkDontShowApprove) chkDontShowApprove.checked = false;
  if (modalApproveDecision) modalApproveDecision.classList.add('open');
}

function openRejectModal(ticketId) {
  const ticketsList = window.ticketsList || [];
  const ticket = ticketsList.find(t => t.id === ticketId);
  if (!ticket) return;

  if (!isTicketAssignedToCurrentApprover(ticket)) {
    if (typeof window.showToast === 'function') {
      window.showToast('Wewenang ditolak: Anda bukan atasan yang ditugaskan untuk menolak izin ini.', 'danger');
    }
    return;
  }

  const modalTicketDetail = document.getElementById('modalTicketDetail');
  if (modalTicketDetail && modalTicketDetail.classList.contains('open')) {
    const navIds = typeof window.getTicketDetailNavigationIds === 'function'
      ? window.getTicketDetailNavigationIds(ticketId)
      : (Array.isArray(window.currentDetailTicketIds) ? [...window.currentDetailTicketIds] : [ticketId]);
    window._detailDecisionOrigin = { ticketId, ids: navIds };
  } else {
    window._detailDecisionOrigin = null;
  }
  if (modalTicketDetail) modalTicketDetail.classList.remove('open');

  window.currentDecisionTicketId = ticketId;
  const rejectTicketId = document.getElementById('rejectTicketId');
  const rejectEmployeeName = document.getElementById('rejectEmployeeName');
  const rejectReasonInput = document.getElementById('rejectReasonInput');
  const modalRejectDecision = document.getElementById('modalRejectDecision');

  if (rejectTicketId) rejectTicketId.textContent = ticket.id;
  if (rejectEmployeeName) rejectEmployeeName.textContent = ticket.applicantName || 'Budi Pratama';
  if (rejectReasonInput) rejectReasonInput.value = '';
  if (modalRejectDecision) modalRejectDecision.classList.add('open');
}

function confirmApproveDecision() {
  const btn = document.getElementById('btnConfirmApprove');
  if (btn && btn.disabled) return;
  if (btn) btn.disabled = true;
  setTimeout(() => { if (btn) btn.disabled = false; }, 800);

  const ticketsList = window.ticketsList || [];
  const ticketId = window.currentDecisionTicketId;
  const ticket = ticketsList.find(t => t.id === ticketId);
  if (!ticket) return;
  if (!['Menunggu Persetujuan', 'Menunggu Otorisasi Darurat'].includes(ticket.status)) {
    if (typeof window.showToast === 'function') {
      window.showToast(`Tiket berstatus "${ticket.status}" tidak dapat disetujui ulang.`, 'warning');
    }
    return;
  }
  if (!isTicketAssignedToCurrentApprover(ticket)) {
    if (typeof window.showToast === 'function') {
      window.showToast('Wewenang ditolak: Anda bukan atasan yang ditugaskan untuk menyetujui izin ini.', 'danger');
    }
    return;
  }

  const approveNoteInput = document.getElementById('approveNoteInput');
  const note = (approveNoteInput && approveNoteInput.value.trim()) || 'Disetujui. Pastikan koordinasi selesai tepat waktu.';
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const nowFormatted = `${now.getDate()} ${['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'][now.getMonth()]} ${now.getFullYear()}, ${pad(now.getHours())}:${pad(now.getMinutes())} WIB`;

  const approverActor = getCurrentApproverActor();
  const approverName = approverActor.name;
  const approverTitle = approverActor.title || approverActor.role || 'Atasan Peninjau';

  ticket.status = 'Disetujui';
  ticket.emergencyLocked = false;
  ticket.qrLocked = false;
  ticket.approverNote = note;
  ticket.approvedAt = nowFormatted;
  if (!ticket.timeline) ticket.timeline = [];
  ticket.timeline.push(
    {
      event: 'Disetujui Atasan',
      time: nowFormatted,
      by: `${approverName} (${approverTitle})`,
      desc: `Persetujuan diberikan. Catatan: "${note}"`
    },
    {
      event: 'QR Code Diterbitkan',
      time: nowFormatted,
      by: 'Sistem Gerbang Digital',
      desc: 'Tiket QR aktif resmi siap dipindai di Pos Jaga Utama.'
    }
  );

  window.saveTickets(ticketsList);

  if (window.SyncEngine && typeof window.SyncEngine.callUpdateTicket === 'function') {
    window.SyncEngine.callUpdateTicket({
      ticketId: ticket.id,
      action: 'approve',
      approverNip: approverActor.nip,
      approverName: approverName,
      approverTitle: approverTitle,
      approverNote: note
    });
  }

  if (typeof window.createNotification === 'function') {
    window.createNotification({
      recipientRole: 'karyawan',
      recipientNip: ticket.applicantNip || 'PK-2024-8841',
      recipientName: ticket.applicantName || 'Budi Pratama, S.T.',
      actorSource: 'approver',
      type: 'disetujui',
      title: 'Pengajuan Disetujui',
      message: `Pengajuan izin Anda (#${ticket.id}) telah disetujui oleh ${approverName}. QR Code resmi siap digunakan.`,
      ticketId: ticket.id,
      priority: 'normal',
      eventId: `approved_${ticket.id}`
    });

    if (ticket.isGroupDinas && Array.isArray(ticket.members)) {
      const activeMembers = ticket.members.filter(m => m.status !== 'batal');

      // 1. Notifikasi ke masing-masing anggota aktif
      activeMembers.forEach(m => {
        window.createNotification({
          recipientRole: 'karyawan',
          recipientNip: m.nip,
          recipientName: m.name,
          actorSource: 'approver',
          type: 'disetujui',
          title: 'Pengajuan Dinas Disetujui',
          message: `Pengajuan dinas bersama (#${ticket.id}) telah disetujui oleh ${approverName}. Siap scan out bersama di Pos Jaga.`,
          ticketId: ticket.id,
          priority: 'normal',
          eventId: `approved_${ticket.id}_${m.nip}`
        });
      });

      // 2. Poin 4: Tembusan Otomatis (FYI) ke Atasan Masing-Masing Anggota
      const allUsers = (typeof window.loadUsers === 'function' ? window.loadUsers() : window.MOCK_USERS) || [];
      const currentApproverNip = approverActor.nip || ticket.approverNip;
      const supGroupMap = {}; // { [supNip]: { nip, name, members: [] } }

      activeMembers.forEach(m => {
        const u = allUsers.find(x => x.nip === m.nip);
        const supName = (u && (u.directSupervisor || u.supervisor)) || m.supervisor;
        if (!supName) return;

        // Cari profil atasan dari master data
        const supUser = allUsers.find(x => x.name === supName || (supName.includes('Dewi') && x.nip === 'PK-2012-0845') || (supName.includes('Subagja') && x.nip === 'PK-2012-0543') || (supName.includes('Hendra') && x.nip === 'PK-2015-1002'));
        const supNip = supUser ? supUser.nip : null;

        // Jika atasan anggota berbeda dengan atasan yang menyetujui tiket ini
        if (supNip && supNip !== currentApproverNip) {
          if (!supGroupMap[supNip]) {
            supGroupMap[supNip] = {
              nip: supNip,
              name: (supUser && supUser.name) || supName,
              members: []
            };
          }
          // Ambil nama untuk notifikasi (misal "Bima" atau "Bima Arya")
          const shortName = m.name.split(',')[0].trim();
          supGroupMap[supNip].members.push(shortName);
        }
      });

      // Kirim notifikasi tembusan terkelompok per atasan
      const exitSchedule = ticket.plannedExit ? (typeof window.formatDisplayDate === 'function' ? window.formatDisplayDate(ticket.plannedExit) : ticket.plannedExit.replace('T', ' ')) : '08.30';
      const returnSchedule = ticket.estimatedReturn ? (typeof window.formatDisplayDate === 'function' ? window.formatDisplayDate(ticket.estimatedReturn) : ticket.estimatedReturn.replace('T', ' ')) : '13.00';
      const destStr = ticket.destination || 'Lokasi Dinas';

      Object.values(supGroupMap).forEach(supObj => {
        let formattedMembers = '';
        if (supObj.members.length === 1) {
          formattedMembers = supObj.members[0];
        } else if (supObj.members.length === 2) {
          formattedMembers = `${supObj.members[0]} dan ${supObj.members[1]}`;
        } else {
          formattedMembers = supObj.members.slice(0, -1).join(', ') + ' dan ' + supObj.members[supObj.members.length - 1];
        }

        const initiatorShort = (ticket.applicantName || 'Inisiator').split(',')[0].trim();
        const fyiMessage = `ℹ️ Informasi Tugas Dinas Staf: Staf Anda (${formattedMembers}) terdaftar dalam Perjalanan Dinas Luar bersama tim (Inisiator: ${initiatorShort}) ke ${destStr}, jadwal ${exitSchedule} - ${returnSchedule}. Izin telah disahkan oleh ${approverName}.`;

        window.createNotification({
          recipientRole: 'approver',
          recipientNip: supObj.nip,
          recipientName: supObj.name,
          actorSource: 'approver',
          type: 'info_tembusan',
          title: 'Informasi Tugas Dinas Staf (Tembusan)',
          message: fyiMessage,
          ticketId: ticket.id,
          priority: 'normal',
          eventId: `fyi_dinas_${ticket.id}_${supObj.nip}`
        });

        ticket.timeline.push({
          event: 'Tembusan Notifikasi Atasan',
          time: nowFormatted,
          by: 'Sistem Gatepass Otomatis',
          desc: `Tembusan informasi tugas dinas staf dikirim ke ${supObj.name} untuk: ${formattedMembers}.`
        });
      });
      if (Object.keys(supGroupMap).length > 0 && typeof window.saveTickets === 'function') {
        window.saveTickets(ticketsList);
      }
    }
  }

  const modalApproveDecision = document.getElementById('modalApproveDecision');
  if (modalApproveDecision) modalApproveDecision.classList.remove('open');

  const chkDontShowApprove = document.getElementById('chkDontShowApproveConfirm');
  if (chkDontShowApprove && chkDontShowApprove.checked) {
    try { sessionStorage.setItem('kujang_skip_confirm_approve', 'true'); } catch (e) { }
  }

  const modalTicketDetail = document.getElementById('modalTicketDetail');
  if (modalTicketDetail) modalTicketDetail.classList.remove('open');

  if (typeof window.showToast === 'function') {
    window.showToast(`Tiket #${ticketId} berhasil disetujui oleh ${approverName}! QR Code otomatis terbit untuk karyawan.`, 'success');
  }

  // Immediately update counts and all views
  updateApproverMetrics();
  renderApproverDashboard();
  renderApproverView();
  if (typeof window.renderKaryawanView === 'function') window.renderKaryawanView();
  if (typeof window.updateKaryawanMetrics === 'function') window.updateKaryawanMetrics();
  if (typeof window.renderSecurityView === 'function') window.renderSecurityView();
  if (typeof window.updateSecurityMetrics === 'function') window.updateSecurityMetrics();

  advanceDetailModalAfterDecision();
}

function advanceDetailModalAfterDecision() {
  const origin = window._detailDecisionOrigin;
  window._detailDecisionOrigin = null;
  if (!origin) return;

  const remainingIds = Array.isArray(window.currentDetailTicketIds) ? window.currentDetailTicketIds : [];
  if (remainingIds.length === 0) return;

  const origIdx = Array.isArray(origin.ids) ? origin.ids.indexOf(origin.ticketId) : -1;
  let nextId = null;
  if (origIdx !== -1) {
    for (let i = origIdx + 1; i < origin.ids.length; i++) {
      if (remainingIds.includes(origin.ids[i])) {
        nextId = origin.ids[i];
        break;
      }
    }
  }
  if (!nextId) {
    nextId = remainingIds[0];
  }
  if (nextId && typeof window.openTicketDetail === 'function') {
    window.openTicketDetail(nextId, 'info');
  }
}

function confirmRejectDecision() {
  if (window._isSubmittingRejectDecision) return;

  const rejectReasonInput = document.getElementById('rejectReasonInput');
  const reason = (rejectReasonInput && rejectReasonInput.value.trim()) || '';

  if (!reason || reason.length < 5) {
    if (typeof window.showToast === 'function') {
      window.showToast('Alasan penolakan wajib diisi (minimal 5 karakter)!', 'danger');
    }
    return;
  }

  const ticketsList = window.ticketsList || [];
  const ticketId = window.currentDecisionTicketId;
  const ticket = ticketsList.find(t => t.id === ticketId);
  if (!ticket) return;
  if (!['Menunggu Persetujuan', 'Menunggu Otorisasi Darurat'].includes(ticket.status)) {
    if (typeof window.showToast === 'function') {
      window.showToast(`Tiket berstatus "${ticket.status}" tidak dapat ditolak.`, 'warning');
    }
    return;
  }
  if (!isTicketAssignedToCurrentApprover(ticket)) {
    if (typeof window.showToast === 'function') {
      window.showToast('Wewenang ditolak: Anda bukan atasan yang ditugaskan untuk menolak izin ini.', 'danger');
    }
    return;
  }

  window._isSubmittingRejectDecision = true;
  try {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const nowFormatted = `${now.getDate()} ${['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'][now.getMonth()]} ${now.getFullYear()}, ${pad(now.getHours())}:${pad(now.getMinutes())} WIB`;

  const approverActor = getCurrentApproverActor();
  const approverName = approverActor.name;
  const approverTitle = approverActor.title || approverActor.role || 'Atasan Peninjau';

  ticket.status = 'Ditolak';
  ticket.emergencyLocked = true;
  ticket.qrLocked = true;
  ticket.rejectionReason = reason;
  ticket.rejectReason = reason;
  ticket.approverNote = `Ditolak: ${reason}`;
  ticket.rejectedAt = nowFormatted;
  if (!ticket.timeline) ticket.timeline = [];
  ticket.timeline.push({
    event: 'Ditolak Atasan',
    time: nowFormatted,
    by: `${approverName} (${approverTitle})`,
    desc: `Alasan penolakan: "${reason}"`
  });

  window.saveTickets(ticketsList);

  if (window.SyncEngine && typeof window.SyncEngine.callUpdateTicket === 'function') {
    window.SyncEngine.callUpdateTicket({
      ticketId: ticket.id,
      action: 'reject',
      rejectionReason: reason,
      approverName: approverName
    });
  }

  if (typeof window.createNotification === 'function') {
    window.createNotification({
      recipientRole: 'karyawan',
      recipientNip: ticket.applicantNip || 'PK-2024-8841',
      recipientName: ticket.applicantName || 'Budi Pratama, S.T.',
      actorSource: 'approver',
      type: 'ditolak',
      title: 'Pengajuan Ditolak',
      message: `Pengajuan izin Anda (#${ticket.id}) ditolak oleh ${approverName}. Alasan: "${reason}".`,
      ticketId: ticket.id,
      priority: 'normal',
      eventId: `rejected_${ticket.id}`
    });
  }

  const modalRejectDecision = document.getElementById('modalRejectDecision');
  if (modalRejectDecision) modalRejectDecision.classList.remove('open');

  const modalTicketDetail = document.getElementById('modalTicketDetail');
  if (modalTicketDetail) modalTicketDetail.classList.remove('open');

  if (typeof window.showToast === 'function') {
    window.showToast(`Tiket #${ticketId} telah ditolak. Alasan tersimpan di riwayat pemohon.`, 'danger');
  }

  // Immediately update counts and all views
  updateApproverMetrics();
  renderApproverDashboard();
  renderApproverView();
  if (typeof window.renderKaryawanView === 'function') window.renderKaryawanView();
  if (typeof window.updateKaryawanMetrics === 'function') window.updateKaryawanMetrics();
  if (typeof window.renderSecurityView === 'function') window.renderSecurityView();
  if (typeof window.updateSecurityMetrics === 'function') window.updateSecurityMetrics();
  } finally {
    window._isSubmittingRejectDecision = false;
  }

  advanceDetailModalAfterDecision();
}

function quickApproveTicket(ticketId) {
  window.currentDecisionTicketId = ticketId;
  confirmApproveDecision();
}

window.confirmApproveDecision = confirmApproveDecision;
window.confirmRejectDecision = confirmRejectDecision;
window.quickApproveTicket = quickApproveTicket;

function initApproverDecisionListeners() {
  const modalApproveDecision = document.getElementById('modalApproveDecision');
  const btnCloseApproveModal = document.getElementById('btnCloseApproveModal');
  const btnCancelApproveModal = document.getElementById('btnCancelApproveModal');
  const btnConfirmApprove = document.getElementById('btnConfirmApprove');

  const modalRejectDecision = document.getElementById('modalRejectDecision');
  const btnCloseRejectModal = document.getElementById('btnCloseRejectModal');
  const btnCancelRejectModal = document.getElementById('btnCancelRejectModal');
  const btnConfirmReject = document.getElementById('btnConfirmReject');

  const isBound = (el) => el && (el.getAttribute ? el.getAttribute('data-bound') : (el.dataset ? el.dataset.bound : el._bound));
  const setBound = (el) => {
    if (!el) return;
    if (el.setAttribute) el.setAttribute('data-bound', 'true');
    if (el.dataset) el.dataset.bound = 'true';
    el._bound = true;
  };

  if (btnCloseApproveModal && !isBound(btnCloseApproveModal)) {
    setBound(btnCloseApproveModal);
    btnCloseApproveModal.addEventListener('click', () => modalApproveDecision && modalApproveDecision.classList.remove('open'));
  }
  if (btnCancelApproveModal && !isBound(btnCancelApproveModal)) {
    setBound(btnCancelApproveModal);
    btnCancelApproveModal.addEventListener('click', () => modalApproveDecision && modalApproveDecision.classList.remove('open'));
  }
  if (btnConfirmApprove && !isBound(btnConfirmApprove)) {
    setBound(btnConfirmApprove);
    btnConfirmApprove.addEventListener('click', confirmApproveDecision);
  }

  if (btnCloseRejectModal && !isBound(btnCloseRejectModal)) {
    setBound(btnCloseRejectModal);
    btnCloseRejectModal.addEventListener('click', () => modalRejectDecision && modalRejectDecision.classList.remove('open'));
  }
  if (btnCancelRejectModal && !isBound(btnCancelRejectModal)) {
    setBound(btnCancelRejectModal);
    btnCancelRejectModal.addEventListener('click', () => modalRejectDecision && modalRejectDecision.classList.remove('open'));
  }
  if (btnConfirmReject && !isBound(btnConfirmReject)) {
    setBound(btnConfirmReject);
    btnConfirmReject.addEventListener('click', confirmRejectDecision);
  }

  // Reject Extension Modal Elements & Listeners
  const modalRejectExtension = document.getElementById('modalRejectExtension');
  const btnCloseRejectExtModal = document.getElementById('btnCloseRejectExtModal');
  const btnCancelRejectExtModal = document.getElementById('btnCancelRejectExtModal');
  const btnConfirmRejectExt = document.getElementById('btnConfirmRejectExt');
  const rejectExtReasonInput = document.getElementById('rejectExtReasonInput');

  if (btnCloseRejectExtModal && !isBound(btnCloseRejectExtModal)) {
    setBound(btnCloseRejectExtModal);
    btnCloseRejectExtModal.addEventListener('click', () => modalRejectExtension && modalRejectExtension.classList.remove('open'));
  }
  if (btnCancelRejectExtModal && !isBound(btnCancelRejectExtModal)) {
    setBound(btnCancelRejectExtModal);
    btnCancelRejectExtModal.addEventListener('click', () => modalRejectExtension && modalRejectExtension.classList.remove('open'));
  }

  if (btnConfirmRejectExt && !isBound(btnConfirmRejectExt)) {
    setBound(btnConfirmRejectExt);
    btnConfirmRejectExt.addEventListener('click', () => {
      const reason = rejectExtReasonInput ? rejectExtReasonInput.value.trim() : '';
      if (!reason) {
        if (typeof window.showToast === 'function') window.showToast('Alasan penolakan perpanjangan waktu wajib diisi!', 'danger');
        return;
      }
      rejectExtensionRequest(window.currentRejectExtTicketId, reason);
      if (modalRejectExtension) modalRejectExtension.classList.remove('open');
    });
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApproverDecisionListeners);
} else {
  initApproverDecisionListeners();
}

// DECISION FUNCTIONS FOR EXTENSION REQUESTS
function approveExtensionRequest(ticketId) {
  const ticketsList = window.ticketsList || [];
  const ticket = ticketsList.find(t => t.id === ticketId);
  if (!ticket || !ticket.pendingExtension) {
    if (typeof window.closeAllModals === 'function') window.closeAllModals();
    if (typeof window.showToast === 'function') {
      window.showToast('Permohonan perpanjangan sudah tidak aktif atau karyawan telah kembali ke area pabrik.', 'warning');
    }
    renderApproverView();
    return;
  }

  if (!isTicketAssignedToCurrentApprover(ticket)) {
    if (typeof window.showToast === 'function') {
      window.showToast('Wewenang ditolak: Anda bukan atasan yang ditugaskan untuk menyetujui perpanjangan waktu ini.', 'danger');
    }
    return;
  }

  const currentActor = getCurrentApproverActor();
  const approverName = currentActor ? currentActor.name : 'Ir. Hendra Gunawan, M.T.';

  let newReturn = ticket.pendingExtension.newEstimatedReturn;
  if (typeof window.normalizeReturnDateTime === 'function') {
    newReturn = window.normalizeReturnDateTime(newReturn);
  } else if (newReturn && (newReturn.match(/\d{4}-\d{2}-\d{2}/g) || []).length > 1) {
    const lastIdx = newReturn.lastIndexOf('20');
    if (lastIdx > 0) newReturn = newReturn.slice(lastIdx);
  }
  // approverName resolved from currentActor above
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const nowFormatted = `${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}, ${pad(now.getHours())}:${pad(now.getMinutes())} WIB`;

  ticket.estimatedReturn = newReturn;
  ticket.plannedReturn = newReturn;
  ticket.hasExtensionPending = false;
  if (ticket.status === 'Terlambat') {
    ticket.status = 'Sedang di Luar';
  }

  if (!ticket.timeline) ticket.timeline = [];
  if (typeof window.createNotification === 'function') {
    window.createNotification({
      recipientRole: 'karyawan',
      recipientNip: ticket.applicantNip || 'PK-2024-8841',
      recipientName: ticket.applicantName || 'Budi Pratama, S.T.',
      actorSource: 'approver',
      type: 'perpanjangan_disetujui',
      title: 'Perpanjangan Waktu Disetujui',
      message: `Permohonan perpanjangan waktu untuk tiket #${ticket.id} telah disetujui.`,
      ticketId: ticket.id,
      priority: 'normal',
      eventId: `ext_appr_${ticket.id}_${ticket.pendingExtension ? ticket.pendingExtension.newEstimatedReturn : ''}`
    });
  }

  ticket.timeline.push({
    event: 'Perpanjangan Waktu Disetujui',
    time: nowFormatted,
    by: `${approverName} (Manager)`,
    desc: `Perpanjangan waktu hingga ${window.formatDisplayDate ? window.formatDisplayDate(newReturn) : newReturn} telah disetujui. Estimasi jam kembali resmi diperbarui.`
  });

  ticket.pendingExtension = null;
  ticket.extensionApproved = true;

  const modalTicketDetail = document.getElementById('modalTicketDetail');
  if (modalTicketDetail && modalTicketDetail.classList.contains('open')) {
    const navIds = typeof window.getTicketDetailNavigationIds === 'function'
      ? window.getTicketDetailNavigationIds(ticket.id)
      : (Array.isArray(window.currentDetailTicketIds) ? [...window.currentDetailTicketIds] : [ticket.id]);
    window._detailDecisionOrigin = { ticketId: ticket.id, ids: navIds };
    modalTicketDetail.classList.remove('open');
  } else {
    window._detailDecisionOrigin = null;
  }

  window.saveTickets(ticketsList);

  if (window.SyncEngine && typeof window.SyncEngine.callUpdateTicket === 'function') {
    window.SyncEngine.callUpdateTicket({
      ticketId: ticket.id,
      action: 'approve_extension',
      approverNip: currentActor ? currentActor.nip : null,
      approverName: approverName,
      note: `Disetujui hingga ${newReturn}`
    });
  }
  if (typeof window.showToast === 'function') {
    window.showToast(`Perpanjangan waktu tiket #${ticket.id} berhasil disetujui!`, 'success');
  }
  renderApproverView();
  if (typeof window.renderKaryawanView === 'function') window.renderKaryawanView();
  advanceDetailModalAfterDecision();
}

function openRejectExtensionModal(ticketId) {
  const ticketsList = window.ticketsList || [];
  const ticket = ticketsList.find(t => t.id === ticketId);
  if (!ticket || !ticket.pendingExtension) return;

  const modalTicketDetail = document.getElementById('modalTicketDetail');
  if (modalTicketDetail && modalTicketDetail.classList.contains('open')) {
    const navIds = typeof window.getTicketDetailNavigationIds === 'function'
      ? window.getTicketDetailNavigationIds(ticketId)
      : (Array.isArray(window.currentDetailTicketIds) ? [...window.currentDetailTicketIds] : [ticketId]);
    window._detailDecisionOrigin = { ticketId, ids: navIds };
    modalTicketDetail.classList.remove('open');
  } else {
    window._detailDecisionOrigin = null;
  }

  window.currentRejectExtTicketId = ticketId;
  const rejectExtEmployeeName = document.getElementById('rejectExtEmployeeName');
  const rejectExtTicketId = document.getElementById('rejectExtTicketId');
  const rejectExtReasonInput = document.getElementById('rejectExtReasonInput');
  const modalRejectExtension = document.getElementById('modalRejectExtension');

  if (rejectExtEmployeeName) rejectExtEmployeeName.textContent = ticket.applicantName || 'Budi Pratama';
  if (rejectExtTicketId) rejectExtTicketId.textContent = ticket.id;
  if (rejectExtReasonInput) rejectExtReasonInput.value = '';
  if (modalRejectExtension) modalRejectExtension.classList.add('open');
}

function rejectExtensionRequest(ticketId, reason) {
  const ticketsList = window.ticketsList || [];
  const ticket = ticketsList.find(t => t.id === ticketId);
  if (!ticket || !ticket.pendingExtension) {
    if (typeof window.closeAllModals === 'function') window.closeAllModals();
    if (typeof window.showToast === 'function') {
      window.showToast('Permohonan perpanjangan sudah tidak aktif atau karyawan telah kembali ke area pabrik.', 'warning');
    }
    renderApproverView();
    return;
  }
  if (!isTicketAssignedToCurrentApprover(ticket)) {
    if (typeof window.showToast === 'function') {
      window.showToast('Wewenang ditolak: Anda bukan atasan yang ditugaskan untuk tiket ini.', 'danger');
    }
    return;
  }

  const rejectReason = reason || 'Karyawan diminta segera kembali sesuai jadwal semula.';
  const approverActor = getCurrentApproverActor();
  const approverName = approverActor ? approverActor.name : 'Atasan Peninjau';
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const nowFormatted = `${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}, ${pad(now.getHours())}:${pad(now.getMinutes())} WIB`;

  if (!ticket.timeline) ticket.timeline = [];
  if (typeof window.createNotification === 'function') {
    window.createNotification({
      recipientRole: 'karyawan',
      recipientNip: ticket.applicantNip || 'PK-2024-8841',
      recipientName: ticket.applicantName || 'Budi Pratama, S.T.',
      actorSource: 'approver',
      type: 'perpanjangan_ditolak',
      title: 'Perpanjangan Waktu Ditolak',
      message: `Permohonan perpanjangan waktu untuk tiket #${ticket.id} ditolak. Alasan: "${rejectReason}".`,
      ticketId: ticket.id,
      priority: 'normal',
      eventId: `ext_rej_${ticket.id}`
    });
  }

  ticket.timeline.push({
    event: 'Perpanjangan Waktu Ditolak',
    time: nowFormatted,
    by: `${approverName} (Manager)`,
    desc: `Permohonan perpanjangan ditolak: "${rejectReason}". Estimasi kembali tetap mengacu pada jadwal semula.`
  });

  ticket.pendingExtension = null;
  ticket.extensionRejected = true;

  window.saveTickets(ticketsList);

  if (window.SyncEngine && typeof window.SyncEngine.callUpdateTicket === 'function') {
    window.SyncEngine.callUpdateTicket({
      ticketId: ticket.id,
      action: 'reject_extension',
      approverNip: (typeof approverActor !== 'undefined' && approverActor) ? approverActor.nip : null,
      approverName: approverName,
      note: rejectReason
    });
  }
  if (typeof window.showToast === 'function') {
    window.showToast(`Permohonan perpanjangan tiket #${ticket.id} ditolak.`, 'info');
  }
  renderApproverView();
  if (typeof window.renderKaryawanView === 'function') window.renderKaryawanView();
  const modalTicketDetail = document.getElementById('modalTicketDetail');
  if (modalTicketDetail) modalTicketDetail.classList.remove('open');
  advanceDetailModalAfterDecision();
}

// FITUR HAPUS DI PELACAKAN KARYAWAN (HAK AKSES ATASAN - TERPISAH ATASAN 1 & ATASAN 2)
function deleteApproverTicket(ticketId) {
  let tickets = window.ticketsList || [];
  const target = tickets.find(t => t.id === ticketId);
  if (!target) return;

  const finalApproverStatuses = ['Selesai', 'Selesai (Terlambat)', 'Dibatalkan', 'Ditolak', 'Kedaluwarsa', 'Kadaluwarsa'];
  if (!finalApproverStatuses.includes(target.status) && !(typeof target.status === 'string' && target.status.startsWith('Selesai'))) {
    if (typeof window.showToast === 'function') {
      window.showToast('Tiket yang masih aktif tidak dapat dihapus dari pelacakan.', 'warning');
    }
    return;
  }

  if (typeof isTicketUnderMySupervision === 'function' && !isTicketUnderMySupervision(target)) {
    if (typeof window.showToast === 'function') {
      window.showToast('Anda tidak memiliki wewenang atas tiket ini.', 'error');
    }
    return;
  }

  const savedScrollY = window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0;

  const handler = () => {
    let tickets = window.ticketsList || [];
    const target = tickets.find(t => t.id === ticketId);
    if (target) {
      const currentApprover = (typeof getCurrentApproverActor === 'function') ? getCurrentApproverActor() : null;
      const nip = currentApprover ? currentApprover.nip : null;
      if (!Array.isArray(target.deletedByApproverNips)) {
        target.deletedByApproverNips = [];
      }
      if (nip && !target.deletedByApproverNips.includes(nip)) {
        target.deletedByApproverNips.push(nip);
      }
      const isApprover2 = (window.currentActor === 'approver2');
      if (isApprover2 && nip === 'PK-2012-0845') {
        target.deletedByApprover2 = true;
      } else if (nip === 'PK-2015-1002') {
        target.deletedByApprover1 = true;
      }
      if (typeof window.saveTickets === 'function') {
        window.saveTickets(tickets);
      }
      if (window.SyncEngine && typeof window.SyncEngine.softDeleteTickets === 'function') {
        window.SyncEngine.softDeleteTickets([ticketId], isApprover2 ? 'approver2' : 'approver', nip || '');
      }
      if (typeof window.showToast === 'function') {
        const who = currentApprover ? currentApprover.name : (isApprover2 ? 'Atasan 2' : 'Atasan 1');
        window.showToast(`Catatan izin #${ticketId} berhasil dihapus dari riwayat ${who}.`, 'info');
      }
      renderApproverView();
      window.scrollTo({ top: savedScrollY, behavior: 'instant' });
      requestAnimationFrame(() => {
        window.scrollTo({ top: savedScrollY, behavior: 'instant' });
      });
    }
  };

  if (typeof window.openDeleteConfirmModal === 'function') {
    window.openDeleteConfirmModal({
      title: 'Hapus dari Pelacakan',
      message: 'Apakah Anda yakin ingin menghapus pengajuan ini dari riwayat? Tindakan ini tidak dapat dibatalkan.',
      onConfirm: handler
    });
  } else if (confirm('Apakah Anda yakin ingin menghapus pengajuan ini dari riwayat? Tindakan ini tidak dapat dibatalkan.')) {
    handler();
  }
}

function clearApproverTrackingHistory() {
  let tickets = window.ticketsList || [];
  const isApprover2 = (window.currentActor === 'approver2');
  const finishedTickets = tickets.filter(t => !isDeletedByCurrentApprover(t) && isTicketUnderMySupervision(t) && (t.status === 'Selesai' || t.status === 'Ditolak' || t.status === 'Kedaluwarsa'));
  if (finishedTickets.length === 0) {
    if (typeof window.showToast === 'function') {
      window.showToast('Tidak ada riwayat permohonan selesai atau ditolak untuk dibersihkan.', 'warning');
    } else {
      alert('Tidak ada riwayat permohonan selesai atau ditolak untuk dibersihkan.');
    }
    return;
  }

  const handler = () => {
    const currentApprover = (typeof getCurrentApproverActor === 'function') ? getCurrentApproverActor() : null;
    const nip = currentApprover ? currentApprover.nip : null;
    finishedTickets.forEach(t => {
      if (!Array.isArray(t.deletedByApproverNips)) {
        t.deletedByApproverNips = [];
      }
      if (nip && !t.deletedByApproverNips.includes(nip)) {
        t.deletedByApproverNips.push(nip);
      }
      if (isApprover2 && nip === 'PK-2012-0845') {
        t.deletedByApprover2 = true;
      } else if (nip === 'PK-2015-1002') {
        t.deletedByApprover1 = true;
      }
    });
    if (typeof window.saveTickets === 'function') {
      window.saveTickets(tickets);
    }
    if (window.SyncEngine && typeof window.SyncEngine.softDeleteTickets === 'function') {
      window.SyncEngine.softDeleteTickets(finishedTickets.map(t => t.id), isApprover2 ? 'approver2' : 'approver', nip || '');
    }
    if (typeof window.showToast === 'function') {
      const who = currentApprover ? currentApprover.name : (isApprover2 ? 'Atasan 2' : 'Atasan 1');
      window.showToast(`${finishedTickets.length} riwayat permohonan selesai telah dibersihkan dari riwayat ${who}.`, 'info');
    }
    renderApproverView();
  };

  if (typeof window.openDeleteConfirmModal === 'function') {
    window.openDeleteConfirmModal({
      title: 'Hapus Riwayat Selesai',
      message: `Hapus <strong>${finishedTickets.length}</strong> riwayat izin yang sudah selesai/diputuskan dari riwayat Atasan? Permohonan yang sedang aktif/berjalan tidak akan dihapus.`,
      onConfirm: handler
    });
  } else if (confirm(`Hapus ${finishedTickets.length} riwayat izin yang sudah selesai/diputuskan dari riwayat? Permohonan yang sedang aktif/berjalan tidak akan dihapus.`)) {
    handler();
  }
}

// Global View Switcher handlers for Approver
function setApproverViewMode(mode) {
  window.currentApproverViewMode = mode;
  const btnApproverViewCard = document.getElementById('btnApproverViewCard');
  const btnApproverViewTable = document.getElementById('btnApproverViewTable');
  if (btnApproverViewCard) btnApproverViewCard.classList.toggle('active', mode !== 'table');
  if (btnApproverViewTable) btnApproverViewTable.classList.toggle('active', mode === 'table');
  renderApproverView();
}

function setApproverRiwayatViewMode(mode) {
  window.currentApproverRiwayatViewMode = mode;
  const btnApproverRiwayatViewCard = document.getElementById('btnApproverRiwayatViewCard');
  const btnApproverRiwayatViewTable = document.getElementById('btnApproverRiwayatViewTable');
  if (btnApproverRiwayatViewCard) btnApproverRiwayatViewCard.classList.toggle('active', mode !== 'table');
  if (btnApproverRiwayatViewTable) btnApproverRiwayatViewTable.classList.toggle('active', mode === 'table');
  renderApproverView();
}

function setApproverAntrianViewMode(mode) {
  window.currentApproverAntrianViewMode = mode;
  const btnCard = document.getElementById('btnApproverAntrianViewCard');
  const btnTable = document.getElementById('btnApproverAntrianViewTable');
  if (btnCard) btnCard.classList.toggle('active', mode !== 'table');
  if (btnTable) btnTable.classList.toggle('active', mode === 'table');
  renderApproverView();
}

// Expose globally
window.updateApproverMetrics = updateApproverMetrics;
window.renderApproverDashboard = renderApproverDashboard;
window.renderApproverCards = renderApproverCards;
window.renderApproverTable = renderApproverTable;
window.renderApproverView = renderApproverView;
window.openApproveModal = openApproveModal;
window.openRejectModal = openRejectModal;
window.approveExtensionRequest = approveExtensionRequest;
window.openRejectExtensionModal = openRejectExtensionModal;
window.rejectExtensionRequest = rejectExtensionRequest;
window.deleteApproverTicket = deleteApproverTicket;
window.clearApproverTrackingHistory = clearApproverTrackingHistory;
window.clearApproverRiwayatHistory = clearApproverTrackingHistory;
window.setApproverViewMode = setApproverViewMode;
window.setApproverRiwayatViewMode = setApproverRiwayatViewMode;
window.setApproverAntrianViewMode = setApproverAntrianViewMode;
window.setApproverAntrianFilter = function (filterGroup) {
  window.currentApproverAntrianFilter = filterGroup || 'direct';
  if (typeof window.renderApproverView === 'function') {
    window.renderApproverView();
  }
};
window.setApproverPelacakanFilter = function (filterGroup) {
  window.currentApproverPelacakanFilter = filterGroup || 'direct';
  if (typeof window.renderApproverView === 'function') {
    window.renderApproverView();
  }
};

// Wire Filter and View Switcher listeners for Approver Pelacakan & Riwayat
document.addEventListener('DOMContentLoaded', () => {
  // 1. Pelacakan View Mode Switcher
  const btnApproverViewCard = document.getElementById('btnApproverViewCard');
  const btnApproverViewTable = document.getElementById('btnApproverViewTable');

  if (btnApproverViewCard) {
    btnApproverViewCard.addEventListener('click', () => {
      setApproverViewMode('card');
    });
  }

  if (btnApproverViewTable) {
    btnApproverViewTable.addEventListener('click', () => {
      setApproverViewMode('table');
    });
  }

  // 2. Riwayat View Mode Switcher
  const btnApproverRiwayatViewCard = document.getElementById('btnApproverRiwayatViewCard');
  const btnApproverRiwayatViewTable = document.getElementById('btnApproverRiwayatViewTable');

  if (btnApproverRiwayatViewCard) {
    btnApproverRiwayatViewCard.addEventListener('click', () => {
      setApproverRiwayatViewMode('card');
    });
  }

  if (btnApproverRiwayatViewTable) {
    btnApproverRiwayatViewTable.addEventListener('click', () => {
      setApproverRiwayatViewMode('table');
    });
  }

  // 2B. Antrian Persetujuan Search Listener
  const searchApproverAntrianInput = document.getElementById('searchApproverAntrianInput');
  if (searchApproverAntrianInput) {
    searchApproverAntrianInput.addEventListener('input', () => {
      renderApproverView();
    });
    searchApproverAntrianInput.addEventListener('change', () => {
      renderApproverView();
    });
  }

  // 3. Pelacakan Filter Listeners
  const searchApproverInput = document.getElementById('searchApproverInput');
  const filterApproverPeriod = document.getElementById('filterApproverPeriod');
  const sortApproverTracking = document.getElementById('sortApproverTracking');
  const filterApproverCategory = document.getElementById('filterApproverCategory');
  const filterApproverType = document.getElementById('filterApproverType');
  const filterApproverStatus = document.getElementById('filterApproverStatus');

  [searchApproverInput, filterApproverPeriod, sortApproverTracking, filterApproverCategory, filterApproverType, filterApproverStatus].forEach(el => {
    if (el) {
      el.addEventListener('input', () => {
        window.appPelacakanCurrentPage = 1;
        renderApproverView();
      });
      el.addEventListener('change', () => {
        window.appPelacakanCurrentPage = 1;
        renderApproverView();
      });
    }
  });

  // 4. Riwayat Filter Listeners
  const searchApproverRiwayatInput = document.getElementById('searchApproverRiwayatInput');
  const filterApproverRiwayatPeriod = document.getElementById('filterApproverRiwayatPeriod');
  const sortApproverRiwayat = document.getElementById('sortApproverRiwayat');
  const filterApproverRiwayatCategory = document.getElementById('filterApproverRiwayatCategory');
  const filterApproverRiwayatType = document.getElementById('filterApproverRiwayatType');
  const filterApproverRiwayatStatus = document.getElementById('filterApproverRiwayatStatus');

  [searchApproverRiwayatInput, filterApproverRiwayatPeriod, sortApproverRiwayat, filterApproverRiwayatCategory, filterApproverRiwayatType, filterApproverRiwayatStatus].forEach(el => {
    if (el) {
      el.addEventListener('input', () => {
        window.appRiwayatCurrentPage = 1;
        renderApproverView();
      });
      el.addEventListener('change', () => {
        window.appRiwayatCurrentPage = 1;
        renderApproverView();
      });
    }
  });
});

// ==========================================
// ATASAN RETURN / ARRIVAL VERIFICATION
// ==========================================
window.confirmArrivalByApprover = function (ticketId) {
  const ticketsList = window.ticketsList || [];
  const t = ticketsList.find(x => x.id === ticketId);
  if (!t) return;
  if (t.status !== 'Menunggu Verifikasi Atasan') {
    if (typeof window.showToast === 'function') {
      window.showToast(`Tiket berstatus "${t.status}" tidak berada pada tahap verifikasi kedatangan.`, 'warning');
    }
    return;
  }
  if (!isTicketAssignedToCurrentApprover(t)) {
    if (typeof window.showToast === 'function') {
      window.showToast('Wewenang ditolak: Anda bukan atasan yang ditugaskan untuk tiket ini.', 'danger');
    }
    return;
  }

  const currentApprover = (typeof getCurrentApproverActor === 'function' ? getCurrentApproverActor() : null) || { name: t.approverName || 'Atasan Peninjau' };
  const now = new Date();
  const pad = n => String(n).padStart(2, '0');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const nowFormatted = `${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}, ${pad(now.getHours())}.${pad(now.getMinutes())} WIB`;

  const arrivalTime = t.tapInTime || t.arrivalReportedTime || t.arrivalReportedAt || t.reportedReturnTime || nowFormatted;

  let wasOverdue = false;
  let computedLateMinutes = Number(t.lateMinutes || 0);
  if (t.estimatedReturn && t.type !== 'Pulang Mendahului' && t.type !== 'Tidak Kembali (Pulang)') {
    try {
      const estD = (typeof window.parseTicketDateTime === 'function') ? window.parseTicketDateTime(t.estimatedReturn) : new Date(t.estimatedReturn);
      const tapInRaw = t.tapInTime || t.arrivalReportedTime || t.arrivalReportedAt || t.reportedReturnTime;
      const tapInD = (tapInRaw && typeof window.parseTicketDateTime === 'function') ? window.parseTicketDateTime(tapInRaw) : null;
      if (tapInD && estD && !isNaN(tapInD.getTime()) && !isNaN(estD.getTime())) {
        if (tapInD.getTime() > estD.getTime()) {
          wasOverdue = true;
          computedLateMinutes = Math.max(1, Math.round((tapInD.getTime() - estD.getTime()) / 60000));
        }
      }
    } catch (e) { }
  }

  t.status = 'Selesai';
  t.scanInTime = `${arrivalTime} (Dikonfirmasi Atasan: ${currentApprover.name})${wasOverdue ? ' [Terlambat]' : ''}`;
  if (wasOverdue) {
    t.isLate = true;
    t.lateMinutes = computedLateMinutes;
  }
  t.arrivalConfirmNote = `Kehadiran fisik karyawan di area kerja telah diverifikasi langsung oleh Atasan (${currentApprover.name}). Izin resmi selesai.`;

  if (!t.timeline) t.timeline = [];
  t.timeline.push({
    event: 'Kedatangan Dikonfirmasi Atasan (Selesai)',
    time: nowFormatted,
    by: `${currentApprover.name} (Atasan)`,
    desc: `Kehadiran fisik karyawan di area kerja telah diverifikasi langsung oleh Atasan (${currentApprover.name}) dengan waktu Tap In gerbang terkunci (${arrivalTime}). Izin resmi selesai.`
  });

  if (typeof window.saveTickets === 'function') window.saveTickets(ticketsList);

  if (typeof window.createNotification === 'function') {
    if (!t.initiatorCancelled && t.applicantNip) {
      window.createNotification({
        recipientRole: 'karyawan',
        recipientNip: t.applicantNip,
        recipientName: t.applicantName || 'Pemohon',
        actorSource: 'approver',
        type: 'selesai',
        title: 'Izin Resmi Selesai',
        message: `Atasan (${currentApprover.name}) telah memverifikasi kehadiran Anda di ruangan. Tiket #${t.id} resmi selesai.`,
        ticketId: t.id,
        priority: 'normal',
        eventId: `arr_conf_${t.id}_${Date.now()}`
      });
    }

    if (t.isGroupDinas && Array.isArray(t.members)) {
      t.members.filter(m => m.status !== 'batal' && m.status !== 'cancelled' && m.nip).forEach(m => {
        window.createNotification({
          recipientRole: 'karyawan',
          recipientNip: m.nip,
          recipientName: m.name,
          actorSource: 'approver',
          type: 'selesai',
          title: 'Izin Dinas Selesai',
          message: `Atasan (${currentApprover.name}) telah memverifikasi kepulangan tim dinas Anda. Tiket #${t.id} resmi selesai.`,
          ticketId: t.id,
          priority: 'normal',
          eventId: `arr_conf_${t.id}_${m.nip}_${Date.now()}`
        });
      });
    }
  }

  if (typeof window.showToast === 'function') {
    window.showToast(`Kehadiran ${t.applicantName || 'karyawan'} berhasil diverifikasi! Tiket #${t.id} resmi Selesai.`, 'success');
  }

  try { if (typeof window.renderApproverView === 'function') window.renderApproverView(); } catch (e) {}
  try { if (typeof window.updateApproverMetrics === 'function') window.updateApproverMetrics(); } catch (e) {}
  try { if (typeof window.renderMobileApprover === 'function') window.renderMobileApprover(); } catch (e) {}
  try { if (typeof window.renderMobileAtasan === 'function') window.renderMobileAtasan(); } catch (e) {}
  try { if (typeof window.renderKaryawanView === 'function') window.renderKaryawanView(); } catch (e) {}
  try { if (typeof window.renderMobileKaryawan === 'function') window.renderMobileKaryawan(); } catch (e) {}
  try { if (typeof window.renderSecurityView === 'function') window.renderSecurityView(); } catch (e) {}
  try { if (typeof window.renderMobileSecurity === 'function') window.renderMobileSecurity(); } catch (e) {}
  try { if (typeof window.renderAdminView === 'function') window.renderAdminView(); } catch (e) {}
  try { if (typeof window.renderMobileActiveView === 'function') window.renderMobileActiveView({ scrollToTop: false }); } catch (e) {}
};

function formatArrivalRealtimeWib(dateObj) {
  const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const pad = n => String(n).padStart(2, '0');
  const d = dateObj || new Date();
  return `${days[d.getDay()]}, ${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}, ${pad(d.getHours())}.${pad(d.getMinutes())}.${pad(d.getSeconds())} WIB`;
}

window.rejectArrivalByApprover = function (ticketId) {
  const ticketsList = window.ticketsList || [];
  const t = ticketsList.find(x => x.id === ticketId);
  if (!t) return;

  window._pendingRejectArrivalTicketId = ticketId;
  const modal = document.getElementById('modalRejectArrivalReason');
  if (!modal) return;

  const tkEl = document.getElementById('rejectArrivalTicketId');
  const nameEl = document.getElementById('rejectArrivalEmployeeName');
  const lockEl = document.getElementById('rejectArrivalLockedTime');
  const inputEl = document.getElementById('rejectArrivalReasonInput');
  const errEl = document.getElementById('rejectArrivalReasonError');

  if (tkEl) tkEl.textContent = `#${t.id}`;
  if (nameEl) nameEl.textContent = t.applicantName || 'Pemohon';
  if (lockEl) lockEl.textContent = t.tapInTime || t.arrivalReportedTime || t.arrivalReportedAt || t.reportedReturnTime || 'Terkunci';
  if (inputEl) inputEl.value = '';
  if (errEl) errEl.style.display = 'none';

  modal.classList.add('open');
  setTimeout(() => { if (inputEl) inputEl.focus(); }, 60);
};

window.closeRejectArrivalReasonModal = function () {
  const modal = document.getElementById('modalRejectArrivalReason');
  if (modal) modal.classList.remove('open');
  window._pendingRejectArrivalTicketId = null;
};

window.submitRejectArrivalReason = function () {
  const ticketId = window._pendingRejectArrivalTicketId;
  if (!ticketId) return;

  const inputEl = document.getElementById('rejectArrivalReasonInput');
  const errEl = document.getElementById('rejectArrivalReasonError');
  const reason = inputEl ? inputEl.value.trim() : '';

  if (!reason) {
    if (errEl) errEl.style.display = 'block';
    if (inputEl) inputEl.focus();
    if (typeof window.showToast === 'function') {
      window.showToast('Alasan wajib diisi sebelum mengirim permintaan bukti foto.', 'warning');
    }
    return;
  }
  if (errEl) errEl.style.display = 'none';

  executeRejectArrivalByApprover(ticketId, reason);
};

window.executeRejectArrivalByApprover = executeRejectArrivalByApprover;
function executeRejectArrivalByApprover(ticketId, reason) {
  const ticketsList = window.ticketsList || [];
  const t = ticketsList.find(x => x.id === ticketId);
  if (!t) return;
  if (t.status !== 'Menunggu Verifikasi Atasan') {
    if (typeof window.showToast === 'function') {
      window.showToast(`Tiket berstatus "${t.status}" tidak berada pada tahap verifikasi kedatangan.`, 'warning');
    }
    return;
  }
  if (!isTicketAssignedToCurrentApprover(t)) {
    if (typeof window.showToast === 'function') {
      window.showToast('Wewenang ditolak: Anda bukan atasan yang ditugaskan untuk tiket ini.', 'danger');
    }
    return;
  }

  const currentApprover = (typeof getCurrentApproverActor === 'function' ? getCurrentApproverActor() : null) || { name: t.approverName || 'Atasan Peninjau' };
  const now = new Date();
  const pad = n => String(n).padStart(2, '0');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const nowFormatted = `${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}, ${pad(now.getHours())}.${pad(now.getMinutes())} WIB`;
  const nowRealtimeFull = formatArrivalRealtimeWib(now);
  const lockedGateTime = t.tapInTime || t.arrivalReportedTime || t.arrivalReportedAt || t.reportedReturnTime || nowFormatted;

  // KUNCI WAKTU & HARI TETAP PERTAHANKAN (Dilarang menghapus t.tapInTime / t.timeFrozen)
  t.timeFrozen = true;
  if (!t.tapInTime && lockedGateTime) t.tapInTime = lockedGateTime;
  t.arrivalRejectionRound = (t.arrivalRejectionRound || 0) + 1;
  t.status = 'Menunggu Bukti Kedatangan';
  t.arrivalRejectReason = reason;
  t.arrivalRejectBy = currentApprover.name;
  t.arrivalRejectAt = nowRealtimeFull;
  t.arrivalProofSubmitted = false;

  if (!Array.isArray(t.arrivalVerificationHistory)) t.arrivalVerificationHistory = [];
  t.arrivalVerificationHistory.push({
    round: t.arrivalRejectionRound,
    type: 'rejected_by_approver',
    by: currentApprover.name,
    reason,
    time: nowRealtimeFull,
    lockedTapInTime: lockedGateTime
  });

  if (!t.timeline) t.timeline = [];
  t.timeline.push({
    event: `Konfirmasi Belum Tiba (Putaran #${t.arrivalRejectionRound})`,
    time: nowFormatted,
    by: `${currentApprover.name} (Atasan)`,
    desc: `Atasan menandai personel belum tiba dengan alasan: "${reason}". Waktu Tap In (${lockedGateTime}) tetap terkunci & sistem meminta karyawan mengunggah foto bukti real-time.`
  });

  if (typeof window.saveTickets === 'function') window.saveTickets(ticketsList);

  if (typeof window.createNotification === 'function') {
    if (!t.initiatorCancelled && t.applicantNip) {
      window.createNotification({
        recipientRole: 'karyawan',
        recipientNip: t.applicantNip,
        recipientName: t.applicantName || 'Pemohon',
        actorSource: 'approver',
        type: 'peringatan',
        title: 'Diminta Upload Foto Bukti Kedatangan',
        message: `${currentApprover.name} menandai belum tiba: "${reason}". Buka Pengajuan Saya & unggah foto bukti real-time untuk mengirim kembali ke Atasan.`,
        ticketId: t.id,
        priority: 'urgent',
        eventId: `arr_req_proof_${t.id}_r${t.arrivalRejectionRound}_${Date.now()}`
      });
    }

    if (t.isGroupDinas && Array.isArray(t.members)) {
      t.members.filter(m => m.status !== 'batal' && m.status !== 'cancelled' && m.nip).forEach(m => {
        window.createNotification({
          recipientRole: 'karyawan',
          recipientNip: m.nip,
          recipientName: m.name,
          actorSource: 'approver',
          type: 'peringatan',
          title: 'Diminta Upload Foto Bukti Kedatangan',
          message: `${currentApprover.name} menandai tim dinas #${t.id} belum tiba: "${reason}". Salah satu personel tim wajib mengunggah foto bukti real-time di Pengajuan Saya.`,
          ticketId: t.id,
          priority: 'urgent',
          eventId: `arr_req_proof_${t.id}_r${t.arrivalRejectionRound}_${m.nip}_${Date.now()}`
        });
      });
    }
  }

  window.closeRejectArrivalReasonModal();
  const detailModal = document.getElementById('modalTicketDetail');
  if (detailModal && detailModal.classList.contains('open')) {
    if (typeof window.openTicketDetail === 'function') window.openTicketDetail(t.id, 'detail');
  }

  if (typeof window.showToast === 'function') {
    window.showToast(`Alasan terkirim! Karyawan diminta mengunggah foto bukti untuk #${t.id}. Waktu Tap In tetap terkunci.`, 'warning');
  }

  if (typeof window.renderApproverView === 'function') window.renderApproverView();
  if (typeof window.updateApproverMetrics === 'function') window.updateApproverMetrics();
  if (typeof window.renderKaryawanView === 'function') window.renderKaryawanView();
  if (typeof window.renderMobileActiveView === 'function') {
    window.renderMobileActiveView();
  } else {
    if (typeof window.renderMobileApprover === 'function') window.renderMobileApprover();
    if (typeof window.renderMobileKaryawan === 'function') window.renderMobileKaryawan();
  }
}

window.closeApproverEmergencyQrModal = function () {
  if (typeof window.stopApproverEmergencyQrScanner === 'function') {
    window.stopApproverEmergencyQrScanner();
  }
  const modal = document.getElementById('modalApproverEmgQr');
  if (modal) modal.classList.remove('open');
};

window.toggleWebApproverEmgQrCamera = function () {
  const btn = document.getElementById('btnStopWebApproverCam');
  const statusText = document.getElementById('approverEmgQrStatusText');
  const isStopped = btn && btn.dataset.stopped === '1';
  if (isStopped) {
    if (btn) {
      btn.dataset.stopped = '0';
      btn.style.background = '#dc2626';
      btn.style.borderColor = '#dc2626';
      btn.textContent = 'Hentikan Kamera';
    }
    if (typeof window.startApproverEmergencyQrScanner === 'function') {
      window.startApproverEmergencyQrScanner('approverEmgQrReader', 'approverEmgQrStatusText', window.currentApproverScanTicketId || null);
    }
  } else {
    if (typeof window.stopApproverEmergencyQrScanner === 'function') {
      window.stopApproverEmergencyQrScanner();
    }
    if (statusText) {
      statusText.style.color = '#94a3b8';
      statusText.textContent = 'Kamera dihentikan. Tekan Aktifkan Kamera untuk memindai ulang.';
    }
    if (btn) {
      btn.dataset.stopped = '1';
      btn.style.background = '#059669';
      btn.style.borderColor = '#059669';
      btn.textContent = 'Aktifkan Kamera';
    }
  }
};

window.openApproverEmergencyQrModal = function (ticketId) {
  const tickets = window.ticketsList || [];
  const ticket = tickets.find(t => t.id === ticketId);
  if (!ticket) return;

  if (!isTicketAssignedToCurrentApprover(ticket)) {
    if (typeof window.showToast === 'function') {
      window.showToast('Wewenang ditolak: Anda bukan atasan yang ditugaskan untuk tiket darurat ini.', 'danger');
    }
    return;
  }

  if (!['Menunggu Persetujuan', 'Menunggu Otorisasi Darurat'].includes(ticket.status)) {
    if (typeof window.showToast === 'function') {
      window.showToast('Tiket ini sudah diproses dan tidak memerlukan pemindaian QR lagi.', 'warning');
    }
    return;
  }

  window.currentApproverScanTicketId = ticket.id;

  let modal = document.getElementById('modalApproverEmgQr');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'modalApproverEmgQr';
    modal.className = 'modal-overlay';
    modal.innerHTML = `
      <div class="modal-card" style="max-width: 440px; width: 92%; padding: 1.5rem; text-align: center;">
        <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 1rem; text-align: left;">
          <div>
            <div style="font-size: 0.7rem; font-weight: 800; color: #dc2626; letter-spacing: 0.5px;">SOP DARURAT • OTORISASI LANGSUNG</div>
            <h3 style="margin: 0.15rem 0 0 0; font-size: 1.15rem; font-weight: 800; color: var(--text-primary);">Scan QR Karyawan</h3>
          </div>
          <button type="button" class="btn-close-modal" onclick="window.closeApproverEmergencyQrModal()" style="background: transparent; border: none; font-size: 1.25rem; cursor: pointer; color: var(--text-secondary);">✕</button>
        </div>
        <div id="approverEmgQrMeta" style="background: var(--bg-subtle, #f8fafc); border: 1px solid var(--border-color); border-radius: 10px; padding: 0.75rem 1rem; text-align: left; font-size: 0.8rem; margin-bottom: 0.9rem;"></div>
        <p style="font-size: 0.78rem; color: var(--text-secondary); line-height: 1.45; margin: 0 0 0.75rem 0;">
          Arahkan kamera ke <strong>QR Permohonan Darurat</strong> di layar HP/Laptop Karyawan untuk langsung menyetujui izin:
        </p>
        <div id="approverEmgQrReader" style="width: 100%; max-width: 300px; min-height: 230px; margin: 0 auto; border-radius: 10px; overflow: hidden; border: 2px dashed #38bdf8; background: #0f172a;"></div>
        <div id="approverEmgQrStatusText" style="font-size: 0.78rem; font-weight: 700; color: var(--text-primary); margin-top: 0.65rem;">
          Mempersiapkan kamera scanner QR...
        </div>
        <div style="margin-top: 0.75rem; display: flex; justify-content: center; gap: 0.5rem; flex-wrap: wrap;">
          <button type="button" class="btn-secondary" style="padding: 0.45rem 0.9rem; border-radius: 8px; cursor: pointer; font-size: 0.78rem; font-weight: 700;" onclick="window.switchApproverEmergencyQrCamera && window.switchApproverEmergencyQrCamera('approverEmgQrReader', 'approverEmgQrStatusText', window.currentApproverScanTicketId)">Putar Kamera</button>
          <button type="button" id="btnStopWebApproverCam" style="padding: 0.45rem 0.9rem; border-radius: 8px; cursor: pointer; font-size: 0.78rem; font-weight: 700; background: #dc2626; color: #ffffff; border: 1.5px solid #dc2626;" onclick="window.toggleWebApproverEmgQrCamera()">Hentikan Kamera</button>
        </div>
      </div>
    `;
    modal.addEventListener('click', (e) => {
      if (e.target === modal) window.closeApproverEmergencyQrModal();
    });
    document.body.appendChild(modal);
  }

  const metaEl = document.getElementById('approverEmgQrMeta');
  if (metaEl) {
    metaEl.innerHTML = `
      <div style="font-weight: 800; color: var(--text-primary); margin-bottom: 2px;">${ticket.applicantName || 'Karyawan'} • <span style="font-family: monospace;">${ticket.id}</span></div>
      <div style="color: var(--text-secondary);">Tujuan: <strong>${ticket.destination || '-'}</strong></div>
    `;
  }

  const stopBtn = document.getElementById('btnStopWebApproverCam');
  if (stopBtn) {
    stopBtn.dataset.stopped = '0';
    stopBtn.style.background = '#dc2626';
    stopBtn.style.borderColor = '#dc2626';
    stopBtn.textContent = 'Hentikan Kamera';
  }

  modal.classList.add('open');

  if (typeof window.startApproverEmergencyQrScanner === 'function') {
    window.startApproverEmergencyQrScanner('approverEmgQrReader', 'approverEmgQrStatusText', ticket.id);
  }
};

// ==========================================
// PENGATURAN PIN OTORISASI DARURAT ATASAN
// ==========================================
let approverHasExistingPin = false;
let approverPinOtpMode = false;
let approverPinOtpVerified = false;
let approverPinResetToken = '';
let approverPinDemoOtp = '';
let approverPinEmail = '';

window.openApproverPinModal = async function () {
  const modal = document.getElementById('modalApproverPinSetting');
  const oldGroup = document.getElementById('groupApproverOldPin');
  const oldInput = document.getElementById('inputApproverOldPin');
  const otpGroup = document.getElementById('groupApproverForgotPinOtp');
  const otpInput = document.getElementById('inputApproverPinOtp');
  const otpPreview = document.getElementById('approverPinEmailPreviewCard');
  const newGroup = document.getElementById('groupApproverNewPin');
  const newLabel = document.getElementById('lblApproverCustomPin');
  const input = document.getElementById('inputApproverCustomPin');
  const statusEl = document.getElementById('approverPinStatusText');
  const eyeIcon = document.getElementById('iconApproverPinEye');
  const oldEyeIcon = document.getElementById('iconApproverOldPinEye');
  if (!modal || !input) return;

  approverHasExistingPin = false;
  approverPinOtpMode = false;
  approverPinOtpVerified = false;
  approverPinResetToken = '';
  approverPinDemoOtp = '';
  if (oldGroup) oldGroup.style.display = 'none';
  if (oldInput) {
    oldInput.type = 'password';
    oldInput.value = '';
  }
  if (otpGroup) otpGroup.style.display = 'none';
  if (otpInput) otpInput.value = '';
  if (otpPreview) otpPreview.style.display = 'none';
  if (newGroup) newGroup.style.display = 'block';
  input.type = 'password';
  input.value = '';
  const closedEyePath = '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle>';
  if (eyeIcon) eyeIcon.innerHTML = closedEyePath;
  if (oldEyeIcon) oldEyeIcon.innerHTML = closedEyePath;
  if (newLabel) newLabel.textContent = 'PIN Pribadi Atasan (6 Digit Angka)';
  if (statusEl) {
    statusEl.style.color = 'var(--text-secondary, #64748b)';
    statusEl.textContent = 'Memuat status PIN...';
  }
  modal.classList.add('open');

  const actor = typeof getCurrentApproverActor === 'function' ? getCurrentApproverActor() : {};
  const nip = actor.nip || '';
  const kujangId = actor.kujangId || '';

  let hasPin = false;
  try {
    const res = await fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'get_pin', nip, kujangId })
    });
    const json = await res.json();
    if (res.ok && json && json.success && json.data) {
      hasPin = Boolean(json.data.hasPin);
      approverPinEmail = json.data.maskedEmail || json.data.email || '';
    }
  } catch {
    hasPin = false;
  }

  approverHasExistingPin = hasPin;
  if (hasPin) {
    if (oldGroup) oldGroup.style.display = 'block';
    if (newLabel) newLabel.textContent = 'PIN Baru (6 Digit Angka)';
    if (statusEl) {
      statusEl.style.color = '#059669';
      statusEl.textContent = 'PIN sudah aktif. Untuk mengganti, masukkan PIN lama terlebih dahulu lalu buat PIN baru.';
    }
  } else {
    if (oldGroup) oldGroup.style.display = 'none';
    if (newLabel) newLabel.textContent = 'Buat PIN Pribadi Atasan (6 Digit Angka)';
    if (statusEl) {
      statusEl.style.color = '#d97706';
      statusEl.textContent = 'Belum ada PIN. Buat 6 digit angka PIN rahasia Anda sekarang.';
    }
  }
};

window.closeApproverPinModal = function () {
  const modal = document.getElementById('modalApproverPinSetting');
  if (modal) modal.classList.remove('open');
};

window.toggleApproverPinVisibility = function (which = 'new') {
  const isOld = which === 'old';
  const input = document.getElementById(isOld ? 'inputApproverOldPin' : 'inputApproverCustomPin');
  const eyeIcon = document.getElementById(isOld ? 'iconApproverOldPinEye' : 'iconApproverPinEye');
  if (!input) return;
  const show = input.type === 'password';
  input.type = show ? 'text' : 'password';
  if (eyeIcon) {
    eyeIcon.innerHTML = show
      ? '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line>'
      : '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle>';
  }
};

window.startApproverForgotPinFlow = function () {
  approverPinOtpMode = true;
  approverPinOtpVerified = false;
  approverPinResetToken = '';
  const oldGroup = document.getElementById('groupApproverOldPin');
  const otpGroup = document.getElementById('groupApproverForgotPinOtp');
  const newGroup = document.getElementById('groupApproverNewPin');
  const statusEl = document.getElementById('approverPinStatusText');
  if (oldGroup) oldGroup.style.display = 'none';
  if (otpGroup) otpGroup.style.display = 'flex';
  if (newGroup) newGroup.style.display = 'none';
  if (statusEl) statusEl.textContent = '';
  window.requestApproverPinResetOtp();
};

window.cancelApproverForgotPinFlow = function () {
  approverPinOtpMode = false;
  approverPinOtpVerified = false;
  approverPinResetToken = '';
  const oldGroup = document.getElementById('groupApproverOldPin');
  const otpGroup = document.getElementById('groupApproverForgotPinOtp');
  const newGroup = document.getElementById('groupApproverNewPin');
  const statusEl = document.getElementById('approverPinStatusText');
  if (otpGroup) otpGroup.style.display = 'none';
  if (oldGroup) oldGroup.style.display = approverHasExistingPin ? 'block' : 'none';
  if (newGroup) newGroup.style.display = 'block';
  if (statusEl) {
    statusEl.style.color = approverHasExistingPin ? '#059669' : '#d97706';
    statusEl.textContent = approverHasExistingPin
      ? 'PIN sudah aktif. Untuk mengganti, masukkan PIN lama terlebih dahulu lalu buat PIN baru.'
      : 'Belum ada PIN. Buat 6 digit angka PIN rahasia Anda sekarang.';
  }
};

window.requestApproverPinResetOtp = async function () {
  const actor = typeof getCurrentApproverActor === 'function' ? getCurrentApproverActor() : {};
  const nip = actor.nip || '';
  const kujangId = actor.kujangId || '';
  const emailTextEl = document.getElementById('approverPinOtpEmailText');
  const previewCard = document.getElementById('approverPinEmailPreviewCard');
  const demoCodeEl = document.getElementById('approverPinDemoOtpCode');
  const otpInput = document.getElementById('inputApproverPinOtp');

  try {
    const res = await fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'request_pin_reset_otp', nip, kujangId })
    });
    const json = await res.json();
    if (res.ok && json && json.success && json.data) {
      const targetEmail = json.data.maskedEmail || 'email terdaftar';
      approverPinDemoOtp = json.data.demoOtp || '';
      if (emailTextEl) {
        emailTextEl.innerHTML = json.data.deliveredViaTelegram
          ? 'Kode OTP 6 digit telah dikirim ke Telegram terdaftar Anda.'
          : `Kode OTP 6 digit telah dikirim ke email <strong>${targetEmail}</strong>.`;
      }
      if (previewCard && demoCodeEl) {
        if (approverPinDemoOtp) {
          demoCodeEl.textContent = approverPinDemoOtp;
          previewCard.style.display = 'block';
        } else {
          previewCard.style.display = 'none';
        }
      }
      if (otpInput) otpInput.focus();
      if (typeof window.showToast === 'function') {
        window.showToast(json.message || `OTP reset PIN dikirim.`, 'info');
      }
      return;
    }
    if (typeof window.showToast === 'function') {
      window.showToast((json && json.message) || 'Gagal meminta OTP reset PIN dari server.', 'danger');
    }
    return;
  } catch {
    if (typeof window.showToast === 'function') {
      window.showToast('Tidak dapat terhubung ke server untuk meminta OTP reset PIN.', 'danger');
    }
  }
};

window.fillApproverDemoOtp = function () {
  const otpInput = document.getElementById('inputApproverPinOtp');
  if (otpInput && approverPinDemoOtp) {
    otpInput.value = approverPinDemoOtp;
  }
};

window.verifyApproverPinResetOtp = async function () {
  const otpInput = document.getElementById('inputApproverPinOtp');
  const otp = otpInput ? otpInput.value.trim() : '';
  if (!/^\d{6}$/.test(otp)) {
    if (typeof window.showToast === 'function') window.showToast('Masukkan 6 digit kode OTP email!', 'warning');
    if (otpInput) otpInput.focus();
    return;
  }
  const actor = typeof getCurrentApproverActor === 'function' ? getCurrentApproverActor() : {};
  const nip = actor.nip || '';
  const kujangId = actor.kujangId || '';
  const otpGroup = document.getElementById('groupApproverForgotPinOtp');
  const newGroup = document.getElementById('groupApproverNewPin');
  const newLabel = document.getElementById('lblApproverCustomPin');
  const newPinInput = document.getElementById('inputApproverCustomPin');
  const statusEl = document.getElementById('approverPinStatusText');

  let ok = false;
  let errMsg = '';
  try {
    const res = await fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'verify_pin_reset_otp', nip, kujangId, otp })
    });
    const json = await res.json();
    if (res.ok && json && json.success && json.data && json.data.verified) {
      ok = true;
      approverPinResetToken = json.data.resetToken || '';
    } else if (json && json.message) {
      errMsg = json.message;
    }
  } catch {
    errMsg = 'Tidak dapat terhubung ke server untuk memverifikasi OTP.';
  }

  if (!ok) {
    if (typeof window.showToast === 'function') window.showToast(errMsg || 'Verifikasi OTP gagal!', 'danger');
    if (otpInput) otpInput.focus();
    return;
  }

  approverPinOtpVerified = true;
  if (otpGroup) otpGroup.style.display = 'none';
  if (newGroup) newGroup.style.display = 'block';
  if (newLabel) newLabel.textContent = 'Buat PIN Baru (6 Digit Angka)';
  if (statusEl) {
    statusEl.style.color = '#059669';
    statusEl.textContent = 'OTP email terverifikasi. Silakan buat PIN 6 digit baru Anda.';
  }
  if (newPinInput) newPinInput.focus();
  if (typeof window.showToast === 'function') window.showToast('OTP email terverifikasi! Silakan masukkan PIN baru.', 'success');
};

window.saveApproverPin = async function () {
  const oldInput = document.getElementById('inputApproverOldPin');
  const input = document.getElementById('inputApproverCustomPin');
  const statusEl = document.getElementById('approverPinStatusText');
  if (!input) return;

  const isOtpReset = Boolean(approverPinOtpMode && approverPinOtpVerified);
  if (approverPinOtpMode && !approverPinOtpVerified) {
    if (typeof window.showToast === 'function') {
      window.showToast('Verifikasi kode OTP email terlebih dahulu sebelum menyimpan PIN baru!', 'warning');
    }
    return;
  }

  const oldPin = oldInput ? oldInput.value.trim() : '';
  const pin = input.value.trim();

  if (!isOtpReset && approverHasExistingPin && !/^\d{6}$/.test(oldPin)) {
    if (typeof window.showToast === 'function') {
      window.showToast('Masukkan 6 digit PIN lama Anda terlebih dahulu!', 'warning');
    }
    if (oldInput) oldInput.focus();
    return;
  }

  if (!/^\d{6}$/.test(pin)) {
    if (typeof window.showToast === 'function') {
      window.showToast('PIN baru wajib terdiri dari tepat 6 digit angka!', 'warning');
    }
    input.focus();
    return;
  }

  if (!isOtpReset && approverHasExistingPin && oldPin === pin) {
    if (typeof window.showToast === 'function') {
      window.showToast('PIN baru tidak boleh sama dengan PIN lama!', 'warning');
    }
    input.focus();
    return;
  }

  const actor = typeof getCurrentApproverActor === 'function' ? getCurrentApproverActor() : {};
  const nip = actor.nip || '';
  const kujangId = actor.kujangId || '';

  let apiOk = false;
  let apiErrorMsg = '';
  try {
    const reqBody = isOtpReset
      ? { action: 'reset_pin_with_otp', nip, kujangId, resetToken: approverPinResetToken, pin }
      : { action: 'update_pin', nip, kujangId, oldPin, pin };
    const res = await fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(reqBody)
    });
    const json = await res.json();
    if (res.ok && json && json.success) {
      apiOk = true;
    } else if (json && json.message) {
      apiErrorMsg = json.message;
    }
  } catch {
    apiErrorMsg = 'Tidak dapat terhubung ke server untuk menyimpan PIN. Periksa koneksi Anda.';
  }

  if (!apiOk) {
    if (typeof window.showToast === 'function') {
      window.showToast(apiErrorMsg || 'Gagal menyimpan PIN Otorisasi Atasan ke server.', 'danger');
    }
    if (oldInput) {
      oldInput.value = '';
      oldInput.focus();
    }
    return;
  }

  try {
    localStorage.removeItem('KUJANG_APPROVER_PINS');
  } catch { }

  if (statusEl) {
    statusEl.style.color = '#059669';
    statusEl.textContent = 'PIN Otorisasi Atasan tersimpan aman.';
  }
  if (typeof window.showToast === 'function') {
    window.showToast('PIN Otorisasi Darurat berhasil disimpan! Jaga kerahasiaan PIN Anda.', 'success');
  }
  window.closeApproverPinModal();
};

// ==========================================
// STATUS PENERIMAAN PENGALIHAN IZIN ATASAN (HARIAN + ANTI-DEADLOCK)
// ==========================================
window.syncApproverReassignPopoverUI = function () {
  const lbl = document.getElementById('sidebarPopoverReassignLabel');
  const btn = document.getElementById('btnSidebarPopoverReassignToggle');
  if (!lbl || !btn) return;
  const actor = typeof getCurrentApproverActor === 'function' ? getCurrentApproverActor() : {};
  const isBlocked = typeof window.isApproverReassignBlocked === 'function' && window.isApproverReassignBlocked(actor.nip);
  if (isBlocked) {
    lbl.textContent = 'Pengalihan: Ditutup';
    btn.style.color = '#d97706';
    btn.title = 'Anda sedang menutup penerimaan pengalihan izin untuk hari ini (otomatis aktif kembali besok)';
  } else {
    lbl.textContent = 'Pengalihan: Aktif';
    btn.style.color = '';
    btn.title = 'Klik untuk menutup sementara penerimaan pengalihan izin hari ini';
  }
};

window.toggleApproverReassignOptOut = function () {
  const actor = typeof getCurrentApproverActor === 'function' ? getCurrentApproverActor() : {};
  const nip = String(actor.nip || '').trim();
  if (!nip) return;

  const map = typeof window.getApproverReassignOptOutMap === 'function' ? window.getApproverReassignOptOutMap() : {};
  const currentlyBlocked = Boolean(map[nip]);

  if (!currentlyBlocked) {
    // Anti-deadlock guard: pastikan minimal masih ada 1 atasan aktif lain yang menerima pengalihan
    const allApps = typeof window.getActiveApprovers === 'function' ? window.getActiveApprovers() : [];
    const otherAvailableCount = allApps.filter(a => {
      const aNip = String(a.nip || '').trim();
      if (!aNip || aNip === nip) return false;
      const isRevoked = a.isRevoked || a.status === 'Dicabut' || a.status === 'Nonaktif';
      const otherBlocked = typeof window.isApproverReassignBlocked === 'function' && window.isApproverReassignBlocked(aNip);
      return !isRevoked && !otherBlocked;
    }).length;

    if (otherAvailableCount === 0) {
      if (typeof window.showToast === 'function') {
        window.showToast('Tidak dapat menutup pengalihan: minimal 1 Atasan harus tetap tersedia menerima pengalihan.', 'warning');
      }
      return;
    }

    const today = typeof window.getTodayWibDateStr === 'function' ? window.getTodayWibDateStr() : new Date().toISOString().slice(0, 10);
    map[nip] = { blockedDate: today, updatedAt: new Date().toISOString() };
    try { localStorage.setItem('KUJANG_APPROVER_REASSIGN_OPT_OUT', JSON.stringify(map)); } catch { }
    if (typeof window.showToast === 'function') {
      window.showToast('Pengalihan izin ditutup untuk hari ini (otomatis aktif kembali besok).', 'info');
    }
  } else {
    delete map[nip];
    try { localStorage.setItem('KUJANG_APPROVER_REASSIGN_OPT_OUT', JSON.stringify(map)); } catch { }
    if (typeof window.showToast === 'function') {
      window.showToast('Penerimaan pengalihan izin kembali diaktifkan.', 'success');
    }
  }

  window.syncApproverReassignPopoverUI();
  if (typeof window.syncApproversToForms === 'function') {
    window.syncApproversToForms();
  }
  if (typeof window.closeSidebarSettingsPopover === 'function') {
    window.closeSidebarSettingsPopover();
  }
};

// =====================================================================
// PELACAKAN FREKUENSI & KATEGORI KELUAR BAWAHAN (REUI + SHADCN ACCORDION)
// =====================================================================
(function () {
  const EXIT_COUNTED_STATUSES = [
    'Disetujui',
    'Sedang di Luar',
    'Keluar Area',
    'Menunggu Tap In',
    'Terlambat',
    'Selesai',
    'Selesai (Terlambat)',
    'Menunggu Persetujuan',
    'Menunggu Otorisasi Darurat',
    'Menunggu Verifikasi Atasan'
  ];

  const PENDING_APPROVAL_STATUSES = [
    'Menunggu Persetujuan',
    'Menunggu Otorisasi Darurat',
    'Menunggu Verifikasi Atasan'
  ];

  function escapeExitHtml(val) {
    return String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getCategoryBarColor(categoryName) {
    const lower = String(categoryName || '').toLowerCase();
    if (lower.includes('darurat')) return '#dc2626';
    if (lower.includes('dinas') || lower.includes('operasional') || lower.includes('kerja')) return '#059669';
    if (lower.includes('kesehatan') || lower.includes('medis') || lower.includes('dokter')) return '#d97706';
    if (lower.includes('pribadi')) return '#0284c7';
    return '#475569';
  }

  function getInitials(name) {
    const parts = String(name || 'K').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'K';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }

  function parseTicketDate(t) {
    if (!t) return null;
    const raw = t.plannedExit || t.createdAt;
    if (raw) {
      if (typeof window.parseTicketDateTime === 'function') {
        const parsed = window.parseTicketDateTime(raw);
        if (parsed && !isNaN(parsed.getTime())) return parsed;
      }
      const isoTry = new Date(String(raw).replace(' ', 'T'));
      if (!isNaN(isoTry.getTime())) return isoTry;

      const monthsMap = {
        jan: 0, feb: 1, mar: 2, apr: 3, may: 4, mei: 4, jun: 5,
        jul: 6, aug: 7, agu: 7, sep: 8, oct: 9, okt: 9, nov: 10, dec: 11, des: 11
      };
      const m = String(raw).match(/(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})/);
      if (m && monthsMap[m[2].toLowerCase()] !== undefined) {
        return new Date(parseInt(m[3], 10), monthsMap[m[2].toLowerCase()], parseInt(m[1], 10));
      }
    }
    if (t.id) {
      const idMatch = String(t.id).match(/(?:IZ|TK)(?:-EMG)?-(\d{4})(\d{2})(\d{2})/i);
      if (idMatch) {
        return new Date(parseInt(idMatch[1], 10), parseInt(idMatch[2], 10) - 1, parseInt(idMatch[3], 10));
      }
    }
    return null;
  }

  const MONTHS_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const MONTHS_FULL_ID = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];
  const WEEKDAYS_SHORT = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

  function startOfDay(d) {
    const c = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
    return c;
  }

  function endOfDay(d) {
    const c = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
    return c;
  }

  function sameDay(a, b) {
    return Boolean(a && b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate());
  }

  function formatShortDate(d) {
    if (!d) return '-';
    return `${d.getDate()} ${MONTHS_ID[d.getMonth()]} ${d.getFullYear()}`;
  }

  function formatIsoDateKey(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function parseIsoDateKey(key) {
    const parts = String(key || '').split('-').map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return null;
    return new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0, 0);
  }

  function countDaysInclusive(start, end) {
    if (!start || !end) return 0;
    const msPerDay = 86400000;
    return Math.max(1, Math.round((startOfDay(end) - startOfDay(start)) / msPerDay) + 1);
  }

  function getDrpState() {
    if (!window.__approverExitDrpState) {
      const now = new Date();
      let initMonth = now.getMonth() - 1;
      let initYear = now.getFullYear();
      if (initMonth < 0) {
        initMonth = 11;
        initYear -= 1;
      }
      window.__approverExitDrpState = {
        isOpen: false,
        appliedStart: null,
        appliedEnd: null,
        appliedPreset: 'all',
        draftStart: null,
        draftEnd: null,
        draftPreset: 'all',
        viewYear: initYear,
        viewMonth: initMonth
      };
    }
    return window.__approverExitDrpState;
  }

  function computePresetRange(presetId) {
    const now = new Date();
    const today = startOfDay(now);
    if (presetId === 'all') return { start: null, end: null };
    if (presetId === 'today') return { start: today, end: endOfDay(today) };
    if (presetId === 'yesterday') {
      const y = new Date(today);
      y.setDate(y.getDate() - 1);
      return { start: y, end: endOfDay(y) };
    }
    if (presetId === 'this_week') {
      const day = today.getDay();
      const diffToMon = day === 0 ? -6 : 1 - day;
      const mon = new Date(today);
      mon.setDate(mon.getDate() + diffToMon);
      const sun = new Date(mon);
      sun.setDate(sun.getDate() + 6);
      return { start: startOfDay(mon), end: endOfDay(sun) };
    }
    if (presetId === 'last_week') {
      const day = today.getDay();
      const diffToMon = day === 0 ? -6 : 1 - day;
      const lastMon = new Date(today);
      lastMon.setDate(lastMon.getDate() + diffToMon - 7);
      const lastSun = new Date(lastMon);
      lastSun.setDate(lastSun.getDate() + 6);
      return { start: startOfDay(lastMon), end: endOfDay(lastSun) };
    }
    if (presetId === 'this_month') {
      const first = new Date(now.getFullYear(), now.getMonth(), 1);
      const last = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      return { start: startOfDay(first), end: endOfDay(last) };
    }
    if (presetId === 'last_month') {
      const first = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const last = new Date(now.getFullYear(), now.getMonth(), 0);
      return { start: startOfDay(first), end: endOfDay(last) };
    }
    if (presetId === 'this_year') {
      const first = new Date(now.getFullYear(), 0, 1);
      const last = new Date(now.getFullYear(), 11, 31);
      return { start: startOfDay(first), end: endOfDay(last) };
    }
    return { start: null, end: null };
  }

  function matchesDateRange(ticket, start, end) {
    if (!start && !end) return true;
    const d = parseTicketDate(ticket);
    if (!d) return false;
    const s = start ? startOfDay(start) : null;
    const e = end ? endOfDay(end) : (start ? endOfDay(start) : null);
    if (s && d < s) return false;
    if (e && d > e) return false;
    return true;
  }

  function renderMonthGridHtml(year, month, draftStart, draftEnd, options) {
    const opts = options || {};
    const firstDay = new Date(year, month, 1);
    const startWeekday = firstDay.getDay();
    const gridStart = new Date(year, month, 1 - startWeekday);
    const rangeEnd = draftEnd || draftStart;

    const cells = [];
    for (let i = 0; i < 42; i++) {
      const cellDate = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
      const isOutside = cellDate.getMonth() !== month;
      const isStart = draftStart && sameDay(cellDate, draftStart);
      const isEnd = rangeEnd && sameDay(cellDate, rangeEnd);
      const isInRange = draftStart && rangeEnd && cellDate > startOfDay(draftStart) && cellDate < startOfDay(rangeEnd);
      const cls = [
        'reui-drp-day',
        isOutside ? 'outside' : '',
        isInRange ? 'in-range' : '',
        isStart ? 'range-start' : '',
        isEnd ? 'range-end' : ''
      ].filter(Boolean).join(' ');

      cells.push(`<button type="button" class="${cls}" onclick="window.selectApproverDrpDate('${formatIsoDateKey(cellDate)}')">${cellDate.getDate()}</button>`);
    }

    return `
      <div class="reui-drp-month ${opts.secondary ? 'reui-drp-month-secondary' : ''}">
        <div class="reui-drp-month-head">
          ${opts.showPrev ? `<button type="button" class="reui-drp-nav-btn" onclick="window.shiftApproverDrpMonth(-1)" aria-label="Bulan sebelumnya">&#8249;</button>` : '<span style="width:28px;"></span>'}
          <div class="reui-drp-month-title">${MONTHS_FULL_ID[month]} ${year}</div>
          ${opts.showNext ? `<button type="button" class="reui-drp-nav-btn" onclick="window.shiftApproverDrpMonth(1)" aria-label="Bulan berikutnya">&#8250;</button>` : '<span style="width:28px;"></span>'}
        </div>
        <div class="reui-drp-weekdays">
          ${WEEKDAYS_SHORT.map(w => `<div class="reui-drp-weekday">${w}</div>`).join('')}
        </div>
        <div class="reui-drp-days-grid">${cells.join('')}</div>
      </div>
    `;
  }

  function renderDateRangePickerPopoverHtml(state) {
    if (!state.isOpen) return '';
    const leftYear = state.viewYear;
    const leftMonth = state.viewMonth;
    const rightDate = new Date(leftYear, leftMonth + 1, 1);
    const rightYear = rightDate.getFullYear();
    const rightMonth = rightDate.getMonth();

    const effectiveEnd = state.draftEnd || state.draftStart;
    const hasDraft = Boolean(state.draftStart);
    const daysCount = hasDraft ? countDaysInclusive(state.draftStart, effectiveEnd) : 0;
    const fromLabel = hasDraft ? formatShortDate(state.draftStart) : 'Semua';
    const toLabel = hasDraft ? formatShortDate(effectiveEnd) : 'Semua';
    const durationLabel = hasDraft ? `${daysCount} hari` : 'Semua Waktu';
    const summaryText = hasDraft ? `${fromLabel} – ${toLabel}` : 'Semua Waktu (Seluruh Riwayat)';

    const presets = [
      { id: 'all', label: 'Semua Waktu' },
      { id: 'today', label: 'Hari Ini' },
      { id: 'yesterday', label: 'Kemarin' },
      { id: 'this_week', label: 'Minggu Ini' },
      { id: 'last_week', label: 'Minggu Lalu' },
      { id: 'this_month', label: 'Bulan Ini' },
      { id: 'last_month', label: 'Bulan Lalu' },
      { id: 'this_year', label: 'Tahun Ini' }
    ];

    const isMobile = typeof window !== 'undefined' && window.innerWidth <= 768;

    return `
      <div class="reui-drp-backdrop" onclick="window.closeApproverDrp(false)"></div>
      <div class="reui-drp-popover" role="dialog" aria-label="Pilih Rentang Tanggal" onclick="event.stopPropagation()">
        <div class="reui-drp-topbar">
          <div class="reui-drp-date-pill"><span>DARI:</span> ${escapeExitHtml(fromLabel)}</div>
          <span style="color:#64748b; font-weight:700;">&rarr;</span>
          <div class="reui-drp-date-pill"><span>SAMPAI:</span> ${escapeExitHtml(toLabel)}</div>
          <span class="reui-drp-duration-badge">${escapeExitHtml(durationLabel)}</span>
        </div>
        <div class="reui-drp-body">
          <div class="reui-drp-calendars">
            ${isMobile
              ? renderMonthGridHtml(rightYear, rightMonth, state.draftStart, state.draftEnd, { showPrev: true, showNext: true })
              : `
                ${renderMonthGridHtml(leftYear, leftMonth, state.draftStart, state.draftEnd, { showPrev: true, showNext: false })}
                ${renderMonthGridHtml(rightYear, rightMonth, state.draftStart, state.draftEnd, { showPrev: false, showNext: true, secondary: true })}
              `}
          </div>
          <div class="reui-drp-presets">
            <div class="reui-drp-presets-title">&#9889; Quick Presets</div>
            ${presets.map(p => `
              <button type="button"
                class="reui-drp-preset-btn ${state.draftPreset === p.id ? 'active' : ''}"
                onclick="window.selectApproverDrpPreset('${p.id}')">${p.label}</button>
            `).join('')}
          </div>
        </div>
        <div class="reui-drp-footer">
          <div class="reui-drp-footer-summary">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#059669" stroke-width="2.2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
            <span>${escapeExitHtml(summaryText)}</span>
          </div>
          <div class="reui-drp-footer-actions">
            <button type="button" class="reui-drp-btn-cancel" onclick="window.closeApproverDrp(false)">Batal</button>
            <button type="button" class="reui-drp-btn-apply" onclick="window.closeApproverDrp(true)">&#10003; Terapkan</button>
          </div>
        </div>
      </div>
    `;
  }

  window.getApproverSubordinateExitStats = function (ticketsInput, rangeOverride) {
    const tickets = Array.isArray(ticketsInput) ? ticketsInput : (window.ticketsList || []);
    const state = getDrpState();
    const start = rangeOverride ? rangeOverride.start : state.appliedStart;
    const end = rangeOverride ? rangeOverride.end : state.appliedEnd;
    const byEmployee = new Map();

    tickets.forEach(t => {
      if (!t || !EXIT_COUNTED_STATUSES.includes(t.status)) return;
      const inApproverScope =
        isTicketAssignedToCurrentApprover(t) || isTicketReassignedFromCurrentApprover(t);
      if (!inApproverScope) return;
      if (!matchesDateRange(t, start, end)) return;

      const empNip = String(t.applicantNip || '').trim();
      const empName = String(t.applicantName || 'Karyawan').trim();
      const empKey = empNip || empName;
      if (!empKey) return;

      if (!byEmployee.has(empKey)) {
        byEmployee.set(empKey, {
          key: empKey,
          name: empName,
          nip: empNip || '-',
          totalExits: 0,
          approvedCount: 0,
          pendingCount: 0,
          emergencyCount: 0,
          returnCount: 0,
          leaveEarlyCount: 0,
          categoryCounts: new Map()
        });
      }

      const entry = byEmployee.get(empKey);
      entry.totalExits += 1;
      if (PENDING_APPROVAL_STATUSES.includes(t.status)) {
        entry.pendingCount += 1;
      } else {
        entry.approvedCount += 1;
      }

      const isEmergency = Boolean(t.isEmergency || (t.id && String(t.id).startsWith('TK-EMG-')));
      if (isEmergency) entry.emergencyCount += 1;

      const typeLower = String(t.type || '').toLowerCase();
      if (typeLower.includes('pulang') || typeLower.includes('tidak kembali')) {
        entry.leaveEarlyCount += 1;
      } else {
        entry.returnCount += 1;
      }

      const rawCategory = String(t.category || 'Lainnya').trim() || 'Lainnya';
      const categoryLabel = isEmergency && !rawCategory.toLowerCase().includes('darurat')
        ? `${rawCategory} (Darurat)`
        : rawCategory;
      entry.categoryCounts.set(categoryLabel, (entry.categoryCounts.get(categoryLabel) || 0) + 1);
    });

    const list = Array.from(byEmployee.values()).map(entry => {
      const categories = Array.from(entry.categoryCounts.entries())
        .map(([name, count]) => ({
          name,
          count,
          percent: entry.totalExits > 0 ? Math.round((count / entry.totalExits) * 100) : 0,
          color: getCategoryBarColor(name)
        }))
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

      return {
        key: entry.key,
        name: entry.name,
        nip: entry.nip,
        totalExits: entry.totalExits,
        approvedCount: entry.approvedCount,
        pendingCount: entry.pendingCount,
        emergencyCount: entry.emergencyCount,
        returnCount: entry.returnCount,
        leaveEarlyCount: entry.leaveEarlyCount,
        topCategory: categories[0] ? categories[0].name : '-',
        topCategoryPercent: categories[0] ? categories[0].percent : 0,
        categories
      };
    });

    return list.sort((a, b) => b.totalExits - a.totalExits || a.name.localeCompare(b.name));
  };

  window.renderApproverSubordinateExitAccordionHtml = function (options) {
    const opts = options || {};
    const state = getDrpState();
    const expandedKey = window.__approverExitTrackerExpandedKey || null;
    const stats = window.getApproverSubordinateExitStats(opts.tickets || window.ticketsList || []);

    const hasAppliedRange = Boolean(state.appliedStart);
    const appliedEnd = state.appliedEnd || state.appliedStart;
    const triggerLabel = hasAppliedRange
      ? `${formatShortDate(state.appliedStart)} &rarr; ${formatShortDate(appliedEnd)}`
      : 'Semua Waktu';
    const triggerBadge = hasAppliedRange ? `${countDaysInclusive(state.appliedStart, appliedEnd)}h` : 'All';

    const bodyHtml = stats.length === 0
      ? `<div class="reui-exit-empty">Belum ada riwayat izin keluar yang disetujui pada rentang tanggal ini.</div>`
      : `<div class="reui-accordion-list">
          ${stats.map(emp => {
            const isOpen = expandedKey === emp.key;
            const safeKeyAttr = escapeExitHtml(emp.key);
            const categoriesHtml = emp.categories.map(cat => `
              <div class="reui-cat-row">
                <div class="reui-cat-row-head">
                  <span class="reui-cat-label">${escapeExitHtml(cat.name)}</span>
                  <span class="reui-cat-stat">${cat.count}x (${cat.percent}%)</span>
                </div>
                <div class="reui-progress-track">
                  <div class="reui-progress-fill" style="width: ${Math.max(4, cat.percent)}%; background: ${cat.color};"></div>
                </div>
              </div>
            `).join('');

            return `
              <div class="reui-accordion-item ${isOpen ? 'open' : ''}">
                <button type="button"
                  class="reui-accordion-trigger"
                  aria-expanded="${isOpen ? 'true' : 'false'}"
                  onclick="window.toggleApproverExitAccordion('${safeKeyAttr}')">
                  <div class="reui-accordion-emp">
                    <div class="reui-emp-avatar">${escapeExitHtml(getInitials(emp.name))}</div>
                    <div class="reui-emp-info">
                      <div class="reui-emp-name">${escapeExitHtml(emp.name)}</div>
                      <div class="reui-emp-meta">
                        <span class="reui-emp-nip">${escapeExitHtml(emp.nip)}</span>
                        <span class="reui-top-cat-chip">Sering: ${escapeExitHtml(emp.topCategory)} (${emp.topCategoryPercent}%)</span>
                      </div>
                    </div>
                  </div>
                  <div class="reui-accordion-right">
                    ${emp.pendingCount > 0 ? `<span class="reui-footer-pill" style="background:#fffbeb;color:#b45309;border-color:#fde68a;font-size:0.68rem;">${emp.pendingCount} Menunggu</span>` : ''}
                    <span class="reui-exit-badge">${emp.totalExits}x Pengajuan</span>
                    <svg class="reui-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                      <polyline points="6 9 12 15 18 9"></polyline>
                    </svg>
                  </div>
                </button>
                ${isOpen ? `
                  <div class="reui-accordion-panel">
                    ${categoriesHtml}
                    <div class="reui-panel-footer">
                      <span class="reui-footer-pill">Disetujui/Keluar: ${emp.approvedCount}x</span>
                      ${emp.pendingCount > 0 ? `<span class="reui-footer-pill" style="background:#fffbeb;color:#b45309;border-color:#fde68a;">Menunggu: ${emp.pendingCount}x</span>` : ''}
                      <span class="reui-footer-pill">Kembali ke Pabrik: ${emp.returnCount}x</span>
                      <span class="reui-footer-pill">Pulang Mendahului: ${emp.leaveEarlyCount}x</span>
                      ${emp.emergencyCount > 0 ? `<span class="reui-footer-pill emergency">Izin Darurat: ${emp.emergencyCount}x</span>` : ''}
                    </div>
                  </div>
                ` : ''}
              </div>
            `;
          }).join('')}
        </div>`;

    return `
      <div class="shadcn-exit-header">
        <div class="shadcn-exit-title-wrap">
          <h4 class="shadcn-exit-title">Frekuensi &amp; Kategori Keluar Bawahan</h4>
          <p class="shadcn-exit-subtitle">Klik nama karyawan untuk melihat kategori yang paling sering digunakan</p>
        </div>
        <div class="shadcn-exit-controls">
          <div class="reui-drp-wrap">
            <button type="button"
              class="reui-drp-trigger ${state.isOpen ? 'open' : ''}"
              onclick="window.toggleApproverDrp(event)"
              aria-expanded="${state.isOpen ? 'true' : 'false'}">
              <span class="reui-drp-trigger-icon">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
              </span>
              <span>${triggerLabel}</span>
              <span class="reui-drp-days-pill">${triggerBadge}</span>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" style="transform: rotate(${state.isOpen ? '180deg' : '0deg'}); transition: transform 0.16s ease;"><polyline points="6 9 12 15 18 9"></polyline></svg>
            </button>
            ${renderDateRangePickerPopoverHtml(state)}
          </div>
          <span class="shadcn-badge-count">${stats.length} Karyawan</span>
        </div>
      </div>
      <div class="reui-accordion-body-wrap">${bodyHtml}</div>
    `;
  };

  window.renderApproverSubordinateExitWidget = function (forceRender) {
    const state = getDrpState();
    const targets = [
      document.getElementById('approverSubordinateExitContainer'),
      document.getElementById('mobileAtasanSubordinateExitContainer')
    ].filter(Boolean);

    // Jika kalender sedang terbuka saat SyncEngine polling berjalan, perbarui daftar karyawan saja tanpa menutup kalender
    if (state.isOpen && !forceRender) {
      const fullHtml = window.renderApproverSubordinateExitAccordionHtml();
      const marker = '<div class="reui-accordion-body-wrap">';
      const idx = fullHtml.indexOf(marker);
      if (idx !== -1) {
        const bodySlice = fullHtml.slice(idx);
        targets.forEach(el => {
          const bodyEl = el.querySelector('.reui-accordion-body-wrap');
          if (bodyEl) bodyEl.outerHTML = bodySlice;
        });
      }
      return;
    }

    const html = window.renderApproverSubordinateExitAccordionHtml();
    targets.forEach(el => {
      el.innerHTML = html;
    });
  };

  window.toggleApproverExitAccordion = function (empKey) {
    window.__approverExitTrackerExpandedKey =
      window.__approverExitTrackerExpandedKey === empKey ? null : empKey;
    window.renderApproverSubordinateExitWidget(true);
  };

  window.toggleApproverDrp = function (ev) {
    if (ev && typeof ev.stopPropagation === 'function') ev.stopPropagation();
    const state = getDrpState();
    state.isOpen = !state.isOpen;
    if (state.isOpen) {
      state.draftStart = state.appliedStart ? new Date(state.appliedStart) : null;
      state.draftEnd = state.appliedEnd ? new Date(state.appliedEnd) : null;
      state.draftPreset = state.appliedPreset || 'all';
    }
    window.renderApproverSubordinateExitWidget(true);
  };

  window.closeApproverDrp = function (applyChanges) {
    const state = getDrpState();
    if (applyChanges) {
      state.appliedStart = state.draftStart ? new Date(state.draftStart) : null;
      state.appliedEnd = state.draftEnd ? new Date(state.draftEnd) : (state.draftStart ? endOfDay(state.draftStart) : null);
      state.appliedPreset = state.draftPreset || 'custom';
    }
    state.isOpen = false;
    window.renderApproverSubordinateExitWidget(true);
  };

  window.shiftApproverDrpMonth = function (delta) {
    const state = getDrpState();
    const next = new Date(state.viewYear, state.viewMonth + delta, 1);
    state.viewYear = next.getFullYear();
    state.viewMonth = next.getMonth();
    window.renderApproverSubordinateExitWidget(true);
  };

  window.selectApproverDrpDate = function (isoKey) {
    const picked = parseIsoDateKey(isoKey);
    if (!picked) return;
    const state = getDrpState();
    state.draftPreset = 'custom';
    if (!state.draftStart || (state.draftStart && state.draftEnd)) {
      state.draftStart = startOfDay(picked);
      state.draftEnd = null;
    } else if (picked < startOfDay(state.draftStart)) {
      state.draftEnd = endOfDay(state.draftStart);
      state.draftStart = startOfDay(picked);
    } else {
      state.draftEnd = endOfDay(picked);
    }
    window.renderApproverSubordinateExitWidget(true);
  };

  window.selectApproverDrpPreset = function (presetId) {
    const state = getDrpState();
    const range = computePresetRange(presetId);
    state.draftStart = range.start;
    state.draftEnd = range.end;
    state.draftPreset = presetId;
    if (range.end) {
      const prev = new Date(range.end.getFullYear(), range.end.getMonth() - 1, 1);
      state.viewYear = prev.getFullYear();
      state.viewMonth = prev.getMonth();
    }
    window.renderApproverSubordinateExitWidget(true);
  };

  document.addEventListener('click', (e) => {
    const state = getDrpState();
    if (!state.isOpen) return;
    if (e.target && e.target.closest && e.target.closest('.reui-drp-wrap')) return;
    state.isOpen = false;
    window.renderApproverSubordinateExitWidget(true);
  });
})();
