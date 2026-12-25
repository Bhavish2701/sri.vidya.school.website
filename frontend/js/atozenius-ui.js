(function () {
  'use strict';

  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  function cleanText(str) {
    return String(str || '').replace(/\s+/g, ' ').trim();
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ---------- 1. MinimalSelect Dual-Mode Portal Engine (Zero Native <select>) ---------- */
  let portalRoot = null;
  let activeSelect = null;
  let activeTrigger = null;

  function ensurePortalRoot() {
    if (portalRoot && document.body.contains(portalRoot)) return portalRoot;
    portalRoot = document.createElement('div');
    portalRoot.id = 'azSelectPortalRoot';
    document.body.appendChild(portalRoot);
    return portalRoot;
  }

  function closeSelectMenu() {
    if (portalRoot) portalRoot.innerHTML = '';
    if (activeTrigger) activeTrigger.setAttribute('aria-expanded', 'false');
    activeSelect = null;
    activeTrigger = null;
  }

  function splitOptionText(rawText) {
    const txt = cleanText(rawText);
    const match = txt.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
    if (match) {
      return { primary: match[1].trim(), meta: match[2].trim() };
    }
    return { primary: txt || 'Select', meta: '' };
  }

  function syncTriggerLabel(selectEl, triggerBtn) {
    if (!selectEl || !triggerBtn) return;
    const selectedOpt = selectEl.options[selectEl.selectedIndex] || selectEl.options[0];
    const parsed = splitOptionText(selectedOpt ? selectedOpt.textContent : 'Select');
    const pEl = triggerBtn.querySelector('.az-select-primary');
    const mEl = triggerBtn.querySelector('.az-select-meta');
    if (pEl) pEl.textContent = parsed.primary;
    if (mEl) {
      mEl.textContent = parsed.meta;
      mEl.style.display = parsed.meta ? '' : 'none';
    }
  }

  function selectOptionValue(selectEl, triggerBtn, value) {
    selectEl.value = value;
    syncTriggerLabel(selectEl, triggerBtn);
    closeSelectMenu();
    selectEl.dispatchEvent(new Event('change', { bubbles: true }));
    if (triggerBtn && typeof triggerBtn.focus === 'function') triggerBtn.focus();
  }

  function openSelectMenu(selectEl, triggerBtn) {
    if (activeSelect === selectEl) {
      closeSelectMenu();
      return;
    }
    closeSelectMenu();
    ensurePortalRoot();
    activeSelect = selectEl;
    activeTrigger = triggerBtn;
    triggerBtn.setAttribute('aria-expanded', 'true');

    const options = Array.from(selectEl.options || []);
    const titleText = cleanText(selectEl.getAttribute('aria-label') || selectEl.getAttribute('title') || 'Choose Option');

    if (window.innerWidth < 640) {
      const backdrop = document.createElement('div');
      backdrop.className = 'az-select-backdrop';
      backdrop.addEventListener('click', closeSelectMenu);

      const sheet = document.createElement('div');
      sheet.className = 'az-select-sheet';
      sheet.setAttribute('role', 'listbox');
      sheet.innerHTML =
        '<div class="az-sheet-grabber"></div>' +
        '<div class="az-sheet-header">' +
          '<span class="az-sheet-title">' + escapeHtml(titleText) + '</span>' +
          '<button type="button" class="az-circle-close" aria-label="Close"><i class="fa-solid fa-xmark"></i></button>' +
        '</div>' +
        '<div class="az-sheet-options"></div>';

      sheet.querySelector('.az-circle-close').addEventListener('click', closeSelectMenu);
      const listEl = sheet.querySelector('.az-sheet-options');

      options.forEach(function (opt) {
        const parsed = splitOptionText(opt.textContent);
        const isSel = opt.value === selectEl.value;
        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'az-option-row' + (isSel ? ' is-selected' : '');
        row.disabled = opt.disabled;
        row.innerHTML =
          '<span class="az-option-text">' +
            '<span class="az-option-label">' + escapeHtml(parsed.primary) + '</span>' +
            (parsed.meta ? '<span class="az-option-sub">' + escapeHtml(parsed.meta) + '</span>' : '') +
          '</span>' +
          (isSel ? '<i class="fa-solid fa-check"></i>' : '');
        row.addEventListener('click', function () {
          selectOptionValue(selectEl, triggerBtn, opt.value);
        });
        listEl.appendChild(row);
      });

      portalRoot.appendChild(backdrop);
      portalRoot.appendChild(sheet);
    } else {
      const rect = triggerBtn.getBoundingClientRect();
      const pop = document.createElement('div');
      pop.className = 'az-select-popover';
      pop.setAttribute('role', 'listbox');

      const minW = Math.max(rect.width, 210);
      const maxW = Math.min(360, window.innerWidth - 24);
      const width = Math.min(Math.max(minW, 210), maxW);
      let left = rect.left;
      if (left + width > window.innerWidth - 12) {
        left = Math.max(12, window.innerWidth - width - 12);
      }

      const spaceBelow = window.innerHeight - rect.bottom - 12;
      const spaceAbove = rect.top - 12;
      const flipUp = spaceBelow < 200 && spaceAbove > spaceBelow;

      pop.style.width = width + 'px';
      pop.style.left = left + 'px';
      if (flipUp) {
        pop.style.bottom = (window.innerHeight - rect.top + 6) + 'px';
        pop.style.maxHeight = Math.min(280, spaceAbove) + 'px';
      } else {
        pop.style.top = (rect.bottom + 6) + 'px';
        pop.style.maxHeight = Math.min(280, spaceBelow) + 'px';
      }

      options.forEach(function (opt) {
        const parsed = splitOptionText(opt.textContent);
        const isSel = opt.value === selectEl.value;
        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'az-option-row' + (isSel ? ' is-selected' : '');
        row.disabled = opt.disabled;
        row.innerHTML =
          '<span class="az-option-text">' +
            '<span class="az-option-label">' + escapeHtml(parsed.primary) + '</span>' +
            (parsed.meta ? '<span class="az-option-sub">' + escapeHtml(parsed.meta) + '</span>' : '') +
          '</span>' +
          (isSel ? '<i class="fa-solid fa-check"></i>' : '');
        row.addEventListener('click', function () {
          selectOptionValue(selectEl, triggerBtn, opt.value);
        });
        pop.appendChild(row);
      });

      portalRoot.appendChild(pop);
    }
  }

  function upgradeNativeSelect(selectEl) {
    if (!selectEl || selectEl.dataset.azUpgraded === '1') {
      if (selectEl && selectEl.__azTrigger) syncTriggerLabel(selectEl, selectEl.__azTrigger);
      return;
    }

    selectEl.dataset.azUpgraded = '1';
    selectEl.classList.add('az-native-proxy');
    selectEl.setAttribute('tabindex', '-1');
    selectEl.setAttribute('aria-hidden', 'true');

    const wrap = document.createElement('div');
    wrap.className = 'az-select-wrap';
    if (selectEl.style.width) wrap.style.width = selectEl.style.width;
    if (selectEl.style.minWidth) wrap.style.minWidth = selectEl.style.minWidth;

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'az-select-trigger';
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.innerHTML =
      '<span class="az-select-trigger-main">' +
        '<span class="az-select-primary">Select</span>' +
        '<span class="az-select-meta" style="display:none;"></span>' +
      '</span>' +
      '<i class="fa-solid fa-chevron-down az-select-caret"></i>';

    selectEl.__azTrigger = trigger;
    syncTriggerLabel(selectEl, trigger);

    trigger.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (selectEl.disabled) return;
      openSelectMenu(selectEl, trigger);
    });

    selectEl.addEventListener('change', function () {
      syncTriggerLabel(selectEl, trigger);
    });

    // Observe dynamic option additions/changes from portal JS
    if (typeof MutationObserver !== 'undefined') {
      const optObserver = new MutationObserver(function () {
        syncTriggerLabel(selectEl, trigger);
      });
      optObserver.observe(selectEl, { childList: true, subtree: true, attributes: true });
    }

    // Proxy programmatic select.value = '...' assignments
    const desc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
    if (desc && desc.get && desc.set) {
      Object.defineProperty(selectEl, 'value', {
        configurable: true,
        get: function () {
          return desc.get.call(this);
        },
        set: function (val) {
          desc.set.call(this, val);
          syncTriggerLabel(this, trigger);
        }
      });
    }

    if (selectEl.parentNode) {
      selectEl.parentNode.insertBefore(wrap, selectEl);
      wrap.appendChild(selectEl);
      wrap.appendChild(trigger);
    }
  }

  function enhanceAllSelects() {
    document.querySelectorAll('select').forEach(upgradeNativeSelect);
  }

  document.addEventListener('click', function (e) {
    if (!activeTrigger) return;
    if (portalRoot && portalRoot.contains(e.target)) return;
    if (activeTrigger.contains(e.target)) return;
    closeSelectMenu();
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      closeSelectMenu();
      closeMobileDrawer();
    }
  });

  /* ---------- 2. Numbered Full-Screen Mobile Drawer (Section 5B) ---------- */
  function getIdentityInfo() {
    let name = 'Sri Vidya Member';
    let role = 'PORTAL SESSION';
    let email = 'srividyaschools2017@gmail.com';
    try {
      if (window.PortalAuth && typeof window.PortalAuth.getCurrentUser === 'function') {
        const u = window.PortalAuth.getCurrentUser();
        if (u) {
          name = u.fullName || u.name || name;
          role = String(u.role || 'STAFF').replace(/_/g, ' ');
          email = u.email || u.username || email;
        }
      }
    } catch (e) {}
    const roleBadge = document.getElementById('headerRoleLabel') || document.getElementById('tdHeaderActiveTeacher');
    if (roleBadge && cleanText(roleBadge.textContent) && name === 'Sri Vidya Member') {
      name = cleanText(roleBadge.textContent);
    }
    const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w[0].toUpperCase(); }).join('') || 'SV';
    return { name: name, role: role, email: email, initials: initials };
  }

  function collectDrawerLinks() {
    const items = [];
    const seen = new Set();

    // Portals
    document.querySelectorAll('.portal-sidebar .nav-item[data-module], .sidebar .nav-item[data-module]').forEach(function (node) {
      if (node.style && node.style.display === 'none') return;
      const mod = node.getAttribute('data-module');
      const link = node.querySelector(':scope > a.nav-link, a.nav-link');
      if (!mod || !link || seen.has(mod)) return;
      seen.add(mod);
      const labelEl = link.querySelector('span');
      const label = cleanText(labelEl ? labelEl.textContent : link.textContent) || mod;
      items.push({ key: mod, label: label, link: link });
    });

    // Public website fallback
    if (items.length === 0) {
      document.querySelectorAll('#mainNavMenu > li > a.nav-link').forEach(function (link, idx) {
        const label = cleanText(link.textContent);
        if (label) items.push({ key: 'pub-' + idx, label: label, link: link });
      });
    }

    return items;
  }

  function buildMobileDrawer() {
    if (document.getElementById('azMobileDrawer')) return;
    const links = collectDrawerLinks();
    if (links.length === 0) return;

    const idInfo = getIdentityInfo();
    const drawer = document.createElement('aside');
    drawer.id = 'azMobileDrawer';
    drawer.setAttribute('aria-label', 'Mobile Navigation Drawer');

    const signOutBtn = document.querySelector('[data-action="portal-logout"], .btn-header-signout');
    const ctaText = signOutBtn ? 'Sign Out' : 'Portal Sign In';

    drawer.innerHTML =
      '<div class="az-drawer-topbar">' +
        '<div class="az-drawer-brand">Sri Vidya<span>.</span></div>' +
        '<button type="button" class="az-circle-close" id="azDrawerCloseBtn" aria-label="Close Menu"><i class="fa-solid fa-xmark"></i></button>' +
      '</div>' +
      '<div class="az-drawer-identity">' +
        '<div class="az-drawer-avatar">' + escapeHtml(idInfo.initials) + '</div>' +
        '<div style="min-width:0;">' +
          '<div class="az-drawer-kicker">' + escapeHtml(idInfo.role) + '</div>' +
          '<div class="az-drawer-name">' + escapeHtml(idInfo.name) + '</div>' +
          '<div class="az-drawer-sub">' + escapeHtml(idInfo.email) + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="az-drawer-list" id="azDrawerList"></div>' +
      '<div class="az-drawer-footer">' +
        '<button type="button" class="az-drawer-cta" id="azDrawerBottomCta">' +
          '<i class="fa-solid ' + (signOutBtn ? 'fa-arrow-right-from-bracket' : 'fa-right-to-bracket') + '"></i>' +
          '<span>' + escapeHtml(ctaText) + '</span>' +
        '</button>' +
      '</div>';

    const listEl = drawer.querySelector('#azDrawerList');
    links.forEach(function (item, idx) {
      const num = String(idx + 1).padStart(2, '0');
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'az-drawer-row' + (item.link.classList.contains('active') ? ' is-active' : '');
      row.setAttribute('data-az-key', item.key);
      row.innerHTML =
        '<span class="az-drawer-row-left">' +
          '<span class="az-drawer-num">' + num + '</span>' +
          '<span class="az-drawer-label">' + escapeHtml(item.label) + '</span>' +
        '</span>' +
        '<span>' +
          (item.link.classList.contains('active') ? '<span class="az-drawer-dot"></span>' : '') +
          '<i class="fa-solid fa-arrow-up-right-from-square" style="font-size:11px;opacity:0.45;"></i>' +
        '</span>';
      row.addEventListener('click', function () {
        closeMobileDrawer();
        item.link.click();
        document.querySelectorAll('#azDrawerList .az-drawer-row').forEach(function (r) {
          r.classList.toggle('is-active', r.getAttribute('data-az-key') === item.key);
        });
      });
      listEl.appendChild(row);
    });

    drawer.querySelector('#azDrawerCloseBtn').addEventListener('click', closeMobileDrawer);
    drawer.querySelector('#azDrawerBottomCta').addEventListener('click', function () {
      closeMobileDrawer();
      if (signOutBtn) signOutBtn.click();
      else window.location.href = '/login';
    });

    document.body.appendChild(drawer);

    // Intercept mobile toggle button on < 1024px to open the numbered AtoZenius Drawer
    const toggles = document.querySelectorAll('#mobileSidebarToggle, .mobile-toggle-btn, .mobile-menu-btn');
    toggles.forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        if (window.innerWidth < 1024) {
          e.preventDefault();
          e.stopPropagation();
          openMobileDrawer();
        }
      }, true);
    });
  }

  function openMobileDrawer() {
    const dr = document.getElementById('azMobileDrawer');
    if (dr) dr.classList.add('open');
  }

  function closeMobileDrawer() {
    const dr = document.getElementById('azMobileDrawer');
    if (dr) dr.classList.remove('open');
  }

  /* ---------- 3. Hairline Mobile Table Cards ---------- */
  function enhanceTables() {
    document.querySelectorAll('.portal-content table, .portal-view table').forEach(function (tbl) {
      if (tbl.classList.contains('weekly-matrix-table')) return;
      tbl.classList.add('az-mobile-cards');
      const headers = Array.from(tbl.querySelectorAll('thead th')).map(function (th) {
        return cleanText(th.textContent);
      });
      if (headers.length === 0) return;

      tbl.querySelectorAll('tbody tr').forEach(function (tr) {
        const cells = Array.from(tr.children).filter(function (el) { return el.tagName === 'TD'; });
        cells.forEach(function (td, idx) {
          if (!td.hasAttribute('colspan') && headers[idx]) {
            td.setAttribute('data-label', headers[idx]);
          }
        });
      });
    });
  }

  function init() {
    enhanceAllSelects();
    buildMobileDrawer();
    enhanceTables();

    if (typeof MutationObserver !== 'undefined') {
      let timer = null;
      const observer = new MutationObserver(function () {
        clearTimeout(timer);
        timer = setTimeout(function () {
          enhanceAllSelects();
          enhanceTables();
        }, 120);
      });
      observer.observe(document.body, { childList: true, subtree: true });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.AtoZeniusUI = {
    enhanceAllSelects: enhanceAllSelects,
    enhanceTables: enhanceTables,
    openMobileDrawer: openMobileDrawer,
    closeMobileDrawer: closeMobileDrawer,
    closeSelectMenu: closeSelectMenu
  };
})();
