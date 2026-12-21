/**
 * SISTEM PERIZINAN KELUAR AREA KARYAWAN - PT Pupuk Kujang Cikampek
 * Enterprise Motion Enhancement Module (Non-invasive Vanilla JS)
 */
(function () {
  if (typeof window === 'undefined' || window.__kujangMotionInit) return;
  window.__kujangMotionInit = true;

  const prefersReducedMotion = () =>
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function triggerViewEnter(el) {
    if (!el || prefersReducedMotion()) return;
    el.classList.remove('kujang-view-enter');
    // Force reflow so re-entering a previously visited tab replays cleanly
    void el.offsetWidth;
    el.classList.add('kujang-view-enter');
  }

  function setButtonLoading(btn, isLoading, loadingLabel) {
    if (!btn) return;
    if (isLoading) {
      if (!btn.dataset.kujangOrigText) {
        btn.dataset.kujangOrigText = btn.innerHTML;
      }
      btn.classList.add('is-loading');
      btn.disabled = true;
      btn.setAttribute('aria-busy', 'true');
      if (loadingLabel) {
        btn.textContent = loadingLabel;
      }
    } else {
      btn.classList.remove('is-loading');
      btn.disabled = false;
      btn.removeAttribute('aria-busy');
      if (btn.dataset.kujangOrigText) {
        btn.innerHTML = btn.dataset.kujangOrigText;
        delete btn.dataset.kujangOrigText;
      }
    }
  }

  function flashSuccess(el) {
    if (!el || prefersReducedMotion()) return;
    el.classList.remove('is-success-flash');
    void el.offsetWidth;
    el.classList.add('is-success-flash');
    setTimeout(() => el.classList.remove('is-success-flash'), 450);
  }

  function flashScannerResult(type) {
    const box = document.getElementById('cameraScannerBox');
    if (!box) return;
    box.classList.remove('scanner-scan-success', 'scanner-scan-error');
    if (prefersReducedMotion()) return;
    void box.offsetWidth;
    const cls = type === 'error' ? 'scanner-scan-error' : 'scanner-scan-success';
    box.classList.add(cls);
    setTimeout(() => box.classList.remove(cls), 750);
  }

  function animateCountUp(el, targetValue, duration = 320) {
    if (!el) return;
    const end = Number(targetValue);
    if (!Number.isFinite(end) || prefersReducedMotion()) {
      el.textContent = String(targetValue);
      return;
    }
    const start = 0;
    const startTime = performance.now();
    function step(now) {
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = String(Math.round(start + (end - start) * eased));
      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        el.textContent = String(end);
      }
    }
    requestAnimationFrame(step);
  }

  window.KujangMotion = {
    triggerViewEnter,
    setButtonLoading,
    flashSuccess,
    flashScannerResult,
    animateCountUp,
  };

  function initMotionObservers() {
    // 1. Subpage / Role View Entrance Observer
    const viewIds = [
      'viewKaryawan',
      'viewApprover',
      'viewSecurity',
      'viewAdmin',
      'viewNotifikasi',
      'karyawanDashboardPage',
      'karyawanPengajuanPage',
      'karyawanRiwayatPage',
      'approverDashboardPage',
      'approverRequestsPage',
      'approverHistoryPage',
      'securityDashboardPage',
      'securityScannerPage',
      'securityHistoryPage',
      'adminDashboardPage',
      'adminDataPage',
      'adminReportsPage',
      'adminUsersPage',
    ];

    const displayObserver = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === 'attributes' && m.attributeName === 'style') {
          const target = m.target;
          if (target.style && target.style.display === 'block') {
            triggerViewEnter(target);
          }
        }
      }
    });

    viewIds.forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        displayObserver.observe(el, { attributes: true, attributeFilter: ['style'] });
      }
    });

    // 2. Modal Focus Restoration Observer (excludes inline #karyawanFullFormContainer)
    let lastFocusedBeforeModal = null;
    const modalFocusObserver = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type !== 'attributes' || m.attributeName !== 'class') continue;
        const modal = m.target;
        if (modal.closest('#karyawanFullFormContainer')) continue;

        const isOpen = modal.classList.contains('open');
        if (isOpen) {
          if (document.activeElement && !modal.contains(document.activeElement)) {
            lastFocusedBeforeModal = document.activeElement;
          }
          const focusable = modal.querySelector(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          );
          if (focusable && typeof focusable.focus === 'function') {
            setTimeout(() => {
              try {
                focusable.focus({ preventScroll: true });
              } catch (e) {}
            }, 40);
          }
        } else if (lastFocusedBeforeModal && typeof lastFocusedBeforeModal.focus === 'function') {
          const stillNoOpenModal = !Array.from(document.querySelectorAll('.modal-overlay.open')).some(
            (el) => !el.closest('#karyawanFullFormContainer')
          );
          if (stillNoOpenModal) {
            try {
              lastFocusedBeforeModal.focus({ preventScroll: true });
            } catch (e) {}
            lastFocusedBeforeModal = null;
          }
        }
      }
    });

    document.querySelectorAll('.modal-overlay').forEach((modal) => {
      modalFocusObserver.observe(modal, { attributes: true, attributeFilter: ['class'] });
    });

    // 3. Form Validation Micro-Feedback (invalid -> subtle shake, input -> clear)
    document.addEventListener(
      'invalid',
      (e) => {
        const field = e.target;
        if (!field || !field.classList) return;
        field.classList.remove('is-invalid');
        void field.offsetWidth;
        field.classList.add('is-invalid');
      },
      true
    );

    document.addEventListener(
      'input',
      (e) => {
        const field = e.target;
        if (field && field.classList && field.classList.contains('is-invalid')) {
          field.classList.remove('is-invalid');
        }
      },
      true
    );
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initMotionObservers);
  } else {
    initMotionObservers();
  }
})();
