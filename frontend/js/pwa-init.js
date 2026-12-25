(function () {
  'use strict';

  if (typeof window === 'undefined') return;

  let deferredPrompt = null;
  const DISMISS_KEY = 'sv_pwa_banner_dismissed_v2';

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(function () {});
    });
  }

  function showInstallBanner() {
    if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) return;
    try {
      if (sessionStorage.getItem(DISMISS_KEY) === '1') return;
    } catch (e) {}

    let banner = document.getElementById('svPwaInstallBanner');
    if (!banner && document.body) {
      banner = document.createElement('div');
      banner.id = 'svPwaInstallBanner';
      banner.className = 'print-hidden';
      Object.assign(banner.style, {
        position: 'fixed',
        bottom: '18px',
        right: '18px',
        zIndex: '9990',
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
        padding: '8px 10px 8px 14px',
        borderRadius: '9999px',
        background: '#0C1B33',
        color: '#FFFFFF',
        border: '1px solid rgba(255, 255, 255, 0.16)',
        boxShadow: '0 18px 40px -12px rgba(12, 27, 51, 0.45)',
        fontFamily: 'Poppins, -apple-system, BlinkMacSystemFont, sans-serif',
        fontSize: '12px',
        fontWeight: '600',
        maxWidth: 'calc(100vw - 24px)',
      });

      banner.innerHTML =
        '<span style="display:inline-flex;align-items:center;gap:8px;white-space:nowrap;">' +
        '<span style="width:7px;height:7px;border-radius:9999px;background:#B48327;display:inline-block;"></span>' +
        '<span>Sri Vidya Web App</span>' +
        '</span>' +
        '<button type="button" class="sv-pwa-install-btn" style="border:none;border-radius:9999px;background:#FFFFFF;color:#13294B;padding:6px 14px;font-size:11px;font-weight:700;cursor:pointer;white-space:nowrap;">Install App</button>' +
        '<button type="button" class="sv-pwa-dismiss-btn" aria-label="Dismiss" style="width:26px;height:26px;border-radius:9999px;background:rgba(255,255,255,0.12);color:#FFFFFF;border:none;cursor:pointer;font-size:14px;line-height:1;display:inline-flex;align-items:center;justify-content:center;">&times;</button>';
      document.body.appendChild(banner);

      banner.querySelector('.sv-pwa-install-btn').addEventListener('click', function () {
        if (window.SriVidyaPWA) window.SriVidyaPWA.promptInstall();
      });
      banner.querySelector('.sv-pwa-dismiss-btn').addEventListener('click', function () {
        banner.style.display = 'none';
        try { sessionStorage.setItem(DISMISS_KEY, '1'); } catch (e) {}
      });
    }
    if (banner) banner.style.display = 'flex';
  }

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
    document.querySelectorAll('[data-pwa-install]').forEach(function (btn) {
      btn.style.display = '';
    });
    showInstallBanner();
  });

  window.addEventListener('appinstalled', function () {
    deferredPrompt = null;
    const banner = document.getElementById('svPwaInstallBanner');
    if (banner) banner.style.display = 'none';
  });

  window.SriVidyaPWA = {
    canInstall: function () {
      return Boolean(deferredPrompt);
    },
    promptInstall: async function () {
      if (!deferredPrompt) return false;
      deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      deferredPrompt = null;
      const banner = document.getElementById('svPwaInstallBanner');
      if (banner) banner.style.display = 'none';
      return choice && choice.outcome === 'accepted';
    }
  };
})();
