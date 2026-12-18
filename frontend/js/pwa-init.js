(function () {
  'use strict';

  if (typeof window === 'undefined') return;

  let deferredPrompt = null;

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(function () {});
    });
  }

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
    document.querySelectorAll('[data-pwa-install]').forEach(function (btn) {
      btn.style.display = '';
    });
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
      return choice && choice.outcome === 'accepted';
    }
  };
})();
