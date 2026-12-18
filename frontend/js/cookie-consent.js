(function (window, document) {
  'use strict';

  const STORAGE_KEY = 'sv_cookie_consent_prefs';
  const SESSION_CONSENT_KEY = 'sv_cookie_consent_acknowledged';

  const CookieConsent = {
    preferences: {
      essential: true,
      functional: false,
      analytics: false,
      timestamp: null,
      version: 'v2.0.0',
    },

    init() {
      this.loadStoredPreferences();
      this.injectBannerAndModal();

      if (!this.hasSessionConsent()) {
        setTimeout(() => this.showBanner(), 800);
      }
    },

    hasSessionConsent() {
      try {
        return sessionStorage.getItem(SESSION_CONSENT_KEY) === '1';
      } catch (_) {
        return false;
      }
    },

    loadStoredPreferences() {
      try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) {
          const parsed = JSON.parse(stored);
          this.preferences = Object.assign(this.preferences, parsed);
        }
      } catch (_) {}
    },

    savePreferences(prefs) {
      try {
        this.preferences = Object.assign(this.preferences, prefs, {
          essential: true,
          timestamp: new Date().toISOString(),
        });
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.preferences));
      } catch (e) {
        console.warn('[CookieConsent] Failed to save preferences to localStorage:', e);
      }

      try {
        sessionStorage.setItem(SESSION_CONSENT_KEY, '1');
      } catch (_) {}

      this.hideBanner();
      this.closeModal();

      try {
        this.syncConsentWithBackend();
      } catch (_) {}

      try {
        window.dispatchEvent(new CustomEvent('sv:cookie-consent-updated', { detail: this.preferences }));
      } catch (_) {}
    },

    async syncConsentWithBackend() {
      try {
        if (window.ApiClient && window.ApiClient.compliance) {
          await window.ApiClient.compliance.recordConsent('COOKIE_ESSENTIAL', 'GRANTED', {
            version: this.preferences.version,
          });
          await window.ApiClient.compliance.recordConsent(
            'COOKIE_FUNCTIONAL',
            this.preferences.functional ? 'GRANTED' : 'REVOKED',
            { version: this.preferences.version }
          );
          await window.ApiClient.compliance.recordConsent(
            'COOKIE_ANALYTICS',
            this.preferences.analytics ? 'GRANTED' : 'REVOKED',
            { version: this.preferences.version }
          );
        }
      } catch (_) {}
    },

    acceptAll() {
      this.savePreferences({
        functional: true,
        analytics: true,
      });
      this.showToast('All cookie preferences accepted.');
    },

    rejectNonEssential() {
      this.savePreferences({
        functional: false,
        analytics: false,
      });
      this.clearNonEssentialCookies();
      this.showToast('Essential cookies only enabled. Non-essential cookies disabled.');
    },

    clearNonEssentialCookies() {
      try {
        const nonEssential = ['googtrans'];
        const hostname = window.location.hostname;
        nonEssential.forEach((name) => {
          document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`;
          if (hostname) {
            document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=${hostname};`;
          }
        });
      } catch (_) {}
    },

    showToast(message) {
      try {
        let toast = document.getElementById('svCookieToast');
        if (!toast) {
          toast = document.createElement('div');
          toast.id = 'svCookieToast';
          toast.className = 'sv-cookie-toast';
          document.body.appendChild(toast);
        }
        toast.textContent = message;
        toast.classList.add('active');
        clearTimeout(this._toastTimer);
        this._toastTimer = setTimeout(() => {
          if (toast) toast.classList.remove('active');
        }, 2800);
      } catch (_) {}
    },

    showBanner() {
      const banner = document.getElementById('skeuoCookieBanner');
      if (banner) {
        banner.style.display = 'block';
        banner.style.pointerEvents = 'auto';
        banner.style.opacity = '1';
        banner.style.bottom = '';
        void banner.offsetWidth;
        banner.classList.add('active');
      }
    },

    hideBanner() {
      const banner = document.getElementById('skeuoCookieBanner');
      if (banner) {
        banner.classList.remove('active');
        banner.style.pointerEvents = 'none';
        banner.style.bottom = '-320px';
        banner.style.opacity = '0';
        setTimeout(() => {
          if (banner && !banner.classList.contains('active')) {
            banner.style.display = 'none';
          }
        }, 360);
      }
    },

    openModal() {
      const modal = document.getElementById('skeuoCookieModal');
      const toggleFunctional = document.getElementById('cookieToggleFunctional');
      const toggleAnalytics = document.getElementById('cookieToggleAnalytics');

      if (toggleFunctional) toggleFunctional.checked = !!this.preferences.functional;
      if (toggleAnalytics) toggleAnalytics.checked = !!this.preferences.analytics;

      if (modal) {
        modal.style.display = 'flex';
        void modal.offsetWidth;
        modal.classList.add('active');
      }
    },

    closeModal() {
      const modal = document.getElementById('skeuoCookieModal');
      if (modal) {
        modal.classList.remove('active');
        setTimeout(() => {
          if (modal && !modal.classList.contains('active')) {
            modal.style.display = 'none';
          }
        }, 250);
      }
    },

    saveModalPreferences() {
      const toggleFunctional = document.getElementById('cookieToggleFunctional');
      const toggleAnalytics = document.getElementById('cookieToggleAnalytics');

      this.savePreferences({
        functional: toggleFunctional ? toggleFunctional.checked : false,
        analytics: toggleAnalytics ? toggleAnalytics.checked : false,
      });
    },

    injectBannerAndModal() {
      if (document.getElementById('skeuoCookieBanner')) return;

      const banner = document.createElement('div');
      banner.id = 'skeuoCookieBanner';
      banner.className = 'skeuo-cookie-banner';
      banner.innerHTML = `
        <div class="cookie-banner-inner">
          <div class="cookie-banner-left">
            <div class="cookie-banner-icon"><i class="fa-solid fa-shield-halved"></i></div>
            <div class="cookie-banner-text">
              <h4>Privacy &amp; Child Data Protection (DPDP Act 2023)</h4>
              <p>
                We use strictly essential cookies for secure ERP authentication and optional preferences. In strict compliance with minor data protection laws, we never deploy commercial tracking pixels or behavioral advertising.
              </p>
            </div>
          </div>
          <div class="cookie-banner-actions">
            <button type="button" class="btn-cookie-accept">
              <i class="fa-solid fa-check"></i> Accept All
            </button>
            <button type="button" class="btn-cookie-reject">
              Essential Only
            </button>
            <button type="button" class="btn-cookie-manage">
              <i class="fa-solid fa-sliders"></i> Preferences
            </button>
          </div>
        </div>
      `;
      document.body.appendChild(banner);

      const btnAccept = banner.querySelector('.btn-cookie-accept');
      const btnReject = banner.querySelector('.btn-cookie-reject');
      const btnManage = banner.querySelector('.btn-cookie-manage');

      if (btnAccept) {
        btnAccept.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          CookieConsent.acceptAll();
        });
      }
      if (btnReject) {
        btnReject.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          CookieConsent.rejectNonEssential();
        });
      }
      if (btnManage) {
        btnManage.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          CookieConsent.openModal();
        });
      }

      const modal = document.createElement('div');
      modal.id = 'skeuoCookieModal';
      modal.className = 'skeuo-session-modal-overlay skeuo-cookie-modal-overlay';
      modal.setAttribute('role', 'dialog');
      modal.setAttribute('aria-modal', 'true');
      modal.setAttribute('aria-labelledby', 'cookieModalHeading');
      modal.innerHTML = `
        <div class="skeuo-session-modal skeuo-cookie-modal-card" style="max-width: 540px; text-align: left;">
          <div class="cookie-modal-header">
            <div class="cookie-modal-title-wrap">
              <div class="cookie-modal-icon">
                <i class="fa-solid fa-cookie-bite"></i>
              </div>
              <h3 id="cookieModalHeading" class="cookie-modal-title">Cookie &amp; Storage Preferences</h3>
            </div>
            <button type="button" class="cookie-modal-close" onclick="CookieConsent.closeModal()" aria-label="Close preferences dialog" title="Close preferences">&times;</button>
          </div>

          <p class="cookie-modal-desc">
            Customize your data processing preferences under the Indian DPDP Act 2023. Essential security storage cannot be deactivated as it is necessary for platform operation.
          </p>

          <!-- Category 1: Essential -->
          <div class="cookie-pref-item">
            <div class="cookie-pref-info">
              <div class="cookie-pref-title">Strictly Essential Storage</div>
              <div class="cookie-pref-subtitle">Enables secure single sign-on, JWT token encryption, CSRF protection, and session maintenance.</div>
            </div>
            <span class="cookie-pref-badge">Always Active</span>
          </div>

          <!-- Category 2: Functional -->
          <div class="cookie-pref-item">
            <div class="cookie-pref-info">
              <div class="cookie-pref-title">Functional Preferences</div>
              <div class="cookie-pref-subtitle">Remembers your active tab, sidebar collapse state, and high-contrast UI theme.</div>
            </div>
            <label class="skeuo-switch" aria-label="Toggle Functional Preferences">
              <input type="checkbox" id="cookieToggleFunctional">
              <span class="skeuo-slider"></span>
            </label>
          </div>

          <!-- Category 3: Analytics -->
          <div class="cookie-pref-item">
            <div class="cookie-pref-info">
              <div class="cookie-pref-title">In-House Performance Telemetry</div>
              <div class="cookie-pref-subtitle">Measures server response latency and logs frontend script errors to maintain 99.9% uptime. Zero third-party trackers.</div>
            </div>
            <label class="skeuo-switch" aria-label="Toggle Performance Telemetry">
              <input type="checkbox" id="cookieToggleAnalytics">
              <span class="skeuo-slider"></span>
            </label>
          </div>

          <div class="cookie-modal-footer">
            <a href="/cookie-policy" target="_blank" class="cookie-modal-policy-link">
              <i class="fa-solid fa-shield-halved"></i> View Full Cookie Policy
            </a>
            <button type="button" class="btn-cookie-save btn-skeuo-primary" onclick="CookieConsent.saveModalPreferences()">
              <i class="fa-solid fa-floppy-disk"></i> Save Preferences
            </button>
          </div>
        </div>
      `;
      document.body.appendChild(modal);

      const modalClose = modal.querySelector('.cookie-modal-close');
      const modalSave = modal.querySelector('.btn-cookie-save');
      if (modalClose) {
        modalClose.addEventListener('click', (e) => {
          e.preventDefault();
          CookieConsent.closeModal();
        });
      }
      if (modalSave) {
        modalSave.addEventListener('click', (e) => {
          e.preventDefault();
          CookieConsent.saveModalPreferences();
        });
      }

      modal.addEventListener('click', (e) => {
        if (e.target === modal) {
          CookieConsent.closeModal();
        }
      });

      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && modal.classList.contains('active')) {
          CookieConsent.closeModal();
        }
      });

      const style = document.createElement('style');
      style.textContent = `
        /* Overlay: Fixed, full-screen, backdrop blur, centered */
        .skeuo-session-modal-overlay,
        .skeuo-cookie-modal-overlay {
          display: none;
          position: fixed;
          inset: 0;
          background: rgba(12, 27, 51, 0.78);
          backdrop-filter: blur(8px);
          -webkit-backdrop-filter: blur(8px);
          z-index: 999999;
          align-items: center;
          justify-content: center;
          padding: 16px;
          box-sizing: border-box;
          opacity: 0;
          transition: opacity 0.2s ease-in-out;
        }
        .skeuo-session-modal-overlay.active,
        .skeuo-cookie-modal-overlay.active {
          display: flex !important;
          opacity: 1 !important;
        }

        /* Modal Dialog Card */
        .skeuo-cookie-modal-card {
          width: 100%;
          max-width: 540px;
          background: #FFFFFF !important;
          color: #13294B !important;
          border-radius: 18px;
          padding: 24px 26px;
          text-align: left;
          box-shadow: 0 25px 60px -15px rgba(12, 27, 51, 0.5), 0 0 0 1px rgba(12, 27, 51, 0.08);
          border: 1px solid #EAE2D3;
          position: relative;
          box-sizing: border-box;
          font-family: 'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          animation: cookieModalPop 0.25s cubic-bezier(0.16, 1, 0.3, 1);
        }
        @keyframes cookieModalPop {
          from { transform: scale(0.92); opacity: 0; }
          to { transform: scale(1); opacity: 1; }
        }

        /* Modal Header */
        .cookie-modal-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          border-bottom: 1.5px solid #EAE2D3;
          padding-bottom: 14px;
          margin-bottom: 16px;
        }
        .cookie-modal-title-wrap {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        .cookie-modal-icon {
          width: 40px;
          height: 40px;
          border-radius: 10px;
          background: #EAE2D3;
          color: #13294B;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 1.25rem;
          flex-shrink: 0;
          box-shadow: 0 2px 6px rgba(19, 41, 75, 0.15);
        }
        .cookie-modal-title {
          font-size: 1.15rem;
          font-weight: 800;
          color: #13294B !important;
          margin: 0;
          line-height: 1.3;
        }
        .cookie-modal-close {
          width: 32px;
          height: 32px;
          border-radius: 8px;
          background: #F4EFE6;
          border: none;
          font-size: 1.35rem;
          line-height: 1;
          cursor: pointer;
          color: #4A5568;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all 0.15s ease;
        }
        .cookie-modal-close:hover {
          background: #EAE2D3;
          color: #13294B;
        }

        /* Modal Description */
        .cookie-modal-desc {
          font-size: 0.86rem;
          color: #4A5568 !important;
          line-height: 1.55;
          margin: 0 0 16px 0;
        }

        /* Cookie Preference Cards */
        .cookie-pref-item {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          padding: 13px 15px;
          background: #F4EFE6;
          border: 1px solid #EAE2D3;
          border-radius: 12px;
          margin-bottom: 10px;
          transition: border-color 0.15s ease;
        }
        .cookie-pref-item:hover {
          border-color: #EAE2D3;
        }
        .cookie-pref-info {
          flex: 1;
          min-width: 0;
        }
        .cookie-pref-title {
          font-weight: 700;
          font-size: 0.92rem;
          color: #13294B !important;
          margin-bottom: 3px;
        }
        .cookie-pref-subtitle {
          font-size: 0.78rem;
          color: #4A5568 !important;
          line-height: 1.45;
        }
        .cookie-pref-badge {
          font-size: 0.76rem;
          font-weight: 700;
          color: #8A6116 !important;
          background: #FBF3DB;
          padding: 4px 10px;
          border-radius: 6px;
          border: 1px solid #FBF3DB;
          white-space: nowrap;
          flex-shrink: 0;
        }

        /* Toggle Switches */
        .skeuo-switch {
          position: relative;
          display: inline-block;
          width: 44px;
          height: 24px;
          flex-shrink: 0;
        }
        .skeuo-switch input {
          opacity: 0;
          width: 0;
          height: 0;
        }
        .skeuo-slider {
          position: absolute;
          cursor: pointer;
          inset: 0;
          background: #EAE2D3;
          border-radius: 24px;
          transition: 0.2s;
        }
        .skeuo-slider:before {
          position: absolute;
          content: "";
          height: 18px;
          width: 18px;
          left: 3px;
          bottom: 3px;
          background: white;
          border-radius: 50%;
          transition: 0.2s;
          box-shadow: 0 1px 3px rgba(12, 27, 51, 0.25);
        }
        .skeuo-switch input:checked + .skeuo-slider {
          background: #13294B;
        }
        .skeuo-switch input:checked + .skeuo-slider:before {
          transform: translateX(20px);
        }

        /* Modal Footer */
        .cookie-modal-footer {
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-top: 1.5px solid #EAE2D3;
          padding-top: 16px;
          margin-top: 18px;
          gap: 12px;
          flex-wrap: wrap;
        }
        .cookie-modal-policy-link {
          font-size: 0.82rem;
          color: #13294B !important;
          font-weight: 700;
          text-decoration: none;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          transition: color 0.15s ease;
        }
        .cookie-modal-policy-link:hover {
          color: #13294B !important;
          text-decoration: underline;
        }
        .btn-cookie-save,
        .btn-skeuo-primary {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          padding: 10px 20px;
          background: linear-gradient(180deg, #13294B 0%, #13294B 100%);
          color: #FFFFFF !important;
          font-size: 0.88rem;
          font-weight: 700;
          border-radius: 9px;
          border: none;
          cursor: pointer;
          text-decoration: none;
          box-shadow: 0 4px 10px rgba(19, 41, 75, 0.28);
          transition: all 0.15s ease;
        }
        .btn-cookie-save:hover,
        .btn-skeuo-primary:hover {
          background: linear-gradient(180deg, #13294B 0%, #0C1B33 100%);
          transform: translateY(-1px);
          box-shadow: 0 6px 14px rgba(19, 41, 75, 0.35);
        }
        .btn-cookie-save:active,
        .btn-skeuo-primary:active {
          transform: translateY(1px);
        }

        /* Dark Theme Support */
        [data-theme="dark"] .skeuo-cookie-modal-card {
          background: #0C1B33 !important;
          color: #F4EFE6 !important;
          border-color: #13294B;
          box-shadow: 0 25px 60px -15px rgba(12, 27, 51, 0.75), 0 0 0 1px #13294B;
        }
        [data-theme="dark"] .cookie-modal-header {
          border-bottom-color: #13294B;
        }
        [data-theme="dark"] .cookie-modal-title {
          color: #F4EFE6 !important;
        }
        [data-theme="dark"] .cookie-modal-close {
          background: #13294B;
          color: #4A5568;
        }
        [data-theme="dark"] .cookie-modal-close:hover {
          background: #13294B;
          color: #F4EFE6;
        }
        [data-theme="dark"] .cookie-modal-desc {
          color: #4A5568 !important;
        }
        [data-theme="dark"] .cookie-pref-item {
          background: #0C1B33;
          border-color: #13294B;
        }
        [data-theme="dark"] .cookie-pref-item:hover {
          border-color: #B48327;
        }
        [data-theme="dark"] .cookie-pref-title {
          color: #F4EFE6 !important;
        }
        [data-theme="dark"] .cookie-pref-subtitle {
          color: #4A5568 !important;
        }
        [data-theme="dark"] .cookie-pref-badge {
          background: #1A202C;
          color: #B48327 !important;
          border-color: #B48327;
        }
        [data-theme="dark"] .cookie-modal-footer {
          border-top-color: #13294B;
        }
        [data-theme="dark"] .cookie-modal-policy-link {
          color: #B48327 !important;
        }
        [data-theme="dark"] .cookie-modal-policy-link:hover {
          color: #B48327 !important;
        }
        [data-theme="dark"] .skeuo-cookie-banner {
          background: #0C1B33;
          border-top: 2px solid #13294B;
          box-shadow: 0 -8px 24px rgba(12, 27, 51, 0.5);
        }
        [data-theme="dark"] .cookie-banner-icon {
          background: #1A202C;
          color: #B48327;
        }
        [data-theme="dark"] .cookie-banner-text h4 {
          color: #F4EFE6;
        }
        [data-theme="dark"] .cookie-banner-text p {
          color: #4A5568;
        }
        [data-theme="dark"] .btn-cookie-accept {
          background: #B48327;
          color: #0C1B33;
          box-shadow: 0 3px 8px rgba(12, 27, 51, 0.35);
        }
        [data-theme="dark"] .btn-cookie-reject {
          background: #13294B;
          color: #F4EFE6;
          border-color: #13294B;
        }
        [data-theme="dark"] .btn-cookie-manage {
          color: #B48327;
        }
        .skeuo-cookie-banner {
          position: fixed;
          bottom: -320px;
          left: 0; right: 0;
          z-index: 99998;
          padding: 16px 24px;
          background: linear-gradient(180deg, #FFFFFF 0%, #F4EFE6 100%);
          border-top: 2px solid #EAE2D3;
          box-shadow: 0 -8px 24px rgba(12, 27, 51, 0.15);
          transition: bottom 0.35s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.3s ease;
          pointer-events: none;
          opacity: 0;
        }
        .skeuo-cookie-banner.active {
          bottom: 0 !important;
          pointer-events: auto !important;
          opacity: 1 !important;
        }
        .cookie-banner-actions button {
          pointer-events: auto !important;
          cursor: pointer !important;
          user-select: none;
        }
        .cookie-banner-inner {
          max-width: 1200px;
          margin: 0 auto;
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 16px;
        }
        .cookie-banner-left { display: flex; align-items: center; gap: 14px; flex: 1; min-width: 300px; }
        .cookie-banner-icon {
          width: 44px; height: 44px; border-radius: 10px; background: #EAE2D3; color: #13294B;
          display: flex; align-items: center; justify-content: center; font-size: 1.3rem; flex-shrink: 0;
          box-shadow: 0 2px 6px rgba(19, 41, 75, 0.2);
        }
        .cookie-banner-text h4 { font-size: 0.95rem; font-weight: 800; color: #13294B; margin-bottom: 2px; }
        .cookie-banner-text p { font-size: 0.82rem; color: #4A5568; line-height: 1.45; margin: 0; }
        .cookie-banner-actions { display: flex; gap: 10px; flex-wrap: wrap; }
        .btn-cookie-accept {
          padding: 9px 18px; background: linear-gradient(180deg, #13294B 0%, #13294B 100%);
          color: #FFFFFF; font-size: 0.86rem; font-weight: 700; border-radius: 8px; border: none; cursor: pointer;
          box-shadow: 0 3px 8px rgba(19, 41, 75, 0.3);
        }
        .btn-cookie-reject {
          padding: 9px 16px; background: linear-gradient(180deg, #FFFFFF 0%, #F4EFE6 100%);
          color: #4A5568; font-size: 0.86rem; font-weight: 700; border-radius: 8px; border: 1px solid #EAE2D3; cursor: pointer;
        }
        .btn-cookie-manage {
          padding: 9px 14px; background: transparent; color: #13294B; font-size: 0.86rem; font-weight: 700; border: none; cursor: pointer;
        }
        .sv-cookie-toast {
          position: fixed;
          bottom: 20px;
          right: 20px;
          z-index: 99999;
          background: #13294B;
          color: #FFFFFF;
          padding: 10px 16px;
          border-radius: 10px;
          font-size: 0.84rem;
          font-weight: 600;
          box-shadow: 0 8px 20px rgba(12, 27, 51, 0.25);
          opacity: 0;
          transform: translateY(12px);
          pointer-events: none;
          transition: opacity 0.2s ease, transform 0.2s ease;
        }
        .sv-cookie-toast.active {
          opacity: 1;
          transform: translateY(0);
        }
      `;
      document.head.appendChild(style);
    },
  };

  window.CookieConsent = CookieConsent;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => CookieConsent.init());
  } else {
    CookieConsent.init();
  }
})(typeof window !== 'undefined' ? window : this, typeof document !== 'undefined' ? document : {});
