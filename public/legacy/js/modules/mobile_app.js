/**
 * SISTEM PERIZINAN KELUAR AREA - PT PUPUK KUJANG CIKAMPEK
 * MODULE: MOBILE APP ORCHESTRATOR & ROUTER
 * Manages active actor, top bar, dynamic bottom navigation, and subpages
 */

(function () {
  'use strict';

  let currentMobileRole = 'karyawan'; // 'karyawan' | 'approver' | 'approver2' | 'security'
  let currentMobileTab = 'dashboard';
  let prevMobileTabBeforeNotif = 'dashboard';
  let mobileNotifFilterTab = 'all';

  // Global helper fallbacks for safe tickets persistence
  window.getTickets = function () {
    return (typeof window.loadTickets === 'function') ? window.loadTickets() : (window.ticketsList || []);
  };
  window.saveTicketsToStorage = function (data) {
    if (typeof window.saveTickets === 'function') {
      window.saveTickets(data);
    } else {
      try {
        localStorage.setItem(window.STORAGE_KEY || 'KUJANG_GATEPASS_TICKETS_V9', JSON.stringify(data));
      } catch (e) { }
    }
  };

  // -------------------------------------------------------------------
  // 1. INITIALIZATION & SYNC
  // -------------------------------------------------------------------
  function initMobileApp() {
    // Login guard: jika user belum login, jangan render view berat di background
    if (typeof window.getKujangCurrentUser === 'function' && !window.getKujangCurrentUser()) {
      return;
    }

    const validRoles = ['karyawan', 'karyawan2', 'approver', 'approver2', 'security'];
    let savedRole = null;
    let savedTab = null;
    try {
      savedRole = sessionStorage.getItem('KUJANG_MOBILE_ACTIVE_ROLE') || localStorage.getItem('KUJANG_MOBILE_ACTIVE_ROLE') || localStorage.getItem('KUJANG_ACTIVE_ROLE');
      savedTab = sessionStorage.getItem('KUJANG_MOBILE_ACTIVE_TAB') || localStorage.getItem('KUJANG_MOBILE_ACTIVE_TAB');
    } catch (e) { }

    const currUser = (typeof window.getKujangCurrentUser === 'function') ? window.getKujangCurrentUser() : null;
    const userRoleKey = currUser ? (currUser.roleKey || (currUser.role ? currUser.role.toLowerCase() : null)) : null;

    if (savedRole && validRoles.includes(savedRole)) {
      currentMobileRole = savedRole;
    } else if (userRoleKey && validRoles.includes(userRoleKey)) {
      currentMobileRole = userRoleKey;
    } else if (window.currentActor && validRoles.includes(window.currentActor)) {
      currentMobileRole = window.currentActor;
    } else {
      currentMobileRole = 'karyawan';
    }
    window.currentMobileRole = currentMobileRole;
    window.currentActor = currentMobileRole;

    if (savedTab) {
      if ((currentMobileRole === 'approver' || currentMobileRole === 'approver2') && savedTab === 'pelacakan') {
        currentMobileTab = 'tim';
      } else {
        currentMobileTab = savedTab;
      }
    } else {
      currentMobileTab = 'dashboard';
    }
    window.currentMobileTab = currentMobileTab;

    try {
      sessionStorage.setItem('KUJANG_MOBILE_ACTIVE_ROLE', currentMobileRole);
      sessionStorage.setItem('KUJANG_MOBILE_ACTIVE_TAB', currentMobileTab);
    } catch (e) { }

    renderMobileShell();
    renderActiveView();

    // TINGGI-02 FIX: Polling transisi overdue & expired tickets di background mobile (silent=true agar tidak spam toast)
    if (!window._mobileOverdueTimer) {
      window._mobileOverdueTimer = setInterval(function () {
        if (!document.hidden && typeof window.checkOverdueAndExpiredTickets === 'function') {
          window.checkOverdueAndExpiredTickets(true);
        }
      }, 15000);
    }

    // Hook to refresh on ticket updates
    const origSave = window.saveTickets;
    if (typeof origSave === 'function' && !window._mobileSaveHooked) {
      window._mobileSaveHooked = true;
      window.saveTickets = function (data) {
        origSave.apply(this, arguments);
        renderActiveView();
      };
    }

    // Hook desktop view updates to keep mobile in sync
    ['renderKaryawanView', 'renderApproverView', 'renderSecurityView'].forEach(fnName => {
      const orig = window[fnName];
      if (typeof orig === 'function' && !window['_mobileHooked_' + fnName]) {
        window['_mobileHooked_' + fnName] = true;
        window[fnName] = function () {
          orig.apply(this, arguments);
          renderActiveView();
        };
      }
    });
  }

  // -------------------------------------------------------------------
  // 2. RENDER MOBILE SHELL (TOP BAR + BOTTOM NAV)
  // -------------------------------------------------------------------
  function renderMobileShell() {
    updateTopBar();
    renderBottomNav();
    updateFloatingRolePill();
    if (typeof window.updateNotificationBadges === 'function') {
      window.updateNotificationBadges();
    }
  }

  function updateTopBar() {
    const subEl = document.getElementById('mobileBrandSub');
    const avatarEl = document.getElementById('mobileUserAvatar');
    if (!subEl || !avatarEl) return;

    avatarEl.style.padding = '0';
    avatarEl.style.overflow = 'hidden';

    let photoUrl = 'img/avatars/budi.svg';
    let initials = 'BP';

    if (currentMobileRole === 'karyawan') {
      subEl.textContent = 'Perizinan Keluar Area';
      photoUrl = typeof window.getEmployeePhotoUrl === 'function' ? window.getEmployeePhotoUrl('PK-2024-8841') : '/img/avatars/budi.svg';
      initials = 'BP';
      avatarEl.style.background = '#ecfdf5';
      avatarEl.style.borderColor = '#a7f3d0';
      avatarEl.title = 'Budi Pratama (Karyawan) — Klik untuk ganti peran';
    } else if (currentMobileRole === 'karyawan2') {
      subEl.textContent = 'Perizinan Keluar Area • Karyawan 2';
      photoUrl = typeof window.getEmployeePhotoUrl === 'function' ? window.getEmployeePhotoUrl('PK-2024-8842') : '/img/avatars/arthur.svg';
      initials = 'AM';
      avatarEl.style.background = '#ccfbf1';
      avatarEl.style.borderColor = '#99f6e4';
      avatarEl.title = 'Arthur Morgan (Karyawan 2) — Klik untuk ganti peran';
    } else if (currentMobileRole === 'approver') {
      subEl.textContent = 'Perizinan Keluar Area • Atasan 1';
      photoUrl = typeof window.getEmployeePhotoUrl === 'function' ? window.getEmployeePhotoUrl('PK-2015-1002') : '/img/avatars/hendra.svg';
      initials = 'HG';
      avatarEl.style.background = '#fef3c7';
      avatarEl.style.borderColor = '#fde68a';
      avatarEl.title = 'Ir. Hendra Gunawan (Atasan 1) — Klik untuk ganti peran';
    } else if (currentMobileRole === 'approver2') {
      subEl.textContent = 'Perizinan Keluar Area • Atasan 2';
      photoUrl = typeof window.getEmployeePhotoUrl === 'function' ? window.getEmployeePhotoUrl('PK-2012-0845') : '/img/avatars/dewi.svg';
      initials = 'DS';
      avatarEl.style.background = '#e0e7ff';
      avatarEl.style.borderColor = '#c7d2fe';
      avatarEl.title = 'Dewi Sartika (Atasan 2) — Klik untuk ganti peran';
    } else if (currentMobileRole === 'security') {
      subEl.textContent = 'Perizinan Keluar Area • Pos Jaga';
      photoUrl = typeof window.getEmployeePhotoUrl === 'function' ? window.getEmployeePhotoUrl('SEC-2020-042') : '/img/avatars/agus.svg';
      initials = 'SA';
      avatarEl.style.background = '#e0f2fe';
      avatarEl.style.borderColor = '#bae6fd';
      avatarEl.title = 'Sertu Agus (Pos Jaga) — Klik untuk ganti peran';
    }

    avatarEl.innerHTML = `<img src="${photoUrl}" alt="${initials}" style="width: 100%; height: 100%; border-radius: 50%; object-fit: cover; display: block;" onerror="this.onerror=null; if(this.parentElement) this.parentElement.textContent='${initials}';">`;
  }

  function renderBottomNav() {
    const navEl = document.getElementById('mobileBottomNav');
    if (!navEl) return;

    const role = (currentMobileRole === 'karyawan2') ? 'karyawan' : (currentMobileRole === 'approver2' ? 'approver' : currentMobileRole);
    const prevRole = navEl.getAttribute('data-role');
    const itemsCount = (role === 'karyawan') ? '3' : '4';
    navEl.setAttribute('data-items', itemsCount);
    navEl.setAttribute('data-active-tab', currentMobileTab || 'dashboard');

    if (role === 'karyawan') {
      if (prevRole !== 'karyawan' || !document.getElementById('mBottomNavGlider')) {
        navEl.setAttribute('data-role', 'karyawan');
        navEl.innerHTML = `
          <div class="mobile-bottom-nav-glider" id="mBottomNavGlider"></div>
          <div class="mobile-bottom-nav-item ${currentMobileTab === 'dashboard' ? 'active' : ''}" id="mBNavTabDashboard" onclick="window.mobileSwitchTab('dashboard')">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect></svg>
            <span>Dashboard</span>
          </div>
          <div class="mobile-bottom-nav-item ${(currentMobileTab === 'pengajuan' || currentMobileTab === 'form_pengajuan') ? 'active' : ''}" id="mBNavTabPengajuan" onclick="window.mobileSwitchTab('pengajuan')">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line></svg>
            <span>Pengajuan</span>
          </div>
          <div class="mobile-bottom-nav-item ${currentMobileTab === 'riwayat' ? 'active' : ''}" id="mBNavTabRiwayat" onclick="window.mobileSwitchTab('riwayat')">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
            <span>Riwayat</span>
          </div>
        `;
      } else {
        const tabDash = document.getElementById('mBNavTabDashboard');
        const tabPeng = document.getElementById('mBNavTabPengajuan');
        const tabRiw = document.getElementById('mBNavTabRiwayat');
        if (tabDash) tabDash.classList.toggle('active', currentMobileTab === 'dashboard');
        if (tabPeng) tabPeng.classList.toggle('active', currentMobileTab === 'pengajuan' || currentMobileTab === 'form_pengajuan');
        if (tabRiw) tabRiw.classList.toggle('active', currentMobileTab === 'riwayat');
      }
    } else if (role === 'approver') {
      const tickets = window.ticketsList || [];
      const pendingCount = tickets.filter(t => {
        const isPending = (t.status === 'Menunggu Persetujuan' || t.status === 'Menunggu Otorisasi Darurat');
        if (!isPending) return false;
        const approverName = (t.approverName || '').toLowerCase();
        if (currentMobileRole === 'approver2') {
          return approverName.includes('dewi');
        } else {
          return approverName.includes('hendra') || (!approverName.includes('dewi'));
        }
      }).length;

      if (prevRole !== 'approver' || !document.getElementById('mBottomNavGlider')) {
        navEl.setAttribute('data-role', 'approver');
        navEl.innerHTML = `
          <div class="mobile-bottom-nav-glider" id="mBottomNavGlider"></div>
          <div class="mobile-bottom-nav-item ${currentMobileTab === 'dashboard' ? 'active' : ''}" id="mBNavTabDashboard" onclick="window.mobileSwitchTab('dashboard')">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect></svg>
            <span>Dashboard</span>
          </div>
          <div class="mobile-bottom-nav-item ${currentMobileTab === 'antrean' ? 'active' : ''}" id="mBNavTabAntrean" onclick="window.mobileSwitchTab('antrean')" style="position:relative;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M9 11l3 3L22 4"></path><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path></svg>
            <span>Antrean</span>
            <span id="mBottomNavBadgePending" class="mobile-nav-badge" style="${pendingCount > 0 ? '' : 'display:none;'}">${pendingCount}</span>
          </div>
          <div class="mobile-bottom-nav-item ${(currentMobileTab === 'pelacakan' || currentMobileTab === 'tim') ? 'active' : ''}" id="mBNavTabTim" onclick="window.mobileSwitchTab('tim')">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
            <span>Pelacakan</span>
          </div>
          <div class="mobile-bottom-nav-item ${currentMobileTab === 'riwayat' ? 'active' : ''}" id="mBNavTabRiwayat" onclick="window.mobileSwitchTab('riwayat')">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
            <span>Riwayat</span>
          </div>
        `;
      } else {
        const tabDash = document.getElementById('mBNavTabDashboard');
        const tabAnt = document.getElementById('mBNavTabAntrean');
        const tabTim = document.getElementById('mBNavTabTim');
        const tabRiw = document.getElementById('mBNavTabRiwayat');
        const badge = document.getElementById('mBottomNavBadgePending');
        if (tabDash) tabDash.classList.toggle('active', currentMobileTab === 'dashboard');
        if (tabAnt) tabAnt.classList.toggle('active', currentMobileTab === 'antrean');
        if (tabTim) tabTim.classList.toggle('active', currentMobileTab === 'pelacakan' || currentMobileTab === 'tim');
        if (tabRiw) tabRiw.classList.toggle('active', currentMobileTab === 'riwayat');
        if (badge) {
          badge.textContent = pendingCount;
          badge.style.display = pendingCount > 0 ? '' : 'none';
        }
      }
    } else if (role === 'security') {
      if (prevRole !== 'security' || !document.getElementById('mBottomNavGlider')) {
        navEl.setAttribute('data-role', 'security');
        navEl.innerHTML = `
          <div class="mobile-bottom-nav-glider" id="mBottomNavGlider"></div>
          <div class="mobile-bottom-nav-item ${currentMobileTab === 'dashboard' ? 'active' : ''}" id="mBNavTabDashboard" onclick="window.mobileSwitchTab('dashboard')">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect></svg>
            <span>Dashboard</span>
          </div>
          <div class="mobile-bottom-nav-item ${currentMobileTab === 'scanner' ? 'active' : ''}" id="mBNavTabScanner" onclick="window.mobileSwitchTab('scanner')">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><line x1="8" y1="12" x2="16" y2="12"></line><line x1="12" y1="8" x2="12" y2="16"></line></svg>
            <span>Pindai</span>
          </div>
          <div class="mobile-bottom-nav-item ${currentMobileTab === 'pelacakan' ? 'active' : ''}" id="mBNavTabPelacakan" onclick="window.mobileSwitchTab('pelacakan')">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
            <span>Pelacakan</span>
          </div>
          <div class="mobile-bottom-nav-item ${currentMobileTab === 'riwayat' ? 'active' : ''}" id="mBNavTabRiwayat" onclick="window.mobileSwitchTab('riwayat')">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
            <span>Riwayat</span>
          </div>
        `;
      } else {
        const tabDash = document.getElementById('mBNavTabDashboard');
        const tabScan = document.getElementById('mBNavTabScanner');
        const tabPel = document.getElementById('mBNavTabPelacakan');
        const tabRiw = document.getElementById('mBNavTabRiwayat');
        if (tabDash) tabDash.classList.toggle('active', currentMobileTab === 'dashboard');
        if (tabScan) tabScan.classList.toggle('active', currentMobileTab === 'scanner');
        if (tabPel) tabPel.classList.toggle('active', currentMobileTab === 'pelacakan');
        if (tabRiw) tabRiw.classList.toggle('active', currentMobileTab === 'riwayat');
      }
    }
  }

  function updateFloatingRolePill() {
    const label = document.getElementById('mobileRoleActiveLabel');
    const headerLabel = document.getElementById('mobileRoleHeaderLabel');
    let text = 'Karyawan';
    if (currentMobileRole === 'karyawan') text = 'Karyawan';
    else if (currentMobileRole === 'approver') text = 'Atasan 1';
    else if (currentMobileRole === 'approver2') text = 'Atasan 2';
    else if (currentMobileRole === 'security') text = 'Pos Jaga';
    else if (currentMobileRole === 'admin') text = 'Admin K3';

    if (label) label.textContent = text;
    if (headerLabel) headerLabel.textContent = text;
  }

  // -------------------------------------------------------------------
  // 3. RENDER ACTIVE VIEW (DENGAN PRESERVASI POSISI SCROLL)
  // -------------------------------------------------------------------
  function renderActiveView(options = {}) {
    const container = document.getElementById('mobileMainContent');
    if (!container) return;

    // TINGGI-02 FIX: Sinkronisasi tiket overdue secara real-time pada setiap render view (silent=true)
    if (typeof window.checkOverdueAndExpiredTickets === 'function') {
      try {
        window.checkOverdueAndExpiredTickets(true);
      } catch (e) {
        console.warn('Overdue check error in mobile view:', e);
      }
    }

    const shouldScrollToTop = Boolean(options && options.scrollToTop);
    const savedScrollY = shouldScrollToTop ? 0 : (window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0);

    if (currentMobileTab === 'notifikasi') {
      if (typeof window.renderMobileFullNotifikasiPage === 'function') {
        window.renderMobileFullNotifikasiPage(mobileNotifFilterTab, container);
      }
      renderBottomNav();
      if (shouldScrollToTop) {
        window.scrollTo({ top: 0, behavior: 'instant' });
      } else if (savedScrollY > 0) {
        window.scrollTo({ top: savedScrollY, behavior: 'instant' });
      }
      return;
    }

    if (currentMobileRole === 'karyawan' || currentMobileRole === 'karyawan2') {
      if (typeof window.renderMobileKaryawan === 'function') {
        window.renderMobileKaryawan(container, currentMobileTab);
      }
    } else if (currentMobileRole === 'approver' || currentMobileRole === 'approver2') {
      if (typeof window.renderMobileAtasan === 'function') {
        window.renderMobileAtasan(container, currentMobileTab);
      }
    } else if (currentMobileRole === 'security') {
      if (typeof window.renderMobileSecurity === 'function') {
        window.renderMobileSecurity(container, currentMobileTab);
      }
    } else if (currentMobileRole === 'admin') {
      renderMobileAdmin(container, currentMobileTab);
    }

    renderBottomNav();

    // Pertahankan posisi scroll saat pembaruan data real-time, hanya scroll ke atas saat ganti tab sengaja
    if (shouldScrollToTop) {
      window.scrollTo({ top: 0, behavior: 'instant' });
    } else if (savedScrollY > 0) {
      window.scrollTo({ top: savedScrollY, behavior: 'instant' });
      requestAnimationFrame(() => {
        window.scrollTo({ top: savedScrollY, behavior: 'instant' });
      });
    }
  }

  // -------------------------------------------------------------------
  // 3.1 RENDER MOBILE ADMIN VIEW
  // -------------------------------------------------------------------
  function renderMobileAdmin(container, tab) {
    const accounts = window.KUJANG_ACCOUNTS || [];
    const tickets = window.ticketsList || [];

    if (tab === 'users') {
      const userListHtml = accounts.map(acc => `
        <div class="mobile-card" style="margin-bottom: 10px; padding: 12px 14px;">
          <div style="display: flex; justify-content: space-between; align-items: flex-start;">
            <div style="display: flex; gap: 10px; align-items: center;">
              <div style="width: 38px; height: 38px; border-radius: 8px; background: ${acc.badgeColor}15; color: ${acc.badgeColor}; display: flex; align-items: center; justify-content: center; font-size: 1.25rem;">
                ${acc.avatar}
              </div>
              <div>
                <div style="font-size: 0.825rem; font-weight: 800; color: #0f172a;">${acc.name}</div>
                <div style="font-size: 0.7rem; color: #64748b;">${acc.nip} • ${acc.title}</div>
              </div>
            </div>
            <span class="mobile-badge disetujui" style="background:${acc.badgeColor}15; color:${acc.badgeColor}; font-size: 0.65rem;">
              ${acc.roleLabel.split(' ')[0]}
            </span>
          </div>
          <div style="margin-top: 8px; padding-top: 8px; border-top: 1px solid #f1f5f9; font-size: 0.725rem; color: #475569; display: flex; justify-content: space-between;">
            <span>${acc.department}</span>
            <span style="color: #059669; font-weight: 700;">● Aktif SSO</span>
          </div>
        </div>
      `).join('');

      container.innerHTML = `
        <div class="mobile-page-header">
          <div class="mobile-page-category-tag">Manajemen Akses</div>
          <h1 class="mobile-page-title">Hak Akses & Pengguna</h1>
          <p class="mobile-page-subtitle">Daftar akun berwenang dalam sistem perizinan keluar area PT Pupuk Kujang.</p>
        </div>
        ${userListHtml}
      `;
      return;
    }

    if (tab === 'riwayat') {
      const allEvents = [];
      tickets.forEach(ticket => {
        const logs = ticket.activityLog || ticket.timeline || [];
        logs.forEach(log => {
          const eventName = String((log && (log.event || log.action || log.status || log.title)) || 'Aktivitas');
          allEvents.push({
            ticketId: ticket.id,
            applicantName: ticket.applicantName || 'Karyawan',
            category: ticket.category || 'Izin Keluar',
            event: eventName,
            time: (log && (log.time || log.timestamp)) || '',
            by: (log && (log.by || log.actor)) || 'Sistem',
            desc: (log && (log.desc || log.note)) || ''
          });
        });
      });

      const recentEvents = allEvents.reverse();

      const eventsHtml = recentEvents.length === 0 ? `
        <div style="font-size: 0.8rem; color: #64748b; padding: 24px; text-align: center;">Belum ada aktivitas otorisasi tercatat.</div>
      ` : recentEvents.map(evt => {
        let icon = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink:0;vertical-align:middle;"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path></svg>';
        let bg = '#f1f5f9';
        let color = '#475569';
        const eStr = evt.event.toLowerCase();
        if (eStr.includes('disetujui')) {
          icon = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink:0;vertical-align:middle;"><polyline points="20 6 9 17 4 12"></polyline></svg>'; bg = '#ecfdf5'; color = '#059669';
        } else if (eStr.includes('tolak')) {
          icon = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink:0;vertical-align:middle;"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>'; bg = '#fef2f2'; color = '#dc2626';
        } else if (eStr.includes('scan out')) {
          icon = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink:0;vertical-align:middle;"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg>'; bg = '#e0f2fe'; color = '#0284c7';
        } else if (eStr.includes('tap in') || eStr.includes('selesai')) {
          icon = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink:0;vertical-align:middle;"><polyline points="20 6 9 17 4 12"></polyline></svg>'; bg = '#dcfce7'; color = '#15803d';
        } else if (eStr.includes('terlambat')) {
          icon = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink:0;vertical-align:middle;"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>'; bg = '#fffbeb'; color = '#b45309';
        } else if (eStr.includes('darurat')) {
          icon = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink:0;vertical-align:middle;"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>'; bg = '#fee2e2'; color = '#b91c1c';
        }

        return `
          <div style="display: flex; gap: 10px; align-items: flex-start; margin-bottom: 12px; padding-bottom: 10px; border-bottom: 1px solid #f1f5f9;">
            <div style="background:${bg}; color:${color}; border-radius:50%; width:30px; height:30px; min-width:30px; min-height:30px; display:flex; align-items:center; justify-content:center; font-size:0.85rem; font-weight:800; flex-shrink:0;">${icon}</div>
            <div style="flex:1; min-width:0;">
              <div style="display: flex; justify-content: space-between; align-items: baseline; gap: 6px; flex-wrap: wrap;">
                <span style="font-size: 0.775rem; font-weight: 800; color: #0f172a;">${evt.event}</span>
                <span style="font-size: 0.65rem; color: #94a3b8; font-family: monospace;">${evt.time}</span>
              </div>
              <div style="font-size: 0.725rem; font-weight: 700; color: #334155; margin-top: 1px;">
                ${evt.applicantName} <span style="font-family: monospace; color: #64748b; font-size: 0.7rem;">(${evt.ticketId})</span>
              </div>
              <div style="font-size: 0.675rem; color: #64748b; margin-top: 2px; line-height: 1.35;">
                <span style="font-weight: 600; color: #475569;">${evt.by}:</span> ${evt.desc}
              </div>
            </div>
          </div>
        `;
      }).join('');

      container.innerHTML = `
        <div class="mobile-page-header">
          <div class="mobile-page-category-tag">Keamanan Sistem</div>
          <h1 class="mobile-page-title">Audit Trail & Log Akses</h1>
          <p class="mobile-page-subtitle">Catatan rekam jejak aktivitas otorisasi dan gerbang pabrik.</p>
        </div>

        <div class="mobile-card" style="padding: 14px;">
          ${eventsHtml}
        </div>
      `;
      return;
    }

    // Default: Dashboard Admin
    container.innerHTML = `
      <!-- Greeting Card Admin -->
      <div class="mobile-greeting-card" style="background: linear-gradient(135deg, #4c1d95 0%, #312e81 100%);">
        <div class="mobile-badge-corp" style="background: rgba(255,255,255,0.15); border-color: rgba(255,255,255,0.25);">
          PT PUPUK KUJANG • K3 & PENGAMANAN
        </div>
        <div class="mobile-greeting-name" style="margin-top: 8px;">
          Bambang Sutrisno, S.T.
        </div>
        <div class="mobile-greeting-role">
          Supervisi Pengamanan & K3 • Super Administrator
        </div>
        <div style="display: flex; gap: 8px; margin-top: 14px;">
          <div style="background: rgba(255,255,255,0.15); padding: 6px 12px; border-radius: 8px; font-size: 0.7rem; color: #ede9fe; font-weight: 700;">
            Kebijakan: No Approval, No Exit
          </div>
        </div>
      </div>

      <!-- Quick Metrics Grid -->
      <div class="mobile-grid-stats">
        <div class="mobile-stat-card">
          <div class="mobile-stat-label">Total Akun SAKTI</div>
          <div class="mobile-stat-value" style="color: #7c3aed;">${accounts.length}</div>
          <div class="mobile-stat-desc">5 Aktor Terdaftar</div>
        </div>
        <div class="mobile-stat-card">
          <div class="mobile-stat-label">Total Pengajuan</div>
          <div class="mobile-stat-value" style="color: #059669;">${tickets.length}</div>
          <div class="mobile-stat-desc">Bulan Berjalan</div>
        </div>
        <div class="mobile-stat-card">
          <div class="mobile-stat-label">Status Gerbang</div>
          <div class="mobile-stat-value" style="color: #0284c7;">Online</div>
          <div class="mobile-stat-desc">Pos 1, 2, & Pos 3</div>
        </div>
        <div class="mobile-stat-card">
          <div class="mobile-stat-label">Keamanan Sistem</div>
          <div class="mobile-stat-value" style="color: #10b981;">100%</div>
          <div class="mobile-stat-desc">Enkripsi SHA-256</div>
        </div>
      </div>

      <!-- Section Actions -->
      <div class="mobile-card" style="margin-top: 12px; padding: 14px;">
        <div style="font-size: 0.85rem; font-weight: 800; color: #0f172a; margin-bottom: 10px;">
          Pusat Kontrol Akses & Sistem
        </div>
        <div style="display: flex; flex-direction: column; gap: 8px;">
          <button type="button" class="mobile-btn-primary" style="background:#7c3aed; border-color:#7c3aed;" onclick="window.mobileSwitchTab('users')">
            Lihat & Kelola Hak Akses Pengguna
          </button>
          <button type="button" class="mobile-btn-secondary" onclick="window.mobileSwitchTab('riwayat')">
            Buka Log Audit & Rekam Jejak
          </button>
        </div>
      </div>
    `;
  }

  // -------------------------------------------------------------------
  // 4. GLOBAL SWITCHERS & ROUTING
  // -------------------------------------------------------------------
  window.mobileSwitchTab = function (tab, subParam) {
    // SEDANG-02 FIX: Hentikan kamera scanner saat berpindah dari tab scanner pos jaga
    if (currentMobileRole === 'security' && currentMobileTab === 'scanner' && tab !== 'scanner') {
      if (typeof window.mobileStopCameraScanner === 'function') {
        window.mobileStopCameraScanner();
      }
    }

    if (tab === 'beranda') tab = 'dashboard';
    if (tab === 'notifikasi') {
      if (currentMobileTab && currentMobileTab !== 'notifikasi') {
        prevMobileTabBeforeNotif = currentMobileTab;
      }
      if (subParam === 'all' || subParam === 'unread') {
        mobileNotifFilterTab = subParam;
      }
      currentMobileTab = 'notifikasi';
      window.currentMobileTab = 'notifikasi';
      renderActiveView({ scrollToTop: true });
      return;
    }
    if ((currentMobileRole === 'approver' || currentMobileRole === 'approver2') && tab === 'pelacakan') {
      tab = 'tim';
    }
    currentMobileTab = tab;
    window.currentMobileTab = tab;
    try {
      localStorage.setItem('KUJANG_MOBILE_ACTIVE_TAB', tab);
      sessionStorage.setItem('KUJANG_MOBILE_ACTIVE_TAB', tab);
    } catch (e) { }

    // Segera perbarui glider Downbar secara in-place agar animasi slide berjalan halus
    const navEl = document.getElementById('mobileBottomNav');
    if (navEl) {
      navEl.setAttribute('data-active-tab', tab);
      const items = navEl.querySelectorAll('.mobile-bottom-nav-item');
      items.forEach(it => {
        const id = it.id || '';
        let match = false;
        if (id === 'mBNavTabDashboard' && tab === 'dashboard') match = true;
        else if (id === 'mBNavTabPengajuan' && (tab === 'pengajuan' || tab === 'form_pengajuan')) match = true;
        else if (id === 'mBNavTabAntrean' && tab === 'antrean') match = true;
        else if (id === 'mBNavTabScanner' && tab === 'scanner') match = true;
        else if (id === 'mBNavTabTim' && (tab === 'tim' || tab === 'pelacakan')) match = true;
        else if (id === 'mBNavTabPelacakan' && tab === 'pelacakan') match = true;
        else if (id === 'mBNavTabRiwayat' && tab === 'riwayat') match = true;
        it.classList.toggle('active', match);
      });
    }

    renderActiveView({ scrollToTop: true });

    if (subParam) {
      if ((currentMobileRole === 'approver' || currentMobileRole === 'approver2') && tab === 'antrean' && typeof window.mobileSwitchAntreanSegment === 'function') {
        window.mobileSwitchAntreanSegment(subParam);
      } else if (currentMobileRole === 'security' && tab === 'pelacakan' && typeof window.mobileSwitchPelacakanFilter === 'function') {
        window.mobileSwitchPelacakanFilter(subParam);
      }
    }
  };

  window.closeMobileFullNotifikasiPage = function () {
    const backTab = (prevMobileTabBeforeNotif && prevMobileTabBeforeNotif !== 'notifikasi') ? prevMobileTabBeforeNotif : 'dashboard';
    window.mobileSwitchTab(backTab);
  };

  window.mobileSwitchRole = function (role) {
    if (typeof window.resetAllDinasUploadState === 'function') {
      window.resetAllDinasUploadState();
    }
    // TINGGI-05 FIX: Cegah pergantian ke akun yang telah dicabut atau dinonaktifkan
    let deletedUsers = [];
    try {
      deletedUsers = JSON.parse(localStorage.getItem('KUJANG_DELETED_USERS') || '[]');
    } catch (e) {
      deletedUsers = [];
    }
    const delNips = new Set(deletedUsers.map(d => (d.nip || '').trim().toLowerCase()));
    const delNames = new Set(deletedUsers.map(d => (d.name || '').trim().toLowerCase()));

    // Pastikan scanner berhenti saat berpindah peran
    if (typeof window.mobileStopCameraScanner === 'function') {
      window.mobileStopCameraScanner();
    }

    // Sinkronisasikan currentUser sesuai peran baru agar konsisten di seluruh master data
    const allUsers = (typeof window.loadUsers === 'function' ? window.loadUsers() : window.MOCK_USERS) || [];
    let targetUser = null;
    if (role === 'karyawan') {
      targetUser = allUsers.find(u => u.nip === 'PK-2024-8841' && !delNips.has('pk-2024-8841')) ||
        allUsers.find(u => (u.roleKey === 'karyawan' || u.role === 'Karyawan') && u.nip !== 'PK-2024-8842' && !delNips.has((u.nip || '').toLowerCase()));
      if (targetUser) {
        window.activeEmployeeUser = null;
        try { localStorage.removeItem('KUJANG_ACTIVE_EMP_NIP'); } catch (e) { }
      }
    } else if (role === 'karyawan2') {
      targetUser = allUsers.find(u => u.nip === 'PK-2024-8842' && !delNips.has('pk-2024-8842')) ||
        allUsers.find(u => u.roleKey === 'karyawan2' && !delNips.has((u.nip || '').toLowerCase()));
      if (targetUser) {
        window.activeEmployeeUser = targetUser;
        try { localStorage.setItem('KUJANG_ACTIVE_EMP_NIP', targetUser.nip); } catch (e) { }
      }
    } else if (role === 'approver') {
      targetUser = allUsers.find(u => u.roleKey === 'approver' && u.status === 'Aktif' && !delNips.has((u.nip || '').toLowerCase())) ||
        allUsers.find(u => u.roleKey === 'approver' && !delNips.has((u.nip || '').toLowerCase()));
      if (targetUser) {
        window.activeApproverUser = targetUser;
        try { localStorage.setItem('KUJANG_ACTIVE_APPR_NIP', targetUser.nip); } catch (e) { }
      }
    } else if (role === 'approver2') {
      targetUser = allUsers.find(u => u.roleKey === 'approver2' && u.status === 'Aktif' && !delNips.has((u.nip || '').toLowerCase())) ||
        allUsers.find(u => u.roleKey === 'approver2' && !delNips.has((u.nip || '').toLowerCase()));
      if (targetUser) {
        window.activeApproverUser = targetUser;
        try { localStorage.setItem('KUJANG_ACTIVE_APPR_NIP', targetUser.nip); } catch (e) { }
      }
    } else if (role === 'security') {
      targetUser = allUsers.find(u => u.nip === 'SEC-2018-042' && !delNips.has('sec-2018-042')) ||
        allUsers.find(u => (u.roleKey === 'security' || (u.role && u.role.includes('Pengamanan'))) && !delNips.has((u.nip || '').toLowerCase()));
    }

    if (!targetUser) {
      const isDel = deletedUsers.find(d => d.role === role || d.roleKey === role);
      const delName = isDel ? isDel.name : role;
      if (typeof window.openNoticeModal === 'function') {
        window.openNoticeModal({
          title: 'Hak Akses Anda Telah Dihapus',
          message: `Akun <strong>${delName}</strong> telah <strong>DIHAPUS</strong> oleh Administrator dari sistem PT Pupuk Kujang.<br><br>Akun ini tidak lagi memiliki hak akses dan tidak dapat digunakan untuk masuk ke dalam sistem.`,
          buttonText: 'Batal'
        });
      } else if (typeof window.showToast === 'function') {
        window.showToast('Akun ini telah dinonaktifkan atau dihapus dari sistem.', 'danger');
      }
      return;
    }

    if (targetUser.status === 'Dicabut' || targetUser.status === 'Nonaktif') {
      if (typeof window.openNoticeModal === 'function') {
        window.openNoticeModal({
          title: 'Hak Akses Anda Telah Dicabut',
          message: `Hak akses untuk akun <strong>${targetUser.name}</strong> telah <strong>DICABUT</strong> oleh Administrator.<br><br>Anda <strong>TIDAK DAPAT MASUK</strong> ke akun ini sebelum hak akses diaktifkan kembali di Direktori Admin.`,
          buttonText: 'Batal'
        });
      }
      return;
    }

    if (typeof window.setKujangCurrentUser === 'function') {
      window.setKujangCurrentUser(targetUser);
    }

    currentMobileRole = role;
    window.currentMobileRole = currentMobileRole;
    currentMobileTab = 'dashboard';
    try {
      localStorage.setItem('KUJANG_MOBILE_ACTIVE_ROLE', role);
      sessionStorage.setItem('KUJANG_MOBILE_ACTIVE_ROLE', role);
      localStorage.setItem('KUJANG_MOBILE_ACTIVE_TAB', 'dashboard');
      sessionStorage.setItem('KUJANG_MOBILE_ACTIVE_TAB', 'dashboard');
    } catch (e) { }

    window.currentActor = role;

    // Sinkronkan peran aktif di tingkat sistem dengan targetUser yang persis
    if (typeof window.switchRole === 'function') {
      window.switchRole(role, targetUser);
    }

    if (typeof window.setKujangCurrentUser === 'function') {
      window.setKujangCurrentUser(targetUser);
    }
    currentMobileRole = role;
    window.currentMobileRole = currentMobileRole;
    window.currentActor = role;

    window.closeMobileRoleSheet();
    renderMobileShell();
    renderActiveView();

    const roleDisplayName = targetUser.name ? `${targetUser.role || targetUser.title || role} (${targetUser.name})` : role;
    if (typeof window.showToast === 'function') {
      window.showToast(`Beralih ke tampilan: ${roleDisplayName}`, 'info');
    }
  };

  // Synchronize Mobile when Desktop or Auth changes role
  window.syncMobileRole = function (role) {
    if (['karyawan', 'karyawan2', 'approver', 'approver2', 'security'].includes(role)) {
      currentMobileRole = role;
    } else {
      currentMobileRole = 'karyawan';
    }
    window.currentMobileRole = currentMobileRole;
    try {
      localStorage.setItem('KUJANG_MOBILE_ACTIVE_ROLE', currentMobileRole);
      sessionStorage.setItem('KUJANG_MOBILE_ACTIVE_ROLE', currentMobileRole);
    } catch (e) { }

    const savedTab = sessionStorage.getItem('KUJANG_MOBILE_ACTIVE_TAB') || localStorage.getItem('KUJANG_MOBILE_ACTIVE_TAB');
    if (savedTab) {
      if ((currentMobileRole === 'approver' || currentMobileRole === 'approver2')) {
        currentMobileTab = (savedTab === 'pelacakan') ? 'tim' : savedTab;
      } else {
        currentMobileTab = savedTab;
      }
    } else {
      currentMobileTab = 'dashboard';
    }
    window.currentMobileTab = currentMobileTab;
    renderMobileShell();
    renderActiveView();
  };

  window.openMobileRoleSheet = function () {
    const sheet = document.getElementById('mobileRoleSheet');
    const backdrop = document.getElementById('mobileModalBackdrop');
    if (sheet) sheet.classList.add('open');
    if (backdrop) backdrop.classList.add('open');
  };

  window.closeMobileRoleSheet = function () {
    const sheet = document.getElementById('mobileRoleSheet');
    const backdrop = document.getElementById('mobileModalBackdrop');
    if (sheet && sheet.classList.contains('open')) {
      sheet.classList.add('closing');
      sheet.classList.remove('open');
    }
    if (backdrop && backdrop.classList.contains('open')) {
      backdrop.classList.add('closing');
      backdrop.classList.remove('open');
    }
    setTimeout(() => {
      if (sheet) sheet.classList.remove('closing');
      if (backdrop) backdrop.classList.remove('closing');
    }, 280);
  };

  window.mobileCloseSheet = function () {
    if (typeof window.stopQrScanOutWatcher === 'function') {
      window.stopQrScanOutWatcher();
    }
    window.currentOpenedMobileQrTicketId = null;

    const wasFromNotif = Boolean(window._openedFromNotification);
    const notifTab = window._openedFromNotificationTab || 'all';
    const notifSource = window._openedFromNotificationSource;
    const isMobileEnv = (window.innerWidth <= 768);

    window._openedFromNotification = false;
    window._openedFromNotificationSource = null;
    window._openedFromNotificationTab = null;

    const sheet = document.getElementById('mobileActionSheet');
    const roleSheet = document.getElementById('mobileRoleSheet');
    const backdrop = document.getElementById('mobileModalBackdrop');

    if (sheet && sheet.classList.contains('open')) {
      sheet.classList.add('closing');
      sheet.classList.remove('open');
    }
    if (roleSheet && roleSheet.classList.contains('open')) {
      roleSheet.classList.add('closing');
      roleSheet.classList.remove('open');
    }
    if (backdrop && backdrop.classList.contains('open')) {
      backdrop.classList.add('closing');
      backdrop.classList.remove('open');
    }

    setTimeout(() => {
      if (sheet) {
        sheet.classList.remove('closing');
        sheet.classList.remove('modal-center');
      }
      if (roleSheet) {
        roleSheet.classList.remove('closing');
      }
      if (backdrop) {
        backdrop.classList.remove('closing');
      }
    }, 280);

    try {
      if (history.state && history.state.mobileDetailOpen) {
        history.back();
      }
    } catch (e) { }

    // Jika sedang melihat detail tiket yang dibuka dari halaman notifikasi mobile lengkap, tetap di halaman penuh & perbarui read state
    if (wasFromNotif && (notifSource === 'mobile' || (!notifSource && isMobileEnv))) {
      if (notifTab === 'fullpage') {
        if (currentMobileTab === 'notifikasi' && typeof window.renderMobileFullNotifikasiPage === 'function') {
          setTimeout(() => {
            window.renderMobileFullNotifikasiPage(mobileNotifFilterTab);
          }, 50);
        } else if (typeof window.openMobileFullNotifikasiPage === 'function') {
          setTimeout(() => {
            window.openMobileFullNotifikasiPage(mobileNotifFilterTab || 'all');
          }, 50);
        }
      } else if (notifTab !== 'dropdown' && typeof window.openMobileFullNotifikasiPage === 'function') {
        setTimeout(() => {
          window.openMobileFullNotifikasiPage(notifTab);
        }, 50);
      }
    }
  };

  // Interceptor: jika openTicketDetail dipanggil pada mode mobile, selalu arahkan ke detail per-aktor native mobile
  const _origOpenTicketDetail = window.openTicketDetail;
  window.openTicketDetail = function (ticketId, mode, options) {
    const isMobile = (window.innerWidth <= 768);
    if (isMobile) {
      const activeRole = window.currentMobileRole || window.currentActor;
      if (activeRole === 'approver' || activeRole === 'approver2') {
        if (typeof window.mobileOpenAtasanDetailModal === 'function') {
          window.mobileOpenAtasanDetailModal(ticketId);
          return;
        }
      } else if (activeRole === 'security') {
        if (typeof window.mobileSecurityInspectTicket === 'function') {
          window.mobileSecurityInspectTicket(ticketId);
          return;
        }
      } else {
        if (typeof window.mobileOpenTicketDetail === 'function') {
          window.mobileOpenTicketDetail(ticketId);
          return;
        }
      }
    }
    if (typeof _origOpenTicketDetail === 'function') {
      return _origOpenTicketDetail.apply(this, arguments);
    }
  };


  // -------------------------------------------------------------------
  // 5. AVATAR MENU & LOG OUT TO SAKTI (PEKERJAAN B)
  // -------------------------------------------------------------------
  window.openMobileAvatarMenu = function () {
    const sheet = document.getElementById('mobileActionSheet');
    const backdrop = document.getElementById('mobileModalBackdrop');
    if (!sheet || !backdrop) return;

    const user = (typeof window.getKujangCurrentUser === 'function' ? window.getKujangCurrentUser() : null) || {};

    const actorProfiles = {
      karyawan: {
        name: 'Budi Pratama, S.T.',
        nip: 'PK-2024-8841',
        roleLabel: 'Karyawan Pemohon',
        dept: 'Departemen Rekayasa & Pemeliharaan',
        initials: 'BP',
        photoUrl: 'img/avatars/budi.svg',
        avatarBg: 'linear-gradient(135deg, #059669 0%, #0d9488 100%)'
      },
      karyawan2: {
        name: 'Arthur Morgan, S.Tr.T.',
        nip: 'PK-2024-8842',
        roleLabel: 'Karyawan Pemohon 2',
        dept: 'Departemen Rekayasa & Pemeliharaan',
        initials: 'AM',
        photoUrl: 'img/avatars/arthur.svg',
        avatarBg: 'linear-gradient(135deg, #0d9488 0%, #059669 100%)'
      },
      approver: {
        name: (window.activeApproverUser && window.activeApproverUser.name) || (window.ACTORS && window.ACTORS.approver && window.ACTORS.approver.name) || 'Dr. Ahmad Subagja, M.M.',
        nip: (window.activeApproverUser && window.activeApproverUser.nip) || (window.ACTORS && window.ACTORS.approver && window.ACTORS.approver.nip) || 'PK-2012-0543',
        roleLabel: 'Atasan 1 (Manager)',
        dept: (window.activeApproverUser && window.activeApproverUser.department) || (window.ACTORS && window.ACTORS.approver && window.ACTORS.approver.department) || 'Departemen Produksi Amonia-1A',
        initials: 'AS',
        photoUrl: 'img/avatars/default.svg',
        avatarBg: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)'
      },
      approver2: {
        name: 'Dewi Sartika, S.T., M.M.',
        nip: 'PK-2012-0845',
        roleLabel: 'Atasan 2 (Supervisor Operasional Lapangan)',
        dept: 'Departemen Rekayasa & Pemeliharaan',
        initials: 'DS',
        photoUrl: 'img/avatars/dewi.svg',
        avatarBg: 'linear-gradient(135deg, #4f46e5 0%, #4338ca 100%)'
      },
      security: {
        name: 'Sertu Agus',
        nip: 'SEC-2018-042',
        roleLabel: 'Petugas Pengamanan (Pos 1 Gerbang Utama)',
        dept: 'Departemen TI & Pengamanan Pabrik',
        initials: 'SA',
        photoUrl: 'img/avatars/agus.svg',
        avatarBg: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)'
      }
    };

    const isSameRole = (user && user.role === currentMobileRole);
    const defaultProfile = actorProfiles[currentMobileRole] || actorProfiles.karyawan;
    const profile = {
      name: (isSameRole && user.name) ? user.name : defaultProfile.name,
      nip: (isSameRole && user.nip) ? user.nip : defaultProfile.nip,
      roleLabel: defaultProfile.roleLabel,
      dept: (isSameRole && user.department) ? user.department : defaultProfile.dept,
      initials: defaultProfile.initials,
      photoUrl: defaultProfile.photoUrl || 'img/avatars/default.svg',
      avatarBg: defaultProfile.avatarBg
    };

    window.mobileToggleProfileTheme = function (btn) {
      if (typeof window.toggleDarkMode === 'function') {
        window.toggleDarkMode();
      }
      const isD = document.body.classList.contains('theme-dark');
      const targetBtn = btn || document.getElementById('mProfileThemeToggleBtn');
      if (targetBtn) {
        targetBtn.innerHTML = isD
          ? '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink:0;vertical-align:middle;"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2"></path><path d="M12 20v2"></path><path d="m4.93 4.93 1.41 1.41"></path><path d="m17.66 17.66 1.41 1.41"></path><path d="M2 12h2"></path><path d="M20 12h2"></path><path d="m6.34 17.66-1.41 1.41"></path><path d="m19.07 4.93-1.41 1.41"></path></svg>'
          : '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink:0;vertical-align:middle;"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"></path></svg>';
        targetBtn.setAttribute('title', isD ? 'Ubah ke Mode Terang' : 'Ubah ke Mode Gelap');
      }
    };

    sheet.innerHTML = `
      <div class="mobile-sheet-handle-bar"></div>
      <div class="mobile-sheet-header">
        <div>
          <h3 class="mobile-sheet-title" style="font-size: 1.05rem; font-weight: 800;">Menu Akun Pengguna</h3>
          <p style="font-size: 0.725rem; color: #64748b; margin: 1px 0 0 0;">Portal SAKTI • PT Pupuk Kujang</p>
        </div>
        <button type="button" class="mobile-sheet-close" aria-label="Tutup Menu Akun" onclick="window.mobileCloseSheet()">✕</button>
      </div>

      <div class="mobile-sheet-body" style="padding-top: 10px;">
        <!-- User Info Card -->
        <div class="mobile-avatar-sheet-card">
          <div class="mobile-avatar-sheet-circle" style="background: ${profile.avatarBg}; overflow: hidden; padding: 0;">
            <img src="${profile.photoUrl}" alt="${profile.initials}" style="width: 100%; height: 100%; border-radius: 50%; object-fit: cover; display: block;" onerror="this.onerror=null; if(this.parentElement) this.parentElement.textContent='${profile.initials}';">
          </div>
          <div style="flex: 1; min-width: 0;">
            <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px;">
              <div class="mobile-avatar-sheet-name" style="font-size: 0.925rem; font-weight: 800; line-height: 1.25; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: 1;">
                ${profile.name}
              </div>
              <button type="button" class="mobile-profile-theme-btn" id="mProfileThemeToggleBtn" onclick="window.mobileToggleProfileTheme(this)" aria-label="Ubah Mode Malam" title="${document.body.classList.contains('theme-dark') ? 'Ubah ke Mode Terang' : 'Ubah ke Mode Gelap'}" style="flex-shrink: 0; width: 32px; height: 32px; border-radius: 8px; border: 1px solid var(--border-color, #cbd5e1); background: var(--card-bg, #ffffff); display: inline-flex; align-items: center; justify-content: center; font-size: 1rem; cursor: pointer; transition: all 0.2s ease;">
                ${document.body.classList.contains('theme-dark') ? '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink:0;vertical-align:middle;"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2"></path><path d="M12 20v2"></path><path d="m4.93 4.93 1.41 1.41"></path><path d="m17.66 17.66 1.41 1.41"></path><path d="M2 12h2"></path><path d="M20 12h2"></path><path d="m6.34 17.66-1.41 1.41"></path><path d="m19.07 4.93-1.41 1.41"></path></svg>' : '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink:0;vertical-align:middle;"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"></path></svg>'}
              </button>
            </div>
            <div style="font-size: 0.75rem; color: #059669; font-weight: 700; margin-top: 2px;">
              ${profile.roleLabel}
            </div>
            <div style="font-size: 0.7rem; color: #64748b; font-family: monospace; margin-top: 2px;">
              NIP: ${profile.nip}
            </div>
            <div style="font-size: 0.675rem; color: #94a3b8; margin-top: 2px;">
              ${profile.dept}
            </div>
          </div>
        </div>

        <div class="mobile-sheet-info-box" style="font-size: 0.725rem; margin-bottom: 14px; line-height: 1.4; border-radius: 8px; padding: 10px;">
          Sesi aktif Anda terotentikasi melalui <strong>Portal SAKTI Kujang ID</strong>. Untuk mengakhiri sesi kerja dan kembali ke layar login, gunakan tombol keluar di bawah.
        </div>

        <div style="border-top: 1px solid #f1f5f9; padding-top: 12px; display: flex; flex-direction: column; gap: 8px;">
          <!-- Logout Button (Pekerjaan B) -->
          <button type="button" class="mobile-btn-logout-item" onclick="window.openMobileLogoutConfirm('${profile.name.replace(/'/g, "\\'")}')" aria-label="Keluar dari akun SAKTI">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
              <polyline points="16 17 21 12 16 7"></polyline>
              <line x1="21" y1="12" x2="9" y2="12"></line>
            </svg>
            <span>Keluar ke Portal SAKTI</span>
          </button>
        </div>
      </div>
    `;

    backdrop.classList.add('open');
    sheet.classList.add('open');
  };

  window.openMobileLogoutConfirm = function (userName) {
    const sheet = document.getElementById('mobileActionSheet');
    if (sheet) sheet.classList.remove('open');
    const backdrop = document.getElementById('mobileModalBackdrop');
    if (backdrop) backdrop.classList.remove('open');

    // Check if employee has unsent form draft
    let hasUnsentDraft = false;
    if (currentMobileRole === 'karyawan') {
      const dest = document.getElementById('mFormDestination')?.value;
      const reason = document.getElementById('mFormReason')?.value;
      if ((dest && dest.trim()) || (reason && reason.trim())) {
        hasUnsentDraft = true;
      }
    }

    const modalHtml = `
      <div id="mobileLogoutConfirmModal" class="mobile-modal-overlay open" style="display: flex; align-items: center; justify-content: center; z-index: 10060; position: fixed; inset: 0; background: rgba(15, 23, 42, 0.55); backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px); padding: 20px;" onclick="if(event.target === this) window.closeMobileLogoutConfirm();">
        <div class="mobile-confirm-dialog-card" style="background: #ffffff !important; border: 1px solid #e2e8f0; border-radius: 20px; width: 100%; max-width: 330px; padding: 24px 20px 20px 20px; box-shadow: 0 20px 40px -10px rgba(0,0,0,0.25); animation: mobileModalFadeIn 0.2s ease-out; text-align: center; color: #0f172a; position: relative; z-index: 10061;" onclick="event.stopPropagation();">
          <div style="width: 52px; height: 52px; border-radius: 50%; background: #fee2e2; color: #dc2626; display: inline-flex; align-items: center; justify-content: center; margin-bottom: 14px;">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
              <polyline points="16 17 21 12 16 7"></polyline>
              <line x1="21" y1="12" x2="9" y2="12"></line>
            </svg>
          </div>

          <h3 class="mobile-confirm-dialog-title" style="font-size: 1.1rem; font-weight: 800; color: #0f172a; margin: 0 0 8px 0; letter-spacing: -0.01em;">Keluar dari aplikasi?</h3>
          <p style="font-size: 0.8rem; color: #64748b; margin: 0 0 16px 0; line-height: 1.5;">
            Anda akan keluar dari akun <strong style="color: #0f172a;">${userName || 'pengguna'}</strong>. Anda perlu masuk lagi melalui Portal SAKTI untuk memakai aplikasi.
          </p>

          ${hasUnsentDraft ? `
            <div style="background: #fef2f2; border: 1px solid #fecaca; border-radius: 8px; padding: 8px 10px; font-size: 0.725rem; color: #b91c1c; font-weight: 700; margin-bottom: 14px; text-align: left; display: flex; align-items: center; gap: 6px;">
              <span>Perhatian: Data formulir yang belum dikirim akan hilang.</span>
            </div>
          ` : ''}

          <div style="display: flex; gap: 10px; margin-top: 8px;">
            <button type="button" class="mobile-btn-secondary" style="flex: 1; min-height: 44px; border-radius: 12px; font-weight: 700; font-size: 0.85rem; background: #ffffff; border: 1px solid #cbd5e1; color: #334155; cursor: pointer;" onclick="window.closeMobileLogoutConfirm()">
              Batal
            </button>
            <button type="button" id="btnConfirmMobileLogout" class="mobile-btn-danger" style="flex: 1; min-height: 44px; border-radius: 12px; font-weight: 800; font-size: 0.85rem; background: #dc2626; color: #ffffff; border: 1.5px solid #dc2626; box-shadow: 0 2px 8px rgba(220, 38, 38, 0.25); cursor: pointer;" onclick="window.executeMobileLogout()">
              Keluar
            </button>
          </div>
        </div>
      </div>
    `;

    const existing = document.getElementById('mobileLogoutConfirmModal');
    if (existing) existing.remove();

    document.body.insertAdjacentHTML('beforeend', modalHtml);
  };

  window.closeMobileLogoutConfirm = function () {
    const modal = document.getElementById('mobileLogoutConfirmModal');
    if (modal) modal.remove();
    const backdrop = document.getElementById('mobileModalBackdrop');
    if (backdrop) backdrop.classList.remove('open');
  };

  window.executeMobileLogout = function () {
    const btn = document.getElementById('btnConfirmMobileLogout');
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<span>Mohon tunggu...</span>';
      btn.style.opacity = '0.7';
      btn.style.cursor = 'not-allowed';
    }

    // 1. Matikan kamera pemindai mobile Pos Jaga jika aktif
    try {
      if (typeof window.mobileStopCameraScanner === 'function') {
        window.mobileStopCameraScanner();
      }
      if (typeof window.stopCameraScanner === 'function') {
        window.stopCameraScanner();
      }
    } catch (e) { }

    // 2. Hentikan polling notifikasi
    try {
      if (typeof window.stopNotifPolling === 'function') {
        window.stopNotifPolling();
      }
    } catch (e) { }

    // 3. Broadcast logout event ke tab lain melalui storage
    try {
      localStorage.setItem('kujang_logout_event', String(Date.now()));
    } catch (e) { }

    // 4. Tutup dialog dan sheet
    window.closeMobileLogoutConfirm();
    if (typeof window.mobileCloseSheet === 'function') window.mobileCloseSheet();

    // 5. Eksekusi logout sentral Kujang ID
    setTimeout(() => {
      if (typeof window.kujangLogout === 'function') {
        window.kujangLogout();
      } else {
        sessionStorage.clear();
        localStorage.removeItem('kujang_current_user');
        const overlay = document.getElementById('kujangAuthOverlay');
        if (overlay) overlay.style.display = 'flex';
      }
      if (typeof window.showToast === 'function') {
        window.showToast('Anda berhasil keluar dari akun SAKTI.', 'success');
      }
    }, 350);
  };

  // Keyboard shortcut Esc to close logout confirm modal
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        window.closeMobileLogoutConfirm();
      }
    });
  }

  // Support mobile hardware & browser back button to close sheet safely
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('popstate', function () {
      const sheet = document.getElementById('mobileActionSheet');
      const roleSheet = document.getElementById('mobileRoleSheet');
      const backdrop = document.getElementById('mobileModalBackdrop');
      if (sheet && sheet.classList.contains('open')) {
        sheet.classList.remove('open');
        if (backdrop) backdrop.classList.remove('open');
      }
      if (roleSheet && roleSheet.classList.contains('open')) {
        roleSheet.classList.remove('open');
        if (backdrop) backdrop.classList.remove('open');
      }
    });
  }

  // -------------------------------------------------------------------
  // 6. GLOBAL MOBILE HISTORY DELETION (ALL ACTORS)
  // -------------------------------------------------------------------
  const FINISHED_STATUSES_RULE = ['Selesai', 'Selesai (Terlambat)', 'Dibatalkan', 'Ditolak', 'Kedaluwarsa'];

  window.mobileClearRiwayat = function (actor) {
    const role = actor || currentMobileRole;
    let tickets = (typeof window.getTickets === 'function') ? window.getTickets() : (window.ticketsList || []);
    let finishedTickets = [];
    let roleLabel = 'Karyawan';
    let flag = 'deletedByKaryawan';

    const isFinalStatus = (st) => FINISHED_STATUSES_RULE.includes(st) || (typeof st === 'string' && st.startsWith('Selesai'));

    if (role === 'karyawan' || role === 'karyawan2') {
      const myNip = (window.getCurrentEmployeeActor ? window.getCurrentEmployeeActor().nip : null) || (role === 'karyawan2' ? 'PK-2024-8842' : 'PK-2024-8841');
      finishedTickets = tickets.filter(t => {
        const isDelEmp = (typeof window.isTicketDeletedByKaryawan === 'function') ? window.isTicketDeletedByKaryawan(t, myNip) : Boolean(t.deletedByKaryawan);
        const isMyTicket = (t.applicantNip === myNip || (!t.applicantNip && myNip === 'PK-2024-8841') || (Array.isArray(t.members) && t.members.some(m => m.nip === myNip)));
        return !isDelEmp && isMyTicket && isFinalStatus(t.status);
      });
      roleLabel = 'riwayat Karyawan';
      flag = 'deletedByKaryawan';
    } else if (role === 'approver' || role === 'approver2') {
      const activeApp = (typeof window.getActiveApprover === 'function') ? window.getActiveApprover() : null;
      const appNip = (activeApp && activeApp.nip) || (role === 'approver2' ? 'PK-2012-0845' : 'PK-2015-1002');
      const isDewi = (role === 'approver2' || (activeApp && (activeApp.name || '').toLowerCase().includes('dewi')));
      finishedTickets = tickets.filter(t => {
        const isDel = (Array.isArray(t.deletedByApproverNips) && t.deletedByApproverNips.length > 0)
          ? t.deletedByApproverNips.includes(appNip)
          : (isDewi ? (t.deletedByApprover2 || t.deletedByApprover) : (t.deletedByApprover1 || t.deletedByApprover));
        return !isDel && isFinalStatus(t.status);
      });
      roleLabel = 'riwayat Atasan';
      flag = 'deletedByApprover';
    } else if (role === 'security') {
      finishedTickets = tickets.filter(t => !t.deletedBySecurity && isFinalStatus(t.status));
      roleLabel = 'pelacakan Pos Jaga';
      flag = 'deletedBySecurity';
    }

    if (finishedTickets.length === 0) {
      if (typeof window.showToast === 'function') {
        window.showToast('Tidak ada riwayat selesai untuk dihapus.', 'warning');
      } else {
        alert('Tidak ada riwayat selesai untuk dihapus.');
      }
      return;
    }

    const handler = () => {
      window.mobileConfirmBatchDelete(flag, finishedTickets.length);
    };

    // Opsi 1: Tutup lembar detail jika sedang terbuka agar dialog konfirmasi tampil bersih
    if (typeof window.mobileCloseSheet === 'function') {
      window.mobileCloseSheet();
    }

    if (typeof window.openDeleteConfirmModal === 'function') {
      window.openDeleteConfirmModal({
        title: 'Hapus Semua Riwayat',
        message: `Hapus <strong>${finishedTickets.length} tiket</strong> riwayat selesai dari daftar tampilan Anda?`,
        confirmText: 'Hapus',
        onConfirm: handler
      });
      return;
    }

    window.mobileToggleProfileTheme = function (btn) {
      if (typeof window.toggleDarkMode === 'function') {
        window.toggleDarkMode();
      }
      const isD = document.body.classList.contains('theme-dark');
      const targetBtn = btn || document.getElementById('mProfileThemeToggleBtn');
      if (targetBtn) {
        targetBtn.innerHTML = isD
          ? '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink:0;vertical-align:middle;"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2"></path><path d="M12 20v2"></path><path d="m4.93 4.93 1.41 1.41"></path><path d="m17.66 17.66 1.41 1.41"></path><path d="M2 12h2"></path><path d="M20 12h2"></path><path d="m6.34 17.66-1.41 1.41"></path><path d="m19.07 4.93-1.41 1.41"></path></svg>'
          : '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink:0;vertical-align:middle;"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"></path></svg>';
        targetBtn.setAttribute('title', isD ? 'Ubah ke Mode Terang' : 'Ubah ke Mode Gelap');
      }
    };

    sheet.innerHTML = `
      <div class="mobile-sheet-handle-bar"></div>
      <div class="mobile-sheet-header" style="border-bottom: 1px solid #f1f5f9; padding: 14px 18px 10px 18px; display: flex; justify-content: space-between; align-items: center;">
        <div style="display: flex; align-items: center; gap: 8px;">
          <div style="width: 32px; height: 32px; border-radius: 8px; background: #fee2e2; display: flex; align-items: center; justify-content: center; color: #dc2626;">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" clip-rule="evenodd" d="M8.5 2C7.4 2 6.5 2.9 6.5 4V4.5H3.5C2.67 4.5 2 5.17 2 6C2 6.83 2.67 7.5 3.5 7.5H4.5V17.5C4.5 20 6.5 22 9 22H15C17.5 22 19.5 20 19.5 17.5V7.5H20.5C21.33 7.5 22 6.83 22 6C22 5.17 21.33 4.5 20.5 4.5H17.5V4C17.5 2.9 16.6 2 15.5 2H8.5ZM7 7.5V17.5C7 18.6 7.9 19.5 9 19.5H15C16.1 19.5 17 18.6 17 17.5V7.5H7ZM9.75 10C10.44 10 11 10.56 11 11.25V15.75C11 16.44 10.44 17 9.75 17C9.06 17 8.5 16.44 8.5 15.75V11.25C8.5 10.56 9.06 10 9.75 10ZM14.25 10C14.94 10 15.5 10.56 15.5 11.25V15.75C15.5 16.44 14.94 17 14.25 17C13.56 17 13 16.44 13 15.75V11.25C13 10.56 13.56 10 14.25 10Z"/></svg>
          </div>
          <h3 style="font-size: 1rem; font-weight: 800; color: #0f172a; margin: 0;">Konfirmasi Hapus Riwayat</h3>
        </div>
        <button type="button" class="mobile-sheet-close" style="width: 44px; height: 44px; min-width: 44px; min-height: 44px; display: inline-flex; align-items: center; justify-content: center; background: #f1f5f9; border: none; border-radius: 50%; font-size: 1.1rem; color: #64748b; cursor: pointer; padding: 0;" onclick="window.mobileCloseSheet()">✕</button>
      </div>
      <div class="mobile-sheet-body" style="padding: 16px 18px 24px 18px;">
        <p style="font-size: 0.85rem; color: #1e293b; line-height: 1.5; margin: 0 0 14px 0;">
          Hapus <strong>${finishedTickets.length} tiket</strong> riwayat selesai dari daftar tampilan Anda?
        </p>
       
        <div style="display: flex; gap: 10px; align-items: center; justify-content: flex-end;">
          <button type="button" class="mobile-btn-secondary" style="flex: 0 0 auto; min-width: 84px; min-height: 38px; padding: 0 16px; font-weight: 700; border-radius: 8px; font-size: 0.825rem;" onclick="window.mobileCloseSheet()">Batal</button>
          <button type="button" style="flex: 0 0 auto; min-width: 84px; min-height: 38px; padding: 0 16px; font-weight: 700; background: #dc2626; color: #ffffff; border: 1.5px solid #dc2626; border-radius: 8px; cursor: pointer; font-size: 0.825rem; box-shadow: 0 2px 6px rgba(220, 38, 38, 0.25);" onclick="window.mobileConfirmBatchDelete('${flag}', ${finishedTickets.length})">Hapus</button>
        </div>
      </div>
    `;

    backdrop.classList.add('open');
    sheet.classList.add('open');
  };

  window.mobileConfirmBatchDelete = function (flag, count) {
    let tickets = (typeof window.getTickets === 'function') ? window.getTickets() : (window.ticketsList || []);
    const isFinalStatus = (st) => FINISHED_STATUSES_RULE.includes(st) || (typeof st === 'string' && st.startsWith('Selesai'));
    const deletedIds = [];
    let apiRole = 'karyawan';
    let actorNip = '';

    if (flag === 'deletedByKaryawan') {
      const myNip = (window.getCurrentEmployeeActor ? window.getCurrentEmployeeActor().nip : null) || 'PK-2024-8841';
      apiRole = 'karyawan';
      actorNip = myNip;
      tickets.forEach(t => {
        const isMyTicket = (t.applicantNip === myNip || (!t.applicantNip && myNip === 'PK-2024-8841') || (Array.isArray(t.members) && t.members.some(m => m.nip === myNip)));
        const isDelEmp = (typeof window.isTicketDeletedByKaryawan === 'function') ? window.isTicketDeletedByKaryawan(t, myNip) : Boolean(t.deletedByKaryawan);
        if (isMyTicket && isFinalStatus(t.status) && !isDelEmp) {
          if (!Array.isArray(t.deletedByKaryawanNips)) t.deletedByKaryawanNips = [];
          if (myNip && !t.deletedByKaryawanNips.includes(myNip)) t.deletedByKaryawanNips.push(myNip);
          t.deletedByKaryawan = true;
          deletedIds.push(t.id);
        }
      });
    } else if (flag === 'deletedByApprover') {
      const activeApp = (typeof window.getActiveApprover === 'function') ? window.getActiveApprover() : null;
      const isDewi = (currentMobileRole === 'approver2' || (activeApp && (activeApp.name || '').toLowerCase().includes('dewi')));
      const appNip = (activeApp && activeApp.nip) || (isDewi ? 'PK-2012-0845' : 'PK-2015-1002');
      apiRole = isDewi ? 'approver2' : 'approver';
      actorNip = appNip;
      tickets.forEach(t => {
        if (isFinalStatus(t.status)) {
          const isDel = (Array.isArray(t.deletedByApproverNips) && t.deletedByApproverNips.length > 0)
            ? t.deletedByApproverNips.includes(appNip)
            : (isDewi ? (t.deletedByApprover2 || t.deletedByApprover) : (t.deletedByApprover1 || t.deletedByApprover));
          if (!isDel) {
            if (!Array.isArray(t.deletedByApproverNips)) t.deletedByApproverNips = [];
            if (appNip && !t.deletedByApproverNips.includes(appNip)) t.deletedByApproverNips.push(appNip);
            t.deletedByApprover = true;
            if (isDewi) {
              t.deletedByApprover2 = true;
            } else {
              t.deletedByApprover1 = true;
            }
            deletedIds.push(t.id);
          }
        }
      });
    } else if (flag === 'deletedBySecurity') {
      apiRole = 'security';
      actorNip = '';
      tickets.forEach(t => {
        if (isFinalStatus(t.status) && !t.deletedBySecurity) {
          t.deletedBySecurity = true;
          deletedIds.push(t.id);
        }
      });
    }

    const deletedCount = deletedIds.length;
    window.ticketsList = tickets;
    if (typeof window.saveTickets === 'function') {
      window.saveTickets(tickets);
    }
    if (deletedIds.length > 0 && window.SyncEngine && typeof window.SyncEngine.softDeleteTickets === 'function') {
      window.SyncEngine.softDeleteTickets(deletedIds, apiRole, actorNip);
    }
    window.mobileCloseSheet();
    if (typeof window.showToast === 'function') {
      window.showToast(`${deletedCount} riwayat dihapus`, 'info');
    }
    renderActiveView();
  };

  // SINGLE TICKET DELETION (Hapus 1 Riwayat dari Rincian Tiket)
  window.mobileDeleteTicketItem = function (ticketId, actor) {
    let flag = 'deletedByKaryawan';
    if (actor === 'security') {
      flag = 'deletedBySecurity';
    } else if (actor === 'approver' || actor === 'approver2') {
      const isDewi = (window.currentMobileRole === 'approver2' || window.currentActor === 'approver2');
      flag = isDewi ? 'deletedByApprover2' : 'deletedByApprover1';
    }

    const handler = () => {
      window.mobileConfirmSingleDelete(ticketId, flag);
    };

    // Opsi 1: Tutup lembar detail pengajuan terlebih dahulu agar dialog konfirmasi tampil bersih di depan
    if (typeof window.mobileCloseSheet === 'function') {
      window.mobileCloseSheet();
    }

    if (typeof window.openDeleteConfirmModal === 'function') {
      window.openDeleteConfirmModal({
        title: 'Hapus Riwayat',
        message: `Apakah Anda yakin ingin menghapus tiket <strong>${ticketId}</strong> dari daftar riwayat perangkat ini?`,
        confirmText: 'Hapus',
        onConfirm: handler
      });
      return;
    }

    const sheet = document.getElementById('mobileActionSheet');
    const backdrop = document.getElementById('mobileModalBackdrop');
    if (!sheet || !backdrop) return;

    window.mobileToggleProfileTheme = function (btn) {
      if (typeof window.toggleDarkMode === 'function') {
        window.toggleDarkMode();
      }
      const isD = document.body.classList.contains('theme-dark');
      const targetBtn = btn || document.getElementById('mProfileThemeToggleBtn');
      if (targetBtn) {
        targetBtn.innerHTML = isD
          ? '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink:0;vertical-align:middle;"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2"></path><path d="M12 20v2"></path><path d="m4.93 4.93 1.41 1.41"></path><path d="m17.66 17.66 1.41 1.41"></path><path d="M2 12h2"></path><path d="M20 12h2"></path><path d="m6.34 17.66-1.41 1.41"></path><path d="m19.07 4.93-1.41 1.41"></path></svg>'
          : '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink:0;vertical-align:middle;"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"></path></svg>';
        targetBtn.setAttribute('title', isD ? 'Ubah ke Mode Terang' : 'Ubah ke Mode Gelap');
      }
    };

    sheet.innerHTML = `
      <div class="mobile-sheet-handle-bar"></div>
      <div class="mobile-sheet-header" style="border-bottom: 1px solid #f1f5f9; padding: 14px 18px 10px 18px; display: flex; justify-content: space-between; align-items: center;">
        <div style="display: flex; align-items: center; gap: 8px;">
          <div style="width: 32px; height: 32px; border-radius: 8px; background: #fee2e2; display: flex; align-items: center; justify-content: center; color: #dc2626;">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" clip-rule="evenodd" d="M8.5 2C7.4 2 6.5 2.9 6.5 4V4.5H3.5C2.67 4.5 2 5.17 2 6C2 6.83 2.67 7.5 3.5 7.5H4.5V17.5C4.5 20 6.5 22 9 22H15C17.5 22 19.5 20 19.5 17.5V7.5H20.5C21.33 7.5 22 6.83 22 6C22 5.17 21.33 4.5 20.5 4.5H17.5V4C17.5 2.9 16.6 2 15.5 2H8.5ZM7 7.5V17.5C7 18.6 7.9 19.5 9 19.5H15C16.1 19.5 17 18.6 17 17.5V7.5H7ZM9.75 10C10.44 10 11 10.56 11 11.25V15.75C11 16.44 10.44 17 9.75 17C9.06 17 8.5 16.44 8.5 15.75V11.25C8.5 10.56 9.06 10 9.75 10ZM14.25 10C14.94 10 15.5 10.56 15.5 11.25V15.75C15.5 16.44 14.94 17 14.25 17C13.56 17 13 16.44 13 15.75V11.25C13 10.56 13.56 10 14.25 10Z"/></svg>
          </div>
          <h3 style="font-size: 1rem; font-weight: 800; color: #0f172a; margin: 0;">Konfirmasi Hapus Riwayat</h3>
        </div>
        <button type="button" class="mobile-sheet-close" style="width: 44px; height: 44px; min-width: 44px; min-height: 44px; display: inline-flex; align-items: center; justify-content: center; background: #f1f5f9; border: none; border-radius: 50%; font-size: 1.1rem; color: #64748b; cursor: pointer; padding: 0;" onclick="window.mobileCloseSheet()">✕</button>
      </div>
      <div class="mobile-sheet-body" style="padding: 16px 18px 24px 18px;">
        <p style="font-size: 0.85rem; color: #1e293b; line-height: 1.5; margin: 0 0 10px 0;">
          Apakah Anda yakin ingin menghapus tiket <strong>${ticketId}</strong> dari daftar riwayat perangkat ini?
        </p>
        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 12px; margin-bottom: 20px; font-size: 0.75rem; color: #64748b; line-height: 1.4;">
          <div style="display: flex; gap: 6px; align-items: flex-start;">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#059669" stroke-width="2.2" style="flex-shrink: 0; margin-top: 1px;"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path></svg>
            <span>Data disembunyikan dari tampilan riwayat Anda. Catatan resmi pos gerbang dan audit trail server tetap tersimpan demi integritas keamanan.</span>
          </div>
        </div>
        <div style="display: flex; gap: 10px; align-items: center; justify-content: flex-end;">
          <button type="button" class="mobile-btn-secondary" style="flex: 0 0 auto; min-width: 84px; min-height: 38px; padding: 0 16px; font-weight: 700; border-radius: 8px; font-size: 0.825rem;" onclick="window.mobileCloseSheet()">Batal</button>
          <button type="button" class="mobile-btn-danger" style="flex: 0 0 auto; min-width: 84px; min-height: 38px; padding: 0 16px; font-weight: 800; background: #dc2626; color: #fff; border: 1.5px solid #dc2626; border-radius: 8px; font-size: 0.825rem; box-shadow: 0 2px 6px rgba(220, 38, 38, 0.25);" onclick="window.mobileConfirmSingleDelete('${ticketId}', '${flag}')">Hapus</button>
        </div>
      </div>
    `;

    backdrop.classList.add('open');
    sheet.classList.add('open');
  };

  window.mobileConfirmSingleDelete = function (ticketId, flag) {
    let tickets = window.ticketsList || [];
    const t = tickets.find(x => x.id === ticketId);
    const FINISHED_STATUSES_RULE = ['Selesai', 'Selesai (Terlambat)', 'Dibatalkan', 'Ditolak', 'Kedaluwarsa'];
    if (t) {
      const isFinal = FINISHED_STATUSES_RULE.includes(t.status) || (typeof t.status === 'string' && t.status.startsWith('Selesai'));
      if (!isFinal) {
        if (typeof window.showToast === 'function') {
          window.showToast('Tiket yang masih aktif tidak dapat dihapus.', 'error');
        }
        window.mobileCloseSheet();
        return;
      }
      t[flag] = true;
      let apiRole = 'karyawan';
      let actorNip = '';
      if (flag === 'deletedByKaryawan') {
        const myNip = (window.getCurrentEmployeeActor ? window.getCurrentEmployeeActor().nip : null) || 'PK-2024-8841';
        if (!Array.isArray(t.deletedByKaryawanNips)) t.deletedByKaryawanNips = [];
        if (myNip && !t.deletedByKaryawanNips.includes(myNip)) t.deletedByKaryawanNips.push(myNip);
        apiRole = 'karyawan';
        actorNip = myNip;
      } else if (flag === 'deletedByApprover1' || flag === 'deletedByApprover2') {
        t.deletedByApprover = true;
        const activeApp = (typeof window.getActiveApprover === 'function') ? window.getActiveApprover() : null;
        const appNip = (activeApp && activeApp.nip) || (flag === 'deletedByApprover2' ? 'PK-2012-0845' : 'PK-2015-1002');
        if (!Array.isArray(t.deletedByApproverNips)) t.deletedByApproverNips = [];
        if (appNip && !t.deletedByApproverNips.includes(appNip)) t.deletedByApproverNips.push(appNip);
        apiRole = flag === 'deletedByApprover2' ? 'approver2' : 'approver';
        actorNip = appNip;
      } else if (flag === 'deletedBySecurity') {
        apiRole = 'security';
      }
      if (typeof window.saveTickets === 'function') {
        window.saveTickets(tickets);
      }
      if (window.SyncEngine && typeof window.SyncEngine.softDeleteTickets === 'function') {
        window.SyncEngine.softDeleteTickets([ticketId], apiRole, actorNip);
      }
      if (typeof window.showToast === 'function') {
        window.showToast(`1 riwayat (${ticketId}) dihapus`, 'info');
      }
    }
    window.mobileCloseSheet();
    renderActiveView();
  };

  window.switchMobileRole = window.mobileSwitchRole;

  // Expose global render active view
  window.renderMobileActiveView = renderActiveView;
  window.getCurrentMobileRole = function () {
    return currentMobileRole || window.currentMobileRole || window.currentActor || 'karyawan';
  };

  // Expose global initializer
  window.initMobileApp = initMobileApp;

  // Touch & Scroll Interaction Guard
  let isUserTouchInteracting = false;
  let touchEndDebounceTimer = null;

  if (typeof window !== 'undefined') {
    window.addEventListener('touchstart', function () {
      isUserTouchInteracting = true;
      if (touchEndDebounceTimer) clearTimeout(touchEndDebounceTimer);
    }, { passive: true });

    window.addEventListener('touchmove', function () {
      isUserTouchInteracting = true;
    }, { passive: true });

    const handleTouchEnd = function () {
      if (touchEndDebounceTimer) clearTimeout(touchEndDebounceTimer);
      touchEndDebounceTimer = setTimeout(function () {
        isUserTouchInteracting = false;
      }, 500);
    };

    window.addEventListener('touchend', handleTouchEnd, { passive: true });
    window.addEventListener('touchcancel', handleTouchEnd, { passive: true });

    window.isMobileUserInteracting = function () {
      return Boolean(isUserTouchInteracting);
    };
  }

  // Auto init when DOM is loaded
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initMobileApp);
  } else {
    initMobileApp();
  }

})();
