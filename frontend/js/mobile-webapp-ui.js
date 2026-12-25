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

  function classifyStatus(text) {
    const t = String(text || '').toLowerCase();
    if (/active|present|paid|approved|on track|ahead|clear|completed|online|synced|verified/.test(t)) return 'is-positive';
    if (/absent|due|overdue|behind|unassigned|rejected|clash|error|failed|inactive/.test(t)) return 'is-alert';
    if (/pending|draft|open|enrolment|review|not started/.test(t)) return 'is-pending';
    return '';
  }

  /* ---------- 1. Tap-to-Inspect Bottom Sheet (DESIGN.md Section 6.5) ---------- */
  function ensureInspectSheet() {
    if (document.getElementById('svNordicInspectSheet')) return;

    const backdrop = document.createElement('div');
    backdrop.id = 'svNordicInspectBackdrop';
    backdrop.addEventListener('click', closeInspectSheet);

    const sheet = document.createElement('aside');
    sheet.id = 'svNordicInspectSheet';
    sheet.setAttribute('aria-label', 'Row Details');
    sheet.innerHTML =
      '<div class="nordic-sheet-handle"></div>' +
      '<div class="nordic-sheet-header">' +
        '<div><h4 id="svInspectTitle">Details</h4><div id="svInspectSub" style="font-size:12px;color:#64748B;margin-top:2px;"></div></div>' +
        '<button type="button" class="sv-drawer-close" id="svInspectCloseBtn" aria-label="Close"><i class="fa-solid fa-xmark"></i></button>' +
      '</div>' +
      '<div class="nordic-kv-grid" id="svInspectKvGrid"></div>' +
      '<div class="nordic-sheet-actions" id="svInspectActions"></div>';

    document.body.appendChild(backdrop);
    document.body.appendChild(sheet);
    document.getElementById('svInspectCloseBtn').addEventListener('click', closeInspectSheet);
  }

  function openInspectSheet(title, sub, kvPairs, sourceActionButtons) {
    ensureInspectSheet();
    const titleEl = document.getElementById('svInspectTitle');
    const subEl = document.getElementById('svInspectSub');
    const kvEl = document.getElementById('svInspectKvGrid');
    const actionsEl = document.getElementById('svInspectActions');

    if (titleEl) titleEl.textContent = title || 'Record Details';
    if (subEl) subEl.textContent = sub || '';

    if (kvEl) {
      kvEl.innerHTML = kvPairs.map(function (kv) {
        return (
          '<div class="nordic-kv-cell">' +
            '<div class="nordic-kv-label">' + escapeHtml(kv.label) + '</div>' +
            '<div class="nordic-kv-val">' + escapeHtml(kv.value || '—') + '</div>' +
          '</div>'
        );
      }).join('');
    }

    if (actionsEl) {
      actionsEl.innerHTML = '';
      sourceActionButtons.forEach(function (srcBtn) {
        const clone = document.createElement('button');
        clone.type = 'button';
        clone.className = 'btn btn-sm ' + (srcBtn.classList.contains('btn-danger') ? 'btn-danger' : 'btn-primary');
        const label = cleanText(srcBtn.getAttribute('title') || srcBtn.textContent) || 'Action';
        const icon = srcBtn.querySelector('i');
        clone.innerHTML = (icon ? '<i class="' + escapeHtml(icon.className) + '"></i> ' : '') + escapeHtml(label);
        clone.addEventListener('click', function () {
          closeInspectSheet();
          srcBtn.click();
        });
        actionsEl.appendChild(clone);
      });
    }

    document.getElementById('svNordicInspectBackdrop').classList.add('open');
    document.getElementById('svNordicInspectSheet').classList.add('open');
  }

  function closeInspectSheet() {
    const bd = document.getElementById('svNordicInspectBackdrop');
    const sh = document.getElementById('svNordicInspectSheet');
    if (bd) bd.classList.remove('open');
    if (sh) sh.classList.remove('open');
  }

  /* ---------- 2. 4-Piece Nordic List Row Transformer ---------- */
  function enhanceTables() {
    const tables = document.querySelectorAll('.portal-content table, .portal-view table');
    tables.forEach(function (tbl) {
      if (tbl.classList.contains('weekly-matrix-table')) return;
      tbl.classList.add('sv-mobile-cards');

      const headers = Array.from(tbl.querySelectorAll('thead th')).map(function (th) {
        return cleanText(th.textContent);
      });
      if (headers.length === 0) return;

      tbl.querySelectorAll('tbody tr').forEach(function (tr) {
        const rawCells = Array.from(tr.children).filter(function (el) {
          return el.tagName === 'TD' && !el.classList.contains('nordic-row-summary-td');
        });
        if (rawCells.length === 0) return;
        if (rawCells.some(function (td) { return td.hasAttribute('colspan'); })) return;

        const kvPairs = [];
        const actionBtns = [];
        rawCells.forEach(function (td, idx) {
          const lbl = headers[idx] || ('Field ' + (idx + 1));
          const btns = Array.from(td.querySelectorAll('button, a.btn'));
          if (btns.length > 0 && /action/i.test(lbl)) {
            btns.forEach(function (b) { actionBtns.push(b); });
          } else {
            const val = cleanText(td.textContent);
            if (val) kvPairs.push({ label: lbl, value: val });
            if (btns.length > 0) btns.forEach(function (b) { actionBtns.push(b); });
          }
        });

        const titlePair = kvPairs.find(function (kv) { return /name|title|class|subject|event|student|staff|teacher/i.test(kv.label); }) || kvPairs[0] || { label: '', value: 'Record' };
        const subPair = kvPairs.find(function (kv) { return kv !== titlePair && !/status|action/i.test(kv.label); }) || kvPairs[1] || { label: '', value: '' };
        const statusPair = kvPairs.find(function (kv) { return /status|guard|eligibility/i.test(kv.label); });
        const metricPair = kvPairs.find(function (kv) { return kv !== titlePair && kv !== subPair && kv !== statusPair && /\d|%|₹/.test(kv.value); });

        tr.classList.add('nordic-item-row');
        let summaryTd = tr.querySelector(':scope > td.nordic-row-summary-td');
        if (!summaryTd) {
          summaryTd = document.createElement('td');
          summaryTd.className = 'nordic-row-summary-td';
          tr.appendChild(summaryTd);
        }

        const statusCls = statusPair ? classifyStatus(statusPair.value) : '';
        summaryTd.innerHTML =
          '<div class="nordic-row-left">' +
            '<div class="nordic-row-title">' + escapeHtml(titlePair.value) + '</div>' +
            (subPair && subPair.value ? '<div class="nordic-row-sub">' + escapeHtml(subPair.value) + '</div>' : '') +
          '</div>' +
          '<div class="nordic-row-right">' +
            (metricPair ? '<span class="nordic-item-amount">' + escapeHtml(metricPair.value) + '</span>' : '') +
            (statusPair ? '<span class="nordic-status-chip ' + statusCls + '">' + escapeHtml(statusPair.value) + '</span>' : '') +
          '</div>';

        if (!tr.__svNordicBound) {
          tr.__svNordicBound = true;
          tr.addEventListener('click', function (ev) {
            if (window.innerWidth > 768) return;
            if (ev.target && ev.target.closest('button, a, input, select')) return;
            openInspectSheet(titlePair.value, subPair ? subPair.value : '', kvPairs, actionBtns);
          });
        }
      });
    });
  }

  /* ---------- 3. Unified Calm Nordic Summary Hero Card (DESIGN.md Section 6.2) ---------- */
  function readText(id, fallback) {
    const el = document.getElementById(id);
    if (!el) return fallback || '--';
    const txt = cleanText(el.textContent);
    return txt || fallback || '--';
  }

  function buildOrSyncNordicHero() {
    const dashContainer =
      document.getElementById('roleDashboardPrincipal') ||
      document.getElementById('view-dashboard') ||
      document.querySelector('.portal-content');
    if (!dashContainer) return;

    let hero = document.getElementById('svNordicHeroCard');
    if (!hero) {
      hero = document.createElement('section');
      hero.id = 'svNordicHeroCard';
      hero.setAttribute('aria-label', 'Mobile Summary');
      const targetParent = document.getElementById('view-dashboard') || document.querySelector('.portal-content');
      if (targetParent) {
        targetParent.insertBefore(hero, targetParent.firstChild);
        document.body.classList.add('sv-nordic-has-hero');
      }
    }

    const isTeacher = Boolean(document.getElementById('tdMetricClassesVal'));
    const isAdmin = Boolean(document.getElementById('dashStudentsTotal'));

    let greeting = 'Welcome Back';
    let metaLine = 'Sri Vidya E.M High School';
    let liveTime = '--:--';
    let stat1 = { label: 'Students', val: '--', nav: 'students' };
    let stat2 = { label: 'Staff', val: '--', nav: 'teachers' };
    let stat3 = { label: 'Attendance', val: '--', nav: 'attendance' };
    let progressPct = 78;
    let ctaLabel = 'Attendance';
    let ctaMod = 'attendance';

    if (isAdmin) {
      greeting = readText('dashboardGreeting', 'Principal Overview');
      metaLine = readText('liveDateText', 'Today') + ' • ' + readText('headerRoleLabel', 'Principal');
      liveTime = readText('liveTimeText', 'Live');
      stat1 = { label: 'Students', val: readText('dashStudentsTotal', '--'), nav: 'students' };
      stat2 = { label: 'Staff', val: readText('dashStaffTotal', '--'), nav: 'teachers' };
      stat3 = { label: 'Attendance', val: readText('dashAttendanceVal', '--'), nav: 'attendance' };
      const bar = document.getElementById('dashAttendanceBar');
      if (bar && bar.style.width && parseFloat(bar.style.width) > 0) progressPct = parseFloat(bar.style.width);
      ctaLabel = 'Students';
      ctaMod = 'students';
    } else if (isTeacher) {
      const twTitle = document.querySelector('.teacher-welcome-banner .tw-title');
      greeting = twTitle ? cleanText(twTitle.textContent) : 'Faculty Workspace';
      metaLine = readText('teacherDateText', 'Today') + ' • ' + readText('tdHeaderActiveTeacher', 'Faculty');
      liveTime = readText('teacherTimeText', 'Live');
      stat1 = { label: 'Classes', val: readText('tdMetricClassesVal', '--').replace(' Classes', ''), nav: 'my-classes' };
      stat2 = { label: 'Students', val: readText('tdMetricStudentsVal', '--').replace(' Active', ''), nav: 'students' };
      stat3 = { label: 'Today', val: readText('tdMetricAttVal', 'Pending'), nav: 'attendance' };
      ctaLabel = 'Attendance';
      ctaMod = 'attendance';
    } else {
      const cards = Array.from(document.querySelectorAll('.metric-card')).slice(0, 3);
      if (cards[0]) stat1 = { label: cleanText((cards[0].querySelector('.metric-label') || {}).textContent) || 'Overview', val: cleanText((cards[0].querySelector('.metric-value, h3') || {}).textContent) || '--', nav: '' };
      if (cards[1]) stat2 = { label: cleanText((cards[1].querySelector('.metric-label') || {}).textContent) || 'Status', val: cleanText((cards[1].querySelector('.metric-value, h3') || {}).textContent) || '--', nav: '' };
      if (cards[2]) stat3 = { label: cleanText((cards[2].querySelector('.metric-label') || {}).textContent) || 'Updates', val: cleanText((cards[2].querySelector('.metric-value, h3') || {}).textContent) || '--', nav: '' };
    }

    const viewDash = document.getElementById('view-dashboard');
    if (viewDash && !viewDash.classList.contains('active')) {
      hero.style.display = 'none';
      return;
    }
    hero.style.display = '';

    const sig = [greeting, metaLine, liveTime, stat1.val, stat2.val, stat3.val, progressPct].join('|');
    if (hero.__lastSig === sig) return;
    hero.__lastSig = sig;

    hero.innerHTML =
      '<div class="nordic-today-top">' +
        '<div>' +
          '<h1 class="nordic-today-title">' + escapeHtml(greeting) + '</h1>' +
          '<p class="nordic-today-meta">' + escapeHtml(metaLine) + '</p>' +
        '</div>' +
        '<button type="button" class="nordic-pill-cta" data-sv-jump="' + escapeHtml(ctaMod) + '">' +
          '<i class="fa-solid fa-plus"></i><span>' + escapeHtml(ctaLabel) + '</span>' +
        '</button>' +
      '</div>' +
      '<div class="nordic-session-card">' +
        '<div class="nordic-card-top">' +
          '<span class="nordic-live-chip"><span class="nordic-live-dot"></span>Live</span>' +
          '<span class="nordic-net-val">' + escapeHtml(liveTime) + '</span>' +
        '</div>' +
        '<div class="nordic-stats-3">' +
          '<button type="button" class="nordic-stat-box" data-sv-jump="' + escapeHtml(stat1.nav) + '">' +
            '<span class="nordic-stat-label">' + escapeHtml(stat1.label) + '</span>' +
            '<span class="nordic-stat-val">' + escapeHtml(stat1.val) + '</span>' +
          '</button>' +
          '<button type="button" class="nordic-stat-box" data-sv-jump="' + escapeHtml(stat2.nav) + '">' +
            '<span class="nordic-stat-label">' + escapeHtml(stat2.label) + '</span>' +
            '<span class="nordic-stat-val">' + escapeHtml(stat2.val) + '</span>' +
          '</button>' +
          '<button type="button" class="nordic-stat-box" data-sv-jump="' + escapeHtml(stat3.nav) + '">' +
            '<span class="nordic-stat-label">' + escapeHtml(stat3.label) + '</span>' +
            '<span class="nordic-stat-val">' + escapeHtml(stat3.val) + '</span>' +
          '</button>' +
        '</div>' +
        '<div class="nordic-progress-track"><div class="nordic-progress-fill" style="width:' + Math.min(100, Math.max(8, progressPct)) + '%;"></div></div>' +
        '<div class="nordic-card-footer">' +
          '<div class="nordic-chip-row">' +
            '<button type="button" class="nordic-mini-pill" data-sv-jump="attendance"><i class="fa-solid fa-clipboard-check"></i> Attendance</button>' +
            '<button type="button" class="nordic-mini-pill" data-sv-jump="timetable"><i class="fa-solid fa-calendar-days"></i> Timetable</button>' +
            '<button type="button" class="nordic-mini-pill" data-sv-jump="' + (isTeacher ? 'my-classes' : 'academics') + '"><i class="fa-solid fa-book-open"></i> ' + (isTeacher ? 'Classes' : 'Academics') + '</button>' +
          '</div>' +
        '</div>' +
      '</div>';

    hero.querySelectorAll('[data-sv-jump]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const mod = btn.getAttribute('data-sv-jump');
        if (!mod) return;
        const link = document.querySelector('.portal-sidebar .nav-item[data-module="' + mod + '"] a.nav-link, #teacherSidebarMenu .nav-item[data-module="' + mod + '"] a.nav-link');
        if (link) {
          link.click();
          syncActiveState(mod);
        } else if (window.teacherApp && typeof window.teacherApp.navigateTo === 'function') {
          window.teacherApp.navigateTo(mod);
        } else if (window.portalApp && typeof window.portalApp.navigateTo === 'function') {
          window.portalApp.navigateTo(mod);
        }
      });
    });
  }

  /* ---------- 4. Floating Glass Pill Dock + App Drawer (DESIGN.md Section 5) ---------- */
  function collectPortalNavItems() {
    const items = [];
    const seen = new Set();
    const navNodes = document.querySelectorAll('.portal-sidebar .nav-item[data-module], .sidebar-nav .nav-item[data-module]');

    navNodes.forEach(function (node) {
      if (node.style && node.style.display === 'none') return;
      const mod = node.getAttribute('data-module');
      const link = node.querySelector(':scope > a.nav-link, a.nav-link');
      if (!mod || !link || seen.has(mod)) return;
      seen.add(mod);

      const iconEl = link.querySelector('i');
      const labelEl = link.querySelector('span');
      const label = cleanText(labelEl ? labelEl.textContent : link.textContent) || mod;
      const shortLabel = label.split(/\s+/)[0].replace(/&.*/, '');

      items.push({
        module: mod,
        label: label,
        shortLabel: shortLabel.length > 9 ? shortLabel.slice(0, 8) + '…' : shortLabel,
        iconClass: iconEl ? iconEl.className : 'fa-solid fa-grid-2',
        link: link
      });
    });

    return items;
  }

  function buildMobileChrome() {
    const navItems = collectPortalNavItems();
    if (navItems.length === 0) return;
    if (document.getElementById('svMobileBottomBar')) return;

    const primaryItems = navItems.slice(0, 4);
    const bar = document.createElement('nav');
    bar.id = 'svMobileBottomBar';
    bar.setAttribute('aria-label', 'Mobile Navigation');

    primaryItems.forEach(function (item) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sv-mb-item' + (item.link.classList.contains('active') ? ' active' : '');
      btn.setAttribute('data-sv-mod', item.module);
      btn.innerHTML = '<i class="' + escapeHtml(item.iconClass) + '"></i><span>' + escapeHtml(item.shortLabel) + '</span>';
      btn.addEventListener('click', function () {
        closeDrawer();
        item.link.click();
        syncActiveState(item.module);
      });
      bar.appendChild(btn);
    });

    const moreBtn = document.createElement('button');
    moreBtn.type = 'button';
    moreBtn.className = 'sv-mb-item';
    moreBtn.id = 'svMobileMoreBtn';
    moreBtn.innerHTML = '<i class="fa-solid fa-grip"></i><span>More</span><span class="sv-mb-dot" id="svMoreNotifDot" style="display:none;"></span>';
    moreBtn.addEventListener('click', toggleDrawer);
    bar.appendChild(moreBtn);

    const backdrop = document.createElement('div');
    backdrop.id = 'svMobileAppDrawerBackdrop';
    backdrop.addEventListener('click', closeDrawer);

    const drawer = document.createElement('aside');
    drawer.id = 'svMobileAppDrawer';
    drawer.setAttribute('aria-label', 'All Portal Modules');
    drawer.innerHTML =
      '<div class="sv-drawer-handle"></div>' +
      '<div class="sv-drawer-header">' +
        '<h4>All Modules</h4>' +
        '<button type="button" class="sv-drawer-close" aria-label="Close"><i class="fa-solid fa-xmark"></i></button>' +
      '</div>' +
      '<div class="sv-drawer-grid"></div>';

    drawer.querySelector('.sv-drawer-close').addEventListener('click', closeDrawer);
    const grid = drawer.querySelector('.sv-drawer-grid');

    navItems.forEach(function (item) {
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'sv-drawer-tile' + (item.link.classList.contains('active') ? ' active' : '');
      tile.setAttribute('data-sv-mod', item.module);
      tile.innerHTML = '<i class="' + escapeHtml(item.iconClass) + '"></i><span>' + escapeHtml(item.label) + '</span>';
      tile.addEventListener('click', function () {
        closeDrawer();
        item.link.click();
        syncActiveState(item.module);
      });
      grid.appendChild(tile);
    });

    document.body.appendChild(bar);
    document.body.appendChild(backdrop);
    document.body.appendChild(drawer);

    navItems.forEach(function (item) {
      item.link.addEventListener('click', function () {
        syncActiveState(item.module);
      });
    });
  }

  function syncActiveState(activeModule) {
    document.querySelectorAll('#svMobileBottomBar .sv-mb-item[data-sv-mod], #svMobileAppDrawer .sv-drawer-tile[data-sv-mod]').forEach(function (el) {
      el.classList.toggle('active', el.getAttribute('data-sv-mod') === activeModule);
    });
    const hero = document.getElementById('svNordicHeroCard');
    if (hero) {
      hero.style.display = (!activeModule || activeModule === 'dashboard') ? '' : 'none';
    }
  }

  function openDrawer() {
    const bd = document.getElementById('svMobileAppDrawerBackdrop');
    const dr = document.getElementById('svMobileAppDrawer');
    if (bd) bd.classList.add('open');
    if (dr) dr.classList.add('open');
  }

  function closeDrawer() {
    const bd = document.getElementById('svMobileAppDrawerBackdrop');
    const dr = document.getElementById('svMobileAppDrawer');
    if (bd) bd.classList.remove('open');
    if (dr) dr.classList.remove('open');
  }

  function toggleDrawer() {
    const dr = document.getElementById('svMobileAppDrawer');
    if (dr && dr.classList.contains('open')) closeDrawer();
    else openDrawer();
  }

  /* ---------- 5. Keyboard-Aware Dock Hiding (DESIGN.md Section 5) ---------- */
  function bindKeyboardAwareness() {
    document.addEventListener('focusin', function (e) {
      if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) {
        document.body.classList.add('sv-keyboard-open');
      }
    });
    document.addEventListener('focusout', function () {
      setTimeout(function () {
        const ae = document.activeElement;
        if (!ae || !/^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) {
          document.body.classList.remove('sv-keyboard-open');
        }
      }, 120);
    });
    if (window.visualViewport) {
      const baseH = window.visualViewport.height;
      window.visualViewport.addEventListener('resize', function () {
        const shrunk = (baseH - window.visualViewport.height) > 140;
        document.body.classList.toggle('sv-keyboard-open', shrunk);
      });
    }
  }

  function init() {
    buildMobileChrome();
    buildOrSyncNordicHero();
    enhanceTables();
    bindKeyboardAwareness();

    const contentRoot = document.querySelector('.portal-content') || document.body;
    if (contentRoot && typeof MutationObserver !== 'undefined') {
      let timer = null;
      const observer = new MutationObserver(function () {
        clearTimeout(timer);
        timer = setTimeout(function () {
          enhanceTables();
          buildOrSyncNordicHero();
        }, 180);
      });
      observer.observe(contentRoot, { childList: true, subtree: true });
    }

    setInterval(function () {
      if (window.innerWidth <= 768) buildOrSyncNordicHero();
    }, 3000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.SriVidyaMobileUI = {
    enhanceTables: enhanceTables,
    buildOrSyncNordicHero: buildOrSyncNordicHero,
    openDrawer: openDrawer,
    closeDrawer: closeDrawer,
    closeInspectSheet: closeInspectSheet
  };
})();
