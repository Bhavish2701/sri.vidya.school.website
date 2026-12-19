(function () {
  'use strict';

  if (typeof window === 'undefined') return;

  let deferredPrompt = null;
  const DISMISS_KEY = 'sv_pwa_banner_dismissed_v1';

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
      banner.innerHTML =
        '<span>Sri Vidya Web App</span>' +
        '<button type="button" class="sv-pwa-install-btn">Install App</button>' +
        '<button type="button" class="sv-pwa-dismiss-btn" aria-label="Dismiss">&times;</button>';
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
