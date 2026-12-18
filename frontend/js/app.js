
document.addEventListener('DOMContentLoaded', () => {
  initThemeToggle();
  initLanguageSelector();
  initMobileMenu();
  initSubTabs();
  initHashRouter();
  initAdmissionForm();
  initStatusChecker();
  initGallery();
  initNotices();
  initDownloads();
  initContactForm();
  initPortalDropdown();
  initPublicAcademicCalendar();
  initHeroFacilitySwitcher();
  initAppointments();
});

function initAppointments() {
  const form = document.getElementById('appointmentRequestForm') || document.getElementById('publicAppointmentForm');
  const passContainer = document.getElementById('aptSuccessPass');
  const dateInput = document.getElementById('aptDate');

  if (dateInput) {
    const today = new Date().toISOString().split('T')[0];
    dateInput.min = today;
  }

  if (!form) return;

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const nameEl = document.getElementById('aptVisitorName');
    const phoneEl = document.getElementById('aptVisitorPhone');
    const emailEl = document.getElementById('aptVisitorEmail');
    const studentEl = document.getElementById('aptStudentInfo');
    const officialEl = document.getElementById('aptOfficialSelect');
    const purposeEl = document.getElementById('aptPurposeSelect');
    const dateEl = document.getElementById('aptDate');
    const timeSlotEl = document.getElementById('aptTimeSlot');
    const notesEl = document.getElementById('aptNotes');

    const name = nameEl ? nameEl.value.trim() : '';
    const phone = phoneEl ? phoneEl.value.trim() : '';
    const email = emailEl ? emailEl.value.trim() : '';
    const student = studentEl ? studentEl.value.trim() : '';
    const official = officialEl ? officialEl.value : '';
    const purpose = purposeEl ? purposeEl.value : '';
    const date = dateEl ? dateEl.value : '';
    const timeSlot = timeSlotEl ? timeSlotEl.value : '';
    const notes = notesEl ? notesEl.value.trim() : '';

    if (!name || !phone || !official || !purpose || !date || !timeSlot) {
      showToast('Please complete all mandatory fields with valid information.', 'error');
      return;
    }

    const aptId = 'SV-APT-' + Math.floor(1000 + Math.random() * 9000);
    const appointmentRecord = {
      aptId,
      name,
      phone,
      email,
      student,
      official,
      purpose,
      date,
      timeSlot,
      notes,
      status: 'Confirmed',
      bookedAt: new Date().toISOString()
    };

    try {
      const existing = JSON.parse(localStorage.getItem('sv_public_appointments') || '[]');
      existing.unshift(appointmentRecord);
      localStorage.setItem('sv_public_appointments', JSON.stringify(existing));
    } catch(err) {}

    if (passContainer) {
      passContainer.innerHTML = `
        <div style="font-size: 2.2rem; color: #8A6116; margin-bottom: 0.5rem;"><i class="fa-solid fa-circle-check"></i></div>
        <h4>Appointment Requested Successfully!</h4>
        <p style="color: #8A6116; font-size: 0.9rem; margin-bottom: 0.5rem;">Your meeting request has been recorded. Please save your reference pass:</p>
        <div class="apt-pass-id">${aptId}</div>
        <div style="text-align: left; background: #FFFFFF; padding: 1rem 1.25rem; border-radius: 12px; margin-top: 1rem; font-size: 0.85rem; color: #4A5568; line-height: 1.6;">
          <div><strong>Official:</strong> ${official}</div>
          <div><strong>Date &amp; Time:</strong> ${date} (${timeSlot})</div>
          <div><strong>Visitor:</strong> ${name} (${phone})</div>
          <div><strong>Purpose:</strong> ${purpose}</div>
          <div style="margin-top: 0.5rem; color: #8A6116; font-weight: 700;"><i class="fa-solid fa-bell"></i> An SMS confirmation has been scheduled for your mobile number.</div>
        </div>
        <button type="button" class="btn btn-outline btn-sm" id="btnBookAnotherApt" style="margin-top: 1rem;">
          <i class="fa-solid fa-rotate-left"></i> Book Another Appointment
        </button>
      `;
      passContainer.style.display = 'block';
      passContainer.scrollIntoView({ behavior: 'smooth' });

      const bookAnotherBtn = document.getElementById('btnBookAnotherApt');
      if (bookAnotherBtn) {
        bookAnotherBtn.addEventListener('click', () => {
          passContainer.style.display = 'none';
          form.reset();
        });
      }
    }

    showToast('Appointment ' + aptId + ' booked successfully!', 'success');
  });
}

function initHeroFacilitySwitcher() {
  const heroCard = document.getElementById('heroCardWrapper');
  const heroImg = document.getElementById('heroCampusImg');
  const captionText = document.getElementById('heroCaptionText');
  const tabs = document.querySelectorAll('.hero-facility-switcher .facility-tab');
  if (!heroImg || !tabs.length) return;

  let currentIndex = 0;
  let timer = null;
  let isHovered = false;

  function switchTab(index) {
    if (index < 0 || index >= tabs.length) index = 0;
    currentIndex = index;

    tabs.forEach((tab, i) => {
      tab.classList.toggle('active', i === currentIndex);
    });

    const activeTab = tabs[currentIndex];
    const newSrc = activeTab.getAttribute('data-img');
    const newCaption = activeTab.getAttribute('data-caption');

    heroImg.style.opacity = '0.35';
    heroImg.style.transform = 'scale(0.98)';
    setTimeout(() => {
      heroImg.src = newSrc;
      if (captionText && newCaption) {
        captionText.textContent = newCaption;
      }
      heroImg.style.opacity = '1';
      heroImg.style.transform = 'scale(1)';
    }, 180);
  }

  tabs.forEach((tab, idx) => {
    tab.addEventListener('click', (e) => {
      e.preventDefault();
      switchTab(idx);
      if (timer) {
        clearInterval(timer);
        timer = setInterval(() => {
          if (!isHovered) switchTab((currentIndex + 1) % tabs.length);
        }, 5000);
      }
    });
  });

  if (heroCard) {
    heroCard.addEventListener('mouseenter', () => { isHovered = true; });
    heroCard.addEventListener('mouseleave', () => { isHovered = false; });
  }

  timer = setInterval(() => {
    if (!isHovered) {
      switchTab((currentIndex + 1) % tabs.length);
    }
  }, 5000);
}

function initPublicAcademicCalendar() {
  const tbody = document.getElementById('publicAcademicCalendarBody');
  if (!tbody) return;

  const defaults = [
    { date: '01 Jun 2026', event: 'School reopening and orientation', classes: 'All classes', owner: 'Administration', status: 'Completed' },
    { date: '15 Jul 2026', event: 'Formative Assessment 1', classes: 'I-X', owner: 'Academic Coordinator', status: 'Completed' },
    { date: '05-15 Oct 2026', event: 'Dasara vacation', classes: 'All classes', owner: 'School Office', status: 'Scheduled' },
    { date: '02-10 Dec 2026', event: 'Summative Assessment 1', classes: 'III-X', owner: 'Examination Cell', status: 'Scheduled' }
  ];

  const escapeHtml = value => String(value == null ? '' : value).replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
  }[character]));

  function render() {
    let records = defaults;
    try {
      const saved = JSON.parse(localStorage.getItem('sv_academic_calendar') || 'null');
      if (Array.isArray(saved) && saved.length) records = saved;
    } catch (error) {
      console.warn('Unable to load the shared academic calendar.', error);
    }
    tbody.innerHTML = records.map(record => `
      <tr>
        <td><strong>${escapeHtml(record.date)}</strong></td>
        <td>${escapeHtml(record.event)}</td>
        <td>${escapeHtml(record.classes)}</td>
        <td>${escapeHtml(record.owner)}</td>
        <td><span class="calendar-status-${escapeHtml(record.status).toLowerCase()}">${escapeHtml(record.status)}</span></td>
      </tr>
    `).join('');
  }

  render();
  window.addEventListener('storage', event => {
    if (event.key === 'sv_academic_calendar') render();
  });
}

function showToast(message, type = 'success') {
  let container = document.querySelector('.toast-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = `toast ${type === 'error' ? 'toast-error' : type === 'info' ? 'toast-info' : ''}`;
  
  let iconClass = 'fa-circle-check';
  if (type === 'error') iconClass = 'fa-circle-exclamation';
  if (type === 'info') iconClass = 'fa-circle-info';

  toast.innerHTML = `
    <i class="fa-solid ${iconClass}"></i>
    <div>${message}</div>
  `;

  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(100%)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => {
      if (typeof toast.remove === 'function') {
        toast.remove();
      } else if (toast.parentNode) {
        toast.parentNode.removeChild(toast);
      }
    }, 300);
  }, 4000);
}

function initMobileMenu() {
  const toggleBtn = document.getElementById('mobileMenuToggle');
  const navMenu = document.getElementById('mainNavMenu');

  if (toggleBtn && navMenu) {
    toggleBtn.addEventListener('click', () => {
      navMenu.classList.toggle('open');
      const icon = toggleBtn.querySelector('i');
      if (icon) {
        icon.classList.toggle('fa-bars');
        icon.classList.toggle('fa-xmark');
      }
    });

    const dropdownItems = navMenu.querySelectorAll('.has-dropdown');
    dropdownItems.forEach(item => {
      const link = item.querySelector('.nav-link');
      link.addEventListener('click', (e) => {
        if (window.innerWidth <= 1100) {
          e.preventDefault();
          item.classList.toggle('open-dropdown');
        }
      });
    });

    const menuLinks = navMenu.querySelectorAll('a:not(.has-dropdown > .nav-link)');
    menuLinks.forEach(link => {
      link.addEventListener('click', () => {
        if (window.innerWidth <= 1100 && navMenu.classList.contains('open')) {
          navMenu.classList.remove('open');
          const icon = toggleBtn.querySelector('i');
          if (icon) {
            icon.classList.add('fa-bars');
            icon.classList.remove('fa-xmark');
          }
        }
      });
    });

    document.addEventListener('click', (e) => {
      if (!navMenu.contains(e.target) && !toggleBtn.contains(e.target) && navMenu.classList.contains('open')) {
        navMenu.classList.remove('open');
        const icon = toggleBtn.querySelector('i');
        if (icon) {
          icon.classList.add('fa-bars');
          icon.classList.remove('fa-xmark');
        }
      }
    });
  }
}

function initSubTabs() {
  const tabContainers = document.querySelectorAll('.tabs-wrapper');

  tabContainers.forEach(container => {
    const buttons = container.querySelectorAll('.sub-tabs-nav .tab-btn');
    const panes = container.querySelectorAll('.tab-pane');

    buttons.forEach(btn => {
      btn.addEventListener('click', () => {
        const targetId = btn.getAttribute('data-tab');

        buttons.forEach(b => b.classList.remove('active'));
        panes.forEach(p => p.classList.remove('active'));

        btn.classList.add('active');
        const targetPane = container.querySelector(`#${targetId}`);
        if (targetPane) {
          targetPane.classList.add('active');
        }
      });
    });
  });
}

function initHashRouter() {
  const ALIAS_TABS = {
    'admissions-enquiry': { section: 'admissions', tab: 'tab-adm-apply' },
    'admissions-process': { section: 'admissions', tab: 'tab-adm-process' },
    'admissions-eligibility': { section: 'admissions', tab: 'tab-adm-eligibility' },
    'admissions-documents': { section: 'admissions', tab: 'tab-adm-documents' },
    'admissions-status': { section: 'admissions', tab: 'tab-adm-status' },
    'about-profile': { section: 'about', tab: 'tab-profile' },
    'about-principal': { section: 'about', tab: 'tab-principal' },
    'about-vision': { section: 'about', tab: 'tab-vision' },
    'about-infrastructure': { section: 'about', tab: 'tab-infrastructure' },
    'academics-classes': { section: 'academics', tab: 'tab-classes' },
    'academics-curriculum': { section: 'academics', tab: 'tab-curriculum' },
    'academics-approach': { section: 'academics', tab: 'tab-approach' },
    'academics-calendar': { section: 'academics', tab: 'tab-calendar' },
  };

  function handleHash() {
    const rawHash = window.location.hash ? window.location.hash.substring(1) : '';
    if (!rawHash) return;

    if (ALIAS_TABS[rawHash]) {
      const { section, tab } = ALIAS_TABS[rawHash];
      const sectionEl = document.getElementById(section);
      if (sectionEl) {
        sectionEl.scrollIntoView({ behavior: 'smooth' });
        const targetBtn = sectionEl.querySelector(`.tab-btn[data-tab="${tab}"]`);
        if (targetBtn) targetBtn.click();
      }
      return;
    }

    const directEl = document.getElementById(rawHash);
    if (directEl) {
      directEl.scrollIntoView({ behavior: 'smooth' });
      return;
    }

    if (rawHash.includes('-')) {
      const parts = rawHash.split('-');
      const sectionId = parts[0];
      const subTabId = parts.slice(1).join('-');

      const sectionEl = document.getElementById(sectionId);
      if (sectionEl) {
        sectionEl.scrollIntoView({ behavior: 'smooth' });
        const targetBtn = sectionEl.querySelector(`.tab-btn[data-tab="tab-${subTabId}"], .tab-btn[data-tab="tab-adm-${subTabId}"], .tab-btn[data-tab="${subTabId}"]`);
        if (targetBtn) {
          targetBtn.click();
        }
      }
    }
  }

  window.addEventListener('hashchange', handleHash);
  if (window.location.hash) {
    setTimeout(handleHash, 250);
  }
}

const INITIAL_ADMISSIONS_REGISTER = [];
const sampleApplications = [];

function initAdmissionForm() {
  const form = document.getElementById('onlineAdmissionForm');
  const receiptModal = document.getElementById('receiptModal');
  const printBtn = document.getElementById('printReceiptBtn');
  const submitBtn = document.getElementById('submitAdmissionBtn') || document.getElementById('submitApplicationBtn');
  const nextBtn = document.getElementById('nextAdmissionStep');
  const backBtn = document.getElementById('backAdmissionStep');
  const openReceiptBtn = document.getElementById('openReceiptBtn');
  const reviewSummary = document.getElementById('admissionReviewSummary');
  const admissionSteps = document.querySelectorAll('[data-admission-step]');
  const admissionPanels = document.querySelectorAll('[data-admission-panel]');
  const isMultiStep = admissionPanels.length > 0 && !!nextBtn;
  let currentStep = 1;

  function setAdmissionStep(stepNum) {
    if (!isMultiStep) return;
    currentStep = Number(stepNum);
    admissionPanels.forEach(panel => {
      panel.hidden = Number(panel.getAttribute('data-admission-panel')) !== currentStep;
    });
    admissionSteps.forEach(step => {
      const num = Number(step.getAttribute('data-admission-step'));
      step.classList.toggle('active', num === currentStep);
      step.classList.toggle('completed', num < currentStep);
      step.setAttribute('aria-current', num === currentStep ? 'step' : 'false');
    });
  }

  if (isMultiStep) {
    setAdmissionStep(1);
  }

  function fieldValue(id, altId, fallback = 'Not provided') {
    const field = document.getElementById(id) || (altId ? document.getElementById(altId) : null);
    return field && field.value && field.value.trim() ? field.value.trim() : fallback;
  }

  function renderReviewSummary() {
    if (!reviewSummary) return;
    const values = [
      ['Student name', fieldValue('studentName', 'admStudentName')],
      ['Date of birth', fieldValue('studentDob', 'admDob')],
      ['Gender', fieldValue('studentGender', 'admGender')],
      ['Class applying for', fieldValue('seekingClass', 'admGrade')],
      ['Parent / guardian', fieldValue('parentName', 'admParentName')],
      ['Mobile number', fieldValue('parentPhone', 'admPhone')],
      ['Email address', fieldValue('parentEmail', 'admEmail')],
      ['Previous school', fieldValue('previousSchool', 'admPrevSchool')],
      ['Residential address', fieldValue('residentialAddress', 'admAddress')]
    ];
    reviewSummary.innerHTML = values.map(([label, value]) => `
      <div class="admission-review-item">
        <span>${label}</span>
        <strong>${value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[character]))}</strong>
      </div>
    `).join('');
  }

  if (nextBtn) {
    nextBtn.addEventListener('click', () => {
      if (!form.reportValidity()) return;
      renderReviewSummary();
      currentStep = 2;
      setAdmissionStep(currentStep);
    });
  }

  if (backBtn) {
    backBtn.addEventListener('click', () => {
      currentStep = 1;
      setAdmissionStep(currentStep);
    });
  }

  if (form) {
    form.addEventListener('input', () => {
      if (isMultiStep && currentStep === 1 && submitBtn && !submitBtn.disabled) setAdmissionStep(1);
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (isMultiStep && currentStep !== 2) return;

      const studentName = fieldValue('studentName', 'admStudentName', '');
      const dob = fieldValue('studentDob', 'admDob', '');
      const gender = fieldValue('studentGender', 'admGender', '');
      const grade = fieldValue('seekingClass', 'admGrade', '');
      const parentName = fieldValue('parentName', 'admParentName', '');
      const phone = fieldValue('parentPhone', 'admPhone', '');
      const email = fieldValue('parentEmail', 'admEmail', '');
      const address = fieldValue('residentialAddress', 'admAddress', '');
      const prevSchool = fieldValue('previousSchool', 'admPrevSchool', '');

      if (!studentName || !grade || !parentName || !phone) {
        showToast('Please fill in all mandatory fields with valid details.', 'error');
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Submitting application...';
      }
      await new Promise(resolve => requestAnimationFrame(resolve));

      const currentYear = new Date().getFullYear();

      if (!window.ApiClient || !window.ApiClient.admissions || typeof window.ApiClient.admissions.submitApplication !== 'function') {
        showToast('Admission service is unavailable. Please refresh and try again.', 'error');
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Submit Admission Enquiry';
        }
        return;
      }

      let apiRes;
      try {
        apiRes = await window.ApiClient.admissions.submitApplication({
          studentName,
          dob: dob || '2015-05-15',
          gender: gender || 'Male',
          applyingClass: grade.replace(/\D/g, '') || '1',
          academicYear: `${currentYear}-${currentYear + 1}`,
          parentName,
          phone,
          email,
          prevSchool,
          address
        });
      } catch (err) {
        console.error('[submitApplication API error]:', err);
        showToast(err.message || 'Could not submit admission application. Please try again.', 'error');
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Submit Admission Enquiry';
        }
        return;
      }

      const savedApp = (apiRes && apiRes.data && (apiRes.data.application || apiRes.data)) || {};
      const authoritativeAppId = (apiRes && apiRes.data && apiRes.data.applicationNumber) || savedApp.applicationNumber;
      if (!authoritativeAppId) {
        showToast('Server did not return an Application Reference Number. Please contact the school office.', 'error');
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Submit Admission Enquiry';
        }
        return;
      }

      const newRecord = {
        _id: savedApp._id,
        appId: authoritativeAppId,
        applicationNumber: authoritativeAppId,
        studentName: savedApp.studentName || studentName,
        name: savedApp.studentName || studentName,
        dob: dob || '2015-05-15',
        gender: savedApp.gender || gender || 'Male',
        grade,
        class: savedApp.applyingClass || grade.replace(/class/i, '').trim(),
        parentName: savedApp.parentName || parentName,
        parent: savedApp.parentName || parentName,
        phone: savedApp.phone || phone,
        email: savedApp.email || email || '—',
        prevSchool: savedApp.prevSchool || prevSchool || 'Fresh Admission',
        address: savedApp.address || address || '—',
        score: 'Awaiting Entrance / Direct Admission',
        docStatus: 'Documents Submitted Online',
        status: savedApp.status || 'SUBMITTED',
        statusStep: 2,
        interviewDate: savedApp.reviewerRemarks || 'To be scheduled within 3 working days',
        submissionDate: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
        submissionTime: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
        submittedAt: savedApp.createdAt || new Date().toISOString()
      };

      sampleApplications.unshift(newRecord);
      try {
        let allApps = [];
        const existingStored = localStorage.getItem('sv_applications');
        if (existingStored) {
          allApps = JSON.parse(existingStored);
          if (!Array.isArray(allApps)) allApps = [];
        }
        allApps.unshift(newRecord);
        localStorage.setItem('sv_applications', JSON.stringify(allApps));
        localStorage.setItem('sv_new_admission_alert', JSON.stringify({
          appId: authoritativeAppId,
          applicationNumber: authoritativeAppId,
          studentName: newRecord.studentName,
          grade,
          timestamp: Date.now()
        }));

        window.dispatchEvent(new Event('storage'));
      } catch (err) {
        console.warn('LocalStorage save error:', err);
      }

      const rcAppId = document.getElementById('receiptAppId');
      if (rcAppId) {
        rcAppId.textContent = authoritativeAppId;
        rcAppId.dataset.applicationNumber = authoritativeAppId;
      }

      const copyBtn = document.getElementById('copyAppIdBtn');
      const copyText = document.getElementById('copyAppIdText');
      if (copyBtn) {
        copyBtn.onclick = () => {
          const textToCopy = (rcAppId && rcAppId.dataset.applicationNumber) || authoritativeAppId;
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(textToCopy).then(() => {
              if (copyText) copyText.textContent = 'Copied!';
              showToast(`Copied Application Number: ${textToCopy}`, 'info');
              setTimeout(() => {
                if (copyText) copyText.textContent = 'Copy Application Number';
              }, 2500);
            }).catch(() => {
              showToast(`Application Number: ${textToCopy}`, 'info');
            });
          } else {
            showToast(`Application Number: ${textToCopy}`, 'info');
          }
        };
      }

      if (isMultiStep) {
        currentStep = 3;
        setAdmissionStep(currentStep);
      }
      const inlineReference = document.getElementById('inlineAdmissionReference');
      if (inlineReference) inlineReference.textContent = authoritativeAppId;
      if (openReceiptBtn) openReceiptBtn.onclick = () => {
        if (rcAppId) rcAppId.textContent = authoritativeAppId;
        if (receiptModal) receiptModal.classList.add('active');
      };

      if (receiptModal) {
        if (rcAppId) rcAppId.textContent = authoritativeAppId;
        receiptModal.classList.add('active');
      }

      showToast(`Application successfully registered! Reference Number: ${authoritativeAppId}`, 'success');

      form.reset();
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Submit Admission Enquiry';
      }
    });
  }

  document.querySelectorAll('.modal-close-trigger').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.modal-overlay').forEach(modal => modal.classList.remove('active'));
    });
  });

  if (printBtn) {
    printBtn.addEventListener('click', () => {
      window.print();
    });
  }
}

function initStatusChecker() {
  const checkBtn = document.getElementById('btnCheckStatus') || document.getElementById('checkStatusBtn');
  const searchInput = document.getElementById('statusSearchInput');
  const resultCard = document.getElementById('statusResultArea') || document.getElementById('statusResultCard');

  try {
    const saved = localStorage.getItem('sv_applications');
    if (saved) {
      const parsed = JSON.parse(saved);
      parsed.forEach(item => {
        if (!sampleApplications.some(a => a.appId === item.appId)) {
          sampleApplications.push(item);
        }
      });
    }
  } catch (err) {}

  async function performSearch() {
    const query = searchInput.value.trim().toUpperCase();
    if (!query) {
      showToast('Please enter an Application ID (e.g. SV202600007) or Phone Number.', 'error');
      return;
    }

    let currentApplications = [...INITIAL_ADMISSIONS_REGISTER, ...sampleApplications];
    try {
      const saved = localStorage.getItem('sv_applications');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          parsed.forEach(storedItem => {
            const sid = (storedItem.appId || storedItem.applicationNumber || '').toUpperCase();
            const existingIdx = currentApplications.findIndex(a => {
              const aid = (a.appId || a.applicationNumber || '').toUpperCase();
              return aid === sid;
            });
            if (existingIdx !== -1) {
              currentApplications[existingIdx] = { ...currentApplications[existingIdx], ...storedItem };
            } else {
              currentApplications.unshift(storedItem);
            }
          });
        }
      }
    } catch (e) {}

    const match = currentApplications.find(app => {
      const aid = (app.appId || app.applicationNumber || '').toUpperCase();
      const phone = (app.phone || '').trim();
      return aid === query || phone === query;
    });

    if (window.ApiClient && match && match.appId && match.phone) {
      try {
        const liveRes = await window.ApiClient.admissions.checkStatus(match.appId, match.phone);
        if (liveRes && liveRes.data) {
          const liveData = liveRes.data;
          match.status = liveData.status || match.status;
          if (liveData.reviewerRemarks) {
            match.interviewDate = liveData.reviewerRemarks;
          }
          if (liveData.status === 'APPROVED') match.statusStep = 4;
          else if (liveData.status === 'UNDER_REVIEW' || liveData.status === 'DOCUMENT_VERIFICATION') match.statusStep = 3;
          else if (liveData.status === 'SUBMITTED') match.statusStep = 2;
        }
      } catch (err) {
        console.warn('[Admissions checkStatus API notice]:', err.message);
      }
    }

    if (match) {
      const isApproved = (match.status || '').toLowerCase().includes('approved') || match.statusStep >= 4;
      const statusStep = isApproved ? 4 : (match.statusStep || 2);
      const approverText = match.approvedBy || 'Principal / Vice Principal';

      resultCard.style.display = 'block';
      resultCard.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 1.25rem; flex-wrap: wrap; gap: 0.5rem;">
          <div>
            <span class="receipt-app-id" style="font-size: 1.15rem; font-weight: 800;">${match.appId || match.applicationNumber}</span>
            <h4 style="font-family: var(--font-heading); font-size: 1.35rem; margin-top: 0.35rem; color: var(--color-text-dark);">${match.studentName || match.name}</h4>
            <div style="font-size: 0.9rem; color: var(--color-text-muted);">Class: <strong>${match.grade || match.class}</strong> | Parent: ${match.parentName || match.parent}</div>
          </div>
          <span style="background-color: var(--color-primary-tint); color: var(--color-primary-dark); font-weight: 700; padding: 0.35rem 0.85rem; border-radius: 999px; font-size: 0.82rem;">
            Submitted: ${match.submissionDate || 'Recently'}
          </span>
        </div>

        ${isApproved ? `
          <div style="background: #FFFFFF; border-radius: 12px; padding: 1.35rem; border: 2px solid #B48327; margin-bottom: 1.25rem; box-shadow: 0 4px 14px rgba(180, 131, 39, 0.12);">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.6rem; flex-wrap: wrap; gap: 0.5rem;">
              <span style="font-size: 0.82rem; font-weight: 700; color: #8A6116; text-transform: uppercase; letter-spacing: 0.5px;">Official Admission Decision</span>
              <span style="background: #FBF3DB; color: #8A6116; font-weight: 700; padding: 0.25rem 0.75rem; border-radius: 999px; font-size: 0.85rem; border: 1px solid rgba(180, 131, 39, 0.3);">
                <i class="fa-solid fa-circle-check"></i> Approved & Confirmed
              </span>
            </div>
            <div style="font-size: 1.2rem; font-weight: 800; color: #8A6116; margin-bottom: 0.75rem;">
              <i class="fa-solid fa-award" style="margin-right: 0.4rem;"></i> ${match.status || 'Approved by Principal / Vice Principal - Admission Confirmed'}
            </div>
            <div style="background: #FBF3DB; border-left: 4px solid #B48327; padding: 0.9rem 1.1rem; border-radius: 6px; font-size: 0.92rem; color: #8A6116; line-height: 1.6;">
              <strong>Confirmation Notice:</strong> Congratulations! Your application has been approved by the <strong>${approverText}</strong>. Your admission is officially confirmed to go forward in Sri Vidya E.M High School! Please visit the administrative office to complete enrollment formalities, fee payment, and collect your uniform & textbook kit.
            </div>
          </div>
        ` : `
          <div style="background: #FFFFFF; border-radius: 12px; padding: 1.35rem; border: 2px solid #B48327; margin-bottom: 1.25rem; box-shadow: 0 4px 14px rgba(180, 131, 39, 0.08);">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.6rem; flex-wrap: wrap; gap: 0.5rem;">
              <span style="font-size: 0.82rem; font-weight: 700; color: #8A6116; text-transform: uppercase; letter-spacing: 0.5px;">Current Admission Status</span>
              <span style="background: #FBF3DB; color: #B48327; font-weight: 700; padding: 0.25rem 0.75rem; border-radius: 999px; font-size: 0.85rem; border: 1px solid rgba(180, 131, 39, 0.3);">
                <i class="fa-solid fa-clock"></i> Verification In Progress
              </span>
            </div>
            <div style="font-size: 1.15rem; font-weight: 700; color: var(--color-text-dark); margin-bottom: 0.75rem;">
              <i class="fa-solid fa-file-circle-check" style="color: #B48327; margin-right: 0.4rem;"></i> ${match.status || 'Pending Principal / VP Verification'}
            </div>
            <div style="background: #FBF3DB; border-left: 4px solid #B48327; padding: 0.9rem 1.1rem; border-radius: 6px; font-size: 0.92rem; color: #8A6116; line-height: 1.6;">
              <strong>Next Action Required:</strong> After filling this form, please go to school and contact the Principal (Smt. Gorle Varalakshmi) or Vice Principal (Sri Navva Anand) with your Application Reference Number (<strong>${match.appId || match.applicationNumber}</strong>) for the confirmation of your admission. Once they approve your application, your admission will go forward in Sri Vidya E.M High School.
            </div>
          </div>
        `}

        <div style="display: flex; justify-content: space-between; font-size: 0.78rem; font-weight: 700; color: var(--color-text-muted); text-align: center; gap: 0.5rem;">
          <div style="flex: 1; padding: 0.55rem; border-radius: 6px; background: ${statusStep >= 1 ? '#FBF3DB; color: #8A6116;' : '#F4EFE6;'}">1. Submitted</div>
          <div style="flex: 1; padding: 0.55rem; border-radius: 6px; background: ${statusStep >= 2 ? '#FBF3DB; color: #8A6116;' : '#F4EFE6;'}">2. Verification</div>
          <div style="flex: 1; padding: 0.55rem; border-radius: 6px; background: ${statusStep >= 3 ? '#FBF3DB; color: #8A6116;' : '#F4EFE6;'}">3. Interaction</div>
          <div style="flex: 1; padding: 0.55rem; border-radius: 6px; background: ${statusStep >= 4 ? '#FBF3DB; color: #8A6116;' : '#F4EFE6;'}">4. Enrolled</div>
        </div>
      `;
      showToast(`Record found for ${match.studentName || match.name}`);
    } else {
      resultCard.style.display = 'block';
      resultCard.innerHTML = `
        <div style="text-align: center; padding: 1.5rem; color: var(--color-accent-red);">
          <i class="fa-solid fa-triangle-exclamation" style="font-size: 2rem; margin-bottom: 0.5rem;"></i>
          <p style="font-weight: 700;">No record found for "${query}"</p>
          <p style="font-size: 0.85rem; color: var(--color-text-muted); margin-top: 0.25rem;">Please check your Application Reference Number (e.g. <strong>SV202600007</strong>) or contact the school office.</p>
        </div>
      `;
      showToast('No matching application found.', 'error');
    }
  }

  if (checkBtn) {
    checkBtn.addEventListener('click', performSearch);
  }

  if (searchInput) {
    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') performSearch();
    });
  }

  window.addEventListener('storage', (e) => {
    if (resultCard && resultCard.style.display !== 'none' && searchInput && searchInput.value.trim()) {
      performSearch();
    }
  });
}

function initGallery() {
  const filterBtns = document.querySelectorAll('.gallery-filter-btn');
  const items = document.querySelectorAll('.gallery-item');
  const lightboxModal = document.getElementById('galleryLightboxModal');
  const lightboxImg = document.getElementById('lightboxImg');
  const lightboxCaption = document.getElementById('lightboxCaption');

  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      filterBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      const filterValue = btn.getAttribute('data-filter');

      items.forEach(item => {
        if (filterValue === 'all' || item.getAttribute('data-category') === filterValue) {
          item.style.display = 'block';
        } else {
          item.style.display = 'none';
        }
      });
    });
  });

  items.forEach(item => {
    item.addEventListener('click', () => {
      const img = item.querySelector('img');
      const caption = item.querySelector('.gallery-caption')?.textContent || 'Sri Vidya E.M High School';

      if (lightboxImg && img) {
        lightboxImg.src = img.src;
        lightboxCaption.textContent = caption;
        lightboxModal.classList.add('active');
      }
    });
  });
}

function initNotices() {
  const searchInput = document.getElementById('noticeSearchInput');
  const noticeItems = document.querySelectorAll('.notice-item');
  const filterBtns = document.querySelectorAll('.notice-filter-btn');

  function filterNotices() {
    const query = searchInput ? searchInput.value.toLowerCase().trim() : '';
    const activeFilterBtn = document.querySelector('.notice-filter-btn.active');
    const category = activeFilterBtn ? activeFilterBtn.getAttribute('data-notice-filter') : 'all';

    noticeItems.forEach(item => {
      const text = item.textContent.toLowerCase();
      const itemCategory = item.getAttribute('data-category');

      const matchesQuery = !query || text.includes(query);
      const matchesCat = category === 'all' || itemCategory === category;

      if (matchesQuery && matchesCat) {
        item.style.display = 'flex';
      } else {
        item.style.display = 'none';
      }
    });
  }

  if (searchInput) {
    searchInput.addEventListener('input', filterNotices);
  }

  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      filterBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      filterNotices();
    });
  });
}

const NOTICE_DOCUMENTS_DATABASE = {
  'admissions-circular': {
    id: 'admissions-circular',
    fileName: 'Admissions_Notification_2025-26.pdf',
    badge: 'Official Administrative Circular',
    badgeClass: 'tag-urgent',
    ref: 'SVEM/ADM/2025-26/CIR-01',
    date: '15th October 2025',
    title: 'Notification for Pre-Primary to Class X Enrollment (Academic Year 2025-26)',
    authority: 'Office of the Principal, Sri Vidya E.M High School',
    renderHtml: () => `
      <div class="notice-doc-wrapper">
        <div class="notice-doc-header">
          <img src="assets/images/school-logo.jpg" alt="Sri Vidya Logo">
          <div class="notice-doc-header-text">
            <h3>SRI VIDYA E.M HIGH SCHOOL</h3>
            <div class="school-motto">"Vidyathe Vijayam" — Knowledge Brings Victory</div>
            <div class="school-sub">Recognized by Govt. of Andhra Pradesh • English Medium Co-Educational Institution (Est. 2017)</div>
          </div>
        </div>

        <div class="notice-doc-meta-bar">
          <div class="notice-doc-meta-item"><strong>Ref No:</strong> SVEM/ADM/2025-26/CIR-01</div>
          <div class="notice-doc-meta-item"><strong>Date:</strong> 15th October 2025</div>
          <div class="notice-doc-meta-item"><span class="notice-info-tag tag-urgent">Admissions Open 2025-26</span></div>
        </div>

        <h4 class="notice-doc-title">Notification for Pre-Primary (LKG/UKG) to Class X Admissions</h4>

        <p class="notice-doc-lead">
          Sri Vidya E.M High School cordially invites prospective parents and guardians to register their wards for the upcoming Academic Session 2025-26. Our curriculum harmoniously blends state-board academic rigor with modern digital learning, moral character cultivation, and holistic child development.
        </p>

        <div class="notice-doc-callout academic">
          <strong><i class="fa-solid fa-bullhorn"></i> Online & Walk-in Enrollment Window:</strong>
          Registration commences on <strong>15th October 2025</strong> and remains open until quota capacity is reached. Parents can apply directly through our online portal or visit the school admissions desk during working hours.
        </div>

        <h5 style="font-family: var(--font-heading); font-size: 1.05rem; margin: 1.25rem 0 0.5rem; color: var(--color-primary-dark);">1. Classes & Age Eligibility (as on 31st May 2025)</h5>
        <div class="notice-table-responsive">
          <table class="notice-table">
            <thead>
              <tr>
                <th>Class / Grade</th>
                <th>Age Requirement</th>
                <th>Admission Mode</th>
                <th>Available Seats</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>LKG & UKG</strong></td>
                <td>3+ to 4+ Years</td>
                <td>Parent Informal Interaction</td>
                <td>Limited (30 Seats/Sec)</td>
              </tr>
              <tr>
                <td><strong>Class 1 to 5 (Primary)</strong></td>
                <td>5+ to 9+ Years</td>
                <td>Diagnostic Assessment & Interview</td>
                <td>Open (Subject to vacancy)</td>
              </tr>
              <tr>
                <td><strong>Class 6 to 9 (Middle)</strong></td>
                <td>10+ to 13+ Years</td>
                <td>Academic Verification & Merit Test</td>
                <td>Open</td>
              </tr>
              <tr>
                <td><strong>Class 10 (SSC Board)</strong></td>
                <td>14+ Years</td>
                <td>TC & Prior Board Eligibility Check</td>
                <td>Restricted Selection</td>
              </tr>
            </tbody>
          </table>
        </div>

        <h5 style="font-family: var(--font-heading); font-size: 1.05rem; margin: 1.25rem 0 0.5rem; color: var(--color-primary-dark);">2. Mandatory Documents Checklist</h5>
        <ul class="notice-doc-list">
          <li><i class="fa-solid fa-circle-check"></i> Original Birth Certificate issued by Municipal Corporation / Gram Panchayat (+ 2 self-attested copies).</li>
          <li><i class="fa-solid fa-circle-check"></i> Student's Aadhar Card and Parents' / Guardians' Aadhar Cards.</li>
          <li><i class="fa-solid fa-circle-check"></i> 4 recent colored passport-size photographs of the student.</li>
          <li><i class="fa-solid fa-circle-check"></i> Original Transfer Certificate (TC) & previous academic progress card (for Class 2 and above).</li>
          <li><i class="fa-solid fa-circle-check"></i> Caste & Income Certificate (if claiming government scholarship/welfare entitlements).</li>
        </ul>

        <div class="notice-doc-callout urgent">
          <strong><i class="fa-solid fa-headset"></i> Admissions Desk & Helpline:</strong><br>
          • <strong>Campus Walk-ins & Offline Inquiries:</strong> Sri Navva Anand (Vice Principal): <a href="tel:+919398578584" style="color: #8A6116; font-weight: 700;">+91 93985 78584</a><br>
          • <strong>School Reception & Principal's Appointments:</strong> <a href="tel:8106636230" style="color: #8A6116; font-weight: 700;">8106636230</a> / <a href="tel:9966422096" style="color: #8A6116; font-weight: 700;">9966422096</a> (Mon–Sat: 8:30 AM – 5:30 PM)<br>
          • <strong>Official Email:</strong> srividyaschools2017@gmail.com
        </div>

        <div class="notice-doc-sign-block">
          <div class="notice-doc-sign-seal">
            <div class="notice-doc-sign-seal-circle">OFFICIAL<br>SEAL<br>2025</div>
            <div>
              <strong>Sri Vidya E.M High School</strong><br>
              Administrative Secretariat
            </div>
          </div>
          <div class="notice-doc-sign-person">
            <div class="sign-title">Smt. Gorle Varalakshmi</div>
            <div class="sign-dept">Principal, Sri Vidya E.M High School</div>
          </div>
        </div>
      </div>
    `,
    extraAction: `
      <button type="button" class="btn btn-red" onclick="window.applyAdmissionFromNotice()">
        <i class="fa-solid fa-paper-plane"></i> Apply Online Now
      </button>
    `
  },

  'exam-timetable': {
    id: 'exam-timetable',
    fileName: 'SA1_Timetable_Portions_2025.pdf',
    badge: 'Examination Schedule & Syllabus Portions',
    badgeClass: 'tag-urgent',
    ref: 'SVEM/EXAM/2025-26/SA1-008',
    date: '28th October 2025',
    title: 'Summative Assessment-1 (SA-1) Timetable & Syllabus Weightage for Classes I to X',
    authority: 'Examination Cell, Sri Vidya E.M High School',
    renderHtml: () => `
      <div class="notice-doc-wrapper">
        <div class="notice-doc-header">
          <img src="assets/images/school-logo.jpg" alt="Sri Vidya Logo">
          <div class="notice-doc-header-text">
            <h3>SRI VIDYA E.M HIGH SCHOOL</h3>
            <div class="school-motto">"Vidyathe Vijayam" — Knowledge Brings Victory</div>
            <div class="school-sub">Annual Summative Assessment-1 Schedule • Academic Year 2025-26</div>
          </div>
        </div>

        <div class="notice-doc-meta-bar">
          <div class="notice-doc-meta-item"><strong>Exam Code:</strong> SA1-TERM1-2025</div>
          <div class="notice-doc-meta-item"><strong>Date:</strong> 28th October 2025</div>
          <div class="notice-doc-meta-item"><span class="notice-info-tag tag-urgent">Examinations</span></div>
        </div>

        <h4 class="notice-doc-title">Summative Assessment (SA-1) Timetable & Portions</h4>

        <p class="notice-doc-lead">
          The Summative Assessment-1 (SA-1) for Classes I to X is scheduled to be held from <strong>03rd November 2025 to 08th November 2025</strong>. All students are directed to thoroughly prepare according to the class-wise syllabus portions specified below.
        </p>

        <div class="notice-doc-callout academic">
          <strong><i class="fa-solid fa-clock"></i> Examination Timings:</strong><br>
          • <strong>Classes I to V:</strong> 09:30 AM to 12:00 PM (2 hrs 30 mins)<br>
          • <strong>Classes VI to X:</strong> 09:30 AM to 12:30 PM (Includes 15 mins reading time: 09:30 AM – 09:45 AM)
        </div>

        <div class="notice-table-responsive">
          <table class="notice-table">
            <thead>
              <tr>
                <th>Date & Day</th>
                <th>Primary (Class 1 - 5)</th>
                <th>Middle (Class 6 - 8)</th>
                <th>High School (Class 9 - 10)</th>
                <th>Portions / Topics Covered</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>03-11-2025<br>(Monday)</strong></td>
                <td>First Language (Telugu / Hindi)</td>
                <td>First Language (Telugu / Hindi)</td>
                <td>First Language (Telugu / Hindi)</td>
                <td>Lessons 1 to 4, Grammar & Vyakaranam</td>
              </tr>
              <tr>
                <td><strong>04-11-2025<br>(Tuesday)</strong></td>
                <td>Second Language (Telugu / Hindi)</td>
                <td>Second Language (Telugu / Hindi)</td>
                <td>Second Language (Telugu / Hindi)</td>
                <td>Lessons 1 to 3, Vocabulary, Creative Writing</td>
              </tr>
              <tr>
                <td><strong>05-11-2025<br>(Wednesday)</strong></td>
                <td>English (Reader & Grammar)</td>
                <td>English Paper-I (Language)</td>
                <td>English Paper-I & II (Literature & Composition)</td>
                <td>Prose, Poetry, Comprehension, Letter Writing</td>
              </tr>
              <tr>
                <td><strong>06-11-2025<br>(Thursday)</strong></td>
                <td>Mathematics</td>
                <td>Mathematics</td>
                <td>Mathematics (Paper-I & II)</td>
                <td>Numbers, Algebra, Geometry, Arithmetic Basics</td>
              </tr>
              <tr>
                <td><strong>07-11-2025<br>(Friday)</strong></td>
                <td>Environmental Studies (EVS)</td>
                <td>General Science</td>
                <td>Physical Science & Biological Science</td>
                <td>Units 1 to 5, Diagrams, Lab Experiments</td>
              </tr>
              <tr>
                <td><strong>08-11-2025<br>(Saturday)</strong></td>
                <td>Computer & General Knowledge</td>
                <td>Social Studies</td>
                <td>Social Studies (History, Civics, Geography)</td>
                <td>Term-1 Lessons & Map Pointing Skills</td>
              </tr>
            </tbody>
          </table>
        </div>

        <h5 style="font-family: var(--font-heading); font-size: 1.05rem; margin: 1.25rem 0 0.5rem; color: var(--color-primary-dark);">Important Instructions for Candidates</h5>
        <ul class="notice-doc-list">
          <li><i class="fa-solid fa-triangle-exclamation"></i> Students must be seated in their designated examination hall by 09:15 AM sharp.</li>
          <li><i class="fa-solid fa-id-card"></i> School ID card and official Hall Ticket are strictly mandatory for entry.</li>
          <li><i class="fa-solid fa-pen-ruler"></i> Students must carry their own stationery in transparent pouches. No borrowing will be entertained.</li>
          <li><i class="fa-solid fa-circle-check"></i> Answer booklets verification will take place in the following week before marks entry.</li>
        </ul>

        <div class="notice-doc-sign-block">
          <div class="notice-doc-sign-seal">
            <div class="notice-doc-sign-seal-circle">EXAM<br>CELL<br>VERIFIED</div>
            <div>
              <strong>Controller of Examinations</strong><br>
              Academic Assessment Committee
            </div>
          </div>
          <div class="notice-doc-sign-person">
            <div class="sign-title">Sri Navva Anand</div>
            <div class="sign-dept">Vice Principal & Academic Coordinator</div>
          </div>
        </div>
      </div>
    `
  },

  'ptm-schedule': {
    id: 'ptm-schedule',
    fileName: 'PTM_Schedule_November_2025.pdf',
    badge: 'Parent-Teacher Council',
    badgeClass: 'tag-academic',
    ref: 'SVEM/PTM/2025-26/03',
    date: '05th November 2025',
    title: 'Parent-Teacher Conference (PTM) Schedule & Formative Progress Review',
    authority: 'Parent Council & Student Welfare Board',
    renderHtml: () => `
      <div class="notice-doc-wrapper">
        <div class="notice-doc-header">
          <img src="assets/images/school-logo.jpg" alt="Sri Vidya Logo">
          <div class="notice-doc-header-text">
            <h3>SRI VIDYA E.M HIGH SCHOOL</h3>
            <div class="school-motto">"Vidyathe Vijayam" — Knowledge Brings Victory</div>
            <div class="school-sub">Parent-Teacher Conference (PTM) • Collaborative Academic Review</div>
          </div>
        </div>

        <div class="notice-doc-meta-bar">
          <div class="notice-doc-meta-item"><strong>Circular Ref:</strong> SVEM/PTM/2025-26/03</div>
          <div class="notice-doc-meta-item"><strong>Date:</strong> 05th November 2025</div>
          <div class="notice-doc-meta-item"><span class="notice-info-tag tag-academic">Parent Council</span></div>
        </div>

        <h4 class="notice-doc-title">Parent-Teacher Conference (PTM) Schedule</h4>

        <p class="notice-doc-lead">
          Dear Parents and Guardians, we cordially invite you to the upcoming <strong>Parent-Teacher Conference</strong> on <strong>Saturday, 08th November 2025</strong>. This meeting offers a dedicated opportunity to review your child's formative assessments, attendance percentage, classroom engagement, and personalized growth path.
        </p>

        <div class="notice-doc-callout success">
          <strong><i class="fa-solid fa-location-dot"></i> Meeting Venue:</strong> Respective Classrooms and Smart Lecture Halls, Main Campus Building.<br>
          <strong>Date:</strong> Saturday, 08th November 2025 (Staggered class time-slots).
        </div>

        <div class="notice-table-responsive">
          <table class="notice-table">
            <thead>
              <tr>
                <th>Grade / Section</th>
                <th>Time Slot</th>
                <th>Venue / Room</th>
                <th>Faculty In-Charge</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>Pre-Primary (LKG & UKG)</strong></td>
                <td>09:00 AM – 10:30 AM</td>
                <td>Kindergarten Wing (Ground Floor)</td>
                <td>Mrs. K. Swathi & Smt. V. Lakshmi</td>
              </tr>
              <tr>
                <td><strong>Primary (Class 1 to 5)</strong></td>
                <td>10:30 AM – 12:30 PM</td>
                <td>Primary Wing (First Floor)</td>
                <td>Mrs. T. Radha & Primary Teaching Roster</td>
              </tr>
              <tr>
                <td><strong>Middle School (Class 6 to 8)</strong></td>
                <td>01:30 PM – 03:00 PM</td>
                <td>Middle School Hall (Second Floor)</td>
                <td>Ms. Anjali (8A) & Science / Math Faculty</td>
              </tr>
              <tr>
                <td><strong>High School (Class 9 & 10)</strong></td>
                <td>03:00 PM – 04:30 PM</td>
                <td>Auditorium Hall #2</td>
                <td>Sri Navva Anand & Senior Board Instructors</td>
              </tr>
            </tbody>
          </table>
        </div>

        <h5 style="font-family: var(--font-heading); font-size: 1.05rem; margin: 1.25rem 0 0.5rem; color: var(--color-primary-dark);">Discussion Agenda for Parents</h5>
        <ul class="notice-doc-list">
          <li><i class="fa-solid fa-chart-line"></i> One-on-one discussion on student formative performance cards and mid-term marks.</li>
          <li><i class="fa-solid fa-clock-rotate-left"></i> Review of attendance records and punctual arrival in morning assemblies.</li>
          <li><i class="fa-solid fa-language"></i> Spoken English confidence, handwriting neatness, and notebook completion.</li>
          <li><i class="fa-solid fa-hand-holding-heart"></i> Individual guidance on moral character, screen time balance, and homework routine.</li>
        </ul>

        <div class="notice-doc-callout urgent">
          <strong>Advisory Note for Parents:</strong>
          Please bring your ward's official School Diary. To maintain personal attention for each parent, please adhere strictly to your class time slot.
        </div>

        <div class="notice-doc-sign-block">
          <div class="notice-doc-sign-seal">
            <div class="notice-doc-sign-seal-circle">PARENT<br>COUNCIL<br>2025</div>
            <div>
              <strong>Parent-Teacher Association</strong><br>
              Sri Vidya E.M High School
            </div>
          </div>
          <div class="notice-doc-sign-person">
            <div class="sign-title">Smt. Gorle Varalakshmi</div>
            <div class="sign-dept">Principal & Academic Chair</div>
          </div>
        </div>
      </div>
    `
  },

  'sports-day': {
    id: 'sports-day',
    fileName: 'Childrens_Day_Program_Details.pdf',
    badge: 'Celebration & Annual Sports',
    badgeClass: 'tag-general',
    ref: 'SVEM/EVENT/2025-26/07',
    date: '12th November 2025',
    title: "Children's Day Carnival & Annual Sports Day Celebration Itinerary",
    authority: 'Physical Education Department & Cultural Committee',
    renderHtml: () => `
      <div class="notice-doc-wrapper">
        <div class="notice-doc-header">
          <img src="assets/images/school-logo.jpg" alt="Sri Vidya Logo">
          <div class="notice-doc-header-text">
            <h3>SRI VIDYA E.M HIGH SCHOOL</h3>
            <div class="school-motto">"Vidyathe Vijayam" — Knowledge Brings Victory</div>
            <div class="school-sub">Children's Day Carnival & Annual Athletic Meet 2025</div>
          </div>
        </div>

        <div class="notice-doc-meta-bar">
          <div class="notice-doc-meta-item"><strong>Event Notice:</strong> SVEM/EVENT/2025-26/07</div>
          <div class="notice-doc-meta-item"><strong>Date:</strong> 12th November 2025</div>
          <div class="notice-doc-meta-item"><span class="notice-info-tag tag-general">Celebration</span></div>
        </div>

        <h4 class="notice-doc-title">Children's Day & Annual Sports Day Celebration</h4>

        <p class="notice-doc-lead">
          We are pleased to celebrate <strong>Children's Day & Annual Sports Day</strong> on <strong>Friday, 14th November 2025</strong> at the school playground and open-air auditorium. The entire day is dedicated to athletics, team sports, traditional games, cultural tributes, and wholesome camaraderie.
        </p>

        <div class="notice-doc-callout success">
          <strong><i class="fa-solid fa-trophy"></i> Championship Motto:</strong> <em>"Champions in Character, Champions on the Field!"</em><br>
          <strong>Venue:</strong> Sri Vidya Main Sports Grounds & Auditorium • <strong>Dress:</strong> House Sports Uniform & Canvas Shoes.
        </div>

        <h5 style="font-family: var(--font-heading); font-size: 1.05rem; margin: 1.25rem 0 0.5rem; color: var(--color-primary-dark);">Official Event Schedule (14th November 2025)</h5>
        <div class="notice-table-responsive">
          <table class="notice-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Program / Activity</th>
                <th>Participants & Details</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>08:30 AM</strong></td>
                <td>March Past & Torch Lighting Ceremony</td>
                <td>House Captains (Tagore, Shivaji, Raman, Sarojini) & Band Contingent</td>
              </tr>
              <tr>
                <td><strong>09:00 AM</strong></td>
                <td>Sports Oath & Principal's Inaugural Flag Off</td>
                <td>Smt. Gorle Varalakshmi & Vice Principal Sri Navva Anand</td>
              </tr>
              <tr>
                <td><strong>09:30 AM</strong></td>
                <td>Athletic Track Finals (100m, 200m, 4x100m Relay)</td>
                <td>Sub-Junior (Class 4-6), Junior (Class 7-8), Senior (Class 9-10)</td>
              </tr>
              <tr>
                <td><strong>11:00 AM</strong></td>
                <td>Fun & Traditional Games</td>
                <td>Lemon & Spoon, Sack Race, Frog Jump for Pre-Primary & Primary</td>
              </tr>
              <tr>
                <td><strong>12:15 PM</strong></td>
                <td>Inter-House Tug-of-War Championship</td>
                <td>House Teams Finals & Staff vs Senior Exhibition Match</td>
              </tr>
              <tr>
                <td><strong>01:00 PM</strong></td>
                <td>Special Children's Day Festive Lunch</td>
                <td>Nutritious lunch feast arranged by School Management for all students</td>
              </tr>
              <tr>
                <td><strong>02:30 PM</strong></td>
                <td>Children's Day Cultural Skits & Dances</td>
                <td>Tribute to Chacha Nehru, group singing, musical performances</td>
              </tr>
              <tr>
                <td><strong>03:45 PM</strong></td>
                <td>Medal Distribution & Trophy Presentation</td>
                <td>Medals, merit certificates, and Overall House Championship Cup</td>
              </tr>
              <tr>
                <td><strong>04:30 PM</strong></td>
                <td>National Anthem & Dispersal</td>
                <td>All Students, Parents, and Staff Members</td>
              </tr>
            </tbody>
          </table>
        </div>

        <h5 style="font-family: var(--font-heading); font-size: 1.05rem; margin: 1.25rem 0 0.5rem; color: var(--color-primary-dark);">Guidelines for Students & Parents</h5>
        <ul class="notice-doc-list">
          <li><i class="fa-solid fa-shirt"></i> All students must wear their neat house sports uniform and sport shoes.</li>
          <li><i class="fa-solid fa-bottle-water"></i> Water and energy glucose booths will be placed around the field. Carry personal labeled bottles.</li>
          <li><i class="fa-solid fa-heart"></i> Parents are warmly invited to attend and cheer for their children throughout the day!</li>
        </ul>

        <div class="notice-doc-sign-block">
          <div class="notice-doc-sign-seal">
            <div class="notice-doc-sign-seal-circle">SPORTS<br>COMMITTEE<br>2025</div>
            <div>
              <strong>Sports & Cultural Committee</strong><br>
              Sri Vidya E.M High School
            </div>
          </div>
          <div class="notice-doc-sign-person">
            <div class="sign-title">Physical Education Director</div>
            <div class="sign-dept">Sri Vidya E.M High School</div>
          </div>
        </div>
      </div>
    `
  },

  'Sri_Vidya_Curriculum_Syllabus_2025.pdf': {
    id: 'syllabus-doc',
    fileName: 'Sri_Vidya_Curriculum_Syllabus_2025.pdf',
    badge: 'Curriculum & Academic Blueprint',
    badgeClass: 'tag-academic',
    ref: 'SVEM/ACAD/2025-26/SYL-01',
    date: '10th June 2025',
    title: 'Academic Curriculum Blueprint & Class-wise Syllabus 2025-26',
    authority: 'Academic Council, Sri Vidya E.M High School',
    renderHtml: () => `
      <div class="notice-doc-wrapper">
        <div class="notice-doc-header">
          <img src="assets/images/school-logo.jpg" alt="Sri Vidya Logo">
          <div class="notice-doc-header-text">
            <h3>SRI VIDYA E.M HIGH SCHOOL</h3>
            <div class="school-motto">"Vidyathe Vijayam" — Knowledge Brings Victory</div>
            <div class="school-sub">Academic Curriculum Blueprint & Learning Outcomes • 2025-26</div>
          </div>
        </div>
        <div class="notice-doc-meta-bar">
          <div class="notice-doc-meta-item"><strong>Document:</strong> Academic Syllabus 2025-26</div>
          <div class="notice-doc-meta-item"><strong>Medium:</strong> English</div>
          <div class="notice-doc-meta-item"><span class="notice-info-tag tag-academic">State Board & STEM</span></div>
        </div>
        <h4 class="notice-doc-title">Class-wise Curriculum & Subject Weightage</h4>
        <p class="notice-doc-lead">Sri Vidya follows the structured curriculum mandated by the Department of School Education, Govt. of Andhra Pradesh, enhanced with modern STEM labs, spoken English coaching, and moral values education.</p>
        <div class="notice-table-responsive">
          <table class="notice-table">
            <thead>
              <tr><th>Level</th><th>Classes</th><th>Core Subjects</th><th>Assessment System</th></tr>
            </thead>
            <tbody>
              <tr><td><strong>Pre-Primary</strong></td><td>LKG, UKG</td><td>Phonics, Numbers, EVS, Rhymes, Story Telling</td><td>Continuous Informal Observation</td></tr>
              <tr><td><strong>Primary</strong></td><td>Class 1 to 5</td><td>Telugu/Hindi, English, Mathematics, EVS</td><td>Formative (FA 1-4) & Summative (SA 1-2)</td></tr>
              <tr><td><strong>Middle School</strong></td><td>Class 6 to 8</td><td>Languages, Math, General Science, Social Studies</td><td>Continuous and Comprehensive Evaluation (CCE)</td></tr>
              <tr><td><strong>High School</strong></td><td>Class 9 & 10</td><td>SSC Board Curricula + Physical & Biological Sciences</td><td>AP SSC Board Examination Pattern</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    `
  },

  'Sri_Vidya_Admission_Form_Printable.pdf': {
    id: 'admission-form-printable',
    fileName: 'Sri_Vidya_Admission_Form_Printable.pdf',
    badge: 'Official Admission Application',
    badgeClass: 'tag-urgent',
    ref: 'SVEM/ADM/2025-26/FORM-02',
    date: '15th October 2025',
    title: 'Printable Physical Admission Registration Form (2025-26)',
    authority: 'Admissions Office, Sri Vidya E.M High School',
    renderHtml: () => `
      <div class="notice-doc-wrapper">
        <div class="notice-doc-header">
          <img src="assets/images/school-logo.jpg" alt="Sri Vidya Logo">
          <div class="notice-doc-header-text">
            <h3>SRI VIDYA E.M HIGH SCHOOL</h3>
            <div class="school-motto">"Vidyathe Vijayam" — Knowledge Brings Victory</div>
            <div class="school-sub">Official Student Admission Application Form • Academic Year 2025-26</div>
          </div>
        </div>
        <div class="notice-doc-callout academic">
          Please fill out the form in capital letters. Submit the completed physical form along with self-attested copies of birth certificate, Aadhar cards, and previous marks cards at the school desk.
        </div>
        <div class="notice-table-responsive">
          <table class="notice-table">
            <tbody>
              <tr><td style="width: 35%;"><strong>Applicant's Full Name:</strong></td><td>________________________________________________</td></tr>
              <tr><td><strong>Class to Which Admission is Sought:</strong></td><td>________________________ (Medium: English)</td></tr>
              <tr><td><strong>Date of Birth & Gender:</strong></td><td>DOB: DD / MM / YYYY | Gender: [ ] Male [ ] Female</td></tr>
              <tr><td><strong>Father's / Guardian's Name:</strong></td><td>________________________ (Occ: __________________)</td></tr>
              <tr><td><strong>Mother's Name:</strong></td><td>________________________ (Occ: __________________)</td></tr>
              <tr><td><strong>Primary Mobile Phone:</strong></td><td>________________________ (Alt: __________________)</td></tr>
              <tr><td><strong>Residential Address:</strong></td><td>________________________________________________</td></tr>
              <tr><td><strong>Previous School Attended:</strong></td><td>________________________ Class Passed: __________</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    `,
    extraAction: `
      <button type="button" class="btn btn-red" onclick="window.applyAdmissionFromNotice()">
        <i class="fa-solid fa-paper-plane"></i> Fill Online Instead
      </button>
    `
  },

  'Academic_Calendar_2025-26.pdf': {
    id: 'calendar-doc',
    fileName: 'Academic_Calendar_2025-26.pdf',
    badge: 'Annual Academic Calendar',
    badgeClass: 'tag-general',
    ref: 'SVEM/CAL/2025-26/ANNUAL-01',
    date: '01st June 2025',
    title: 'Annual Academic Calendar, Examination Windows & Holidays (2025-26)',
    authority: 'Office of the Principal, Sri Vidya E.M High School',
    renderHtml: () => `
      <div class="notice-doc-wrapper">
        <div class="notice-doc-header">
          <img src="assets/images/school-logo.jpg" alt="Sri Vidya Logo">
          <div class="notice-doc-header-text">
            <h3>SRI VIDYA E.M HIGH SCHOOL</h3>
            <div class="school-motto">"Vidyathe Vijayam" — Knowledge Brings Victory</div>
            <div class="school-sub">Annual Academic Calendar & Key Dates • 2025-26</div>
          </div>
        </div>
        <div class="notice-table-responsive">
          <table class="notice-table">
            <thead>
              <tr><th>Month / Period</th><th>Key Academic Event / Activity</th><th>Examination / Holiday</th></tr>
            </thead>
            <tbody>
              <tr><td><strong>June 2025</strong></td><td>School Reopening & Orientation Assembly</td><td>Academic Session Begins</td></tr>
              <tr><td><strong>July 2025</strong></td><td>Formative Assessment 1 (FA-1)</td><td>First Term Curriculum Focus</td></tr>
              <tr><td><strong>August 2025</strong></td><td>Independence Day & Science Exhibition</td><td>FA-2 Assessments</td></tr>
              <tr><td><strong>October 2025</strong></td><td>Dasara Vacation & Mid-term Revision</td><td>Summative Assessment-1 (SA-1)</td></tr>
              <tr><td><strong>November 2025</strong></td><td>Children's Day & Annual Sports Meet</td><td>SA-1 Paper Distribution & PTM</td></tr>
              <tr><td><strong>January 2026</strong></td><td>Sankranti Holidays & Republic Day</td><td>FA-3 Assessments & Pre-Finals</td></tr>
              <tr><td><strong>March/April 2026</strong></td><td>Summative Assessment-2 (SA-2) & Board Exams</td><td>Final Results & Annual Day</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    `
  },

  'Prescribed_Book_List_2025.pdf': {
    id: 'booklist-doc',
    fileName: 'Prescribed_Book_List_2025.pdf',
    badge: 'Curriculum Textbooks & Stationery',
    badgeClass: 'tag-academic',
    ref: 'SVEM/BOOK/2025-26/LIST-04',
    date: '10th June 2025',
    title: 'Prescribed Book & Stationery Specifications (Classes I to X)',
    authority: 'Academic Resources Department',
    renderHtml: () => `
      <div class="notice-doc-wrapper">
        <div class="notice-doc-header">
          <img src="assets/images/school-logo.jpg" alt="Sri Vidya Logo">
          <div class="notice-doc-header-text">
            <h3>SRI VIDYA E.M HIGH SCHOOL</h3>
            <div class="school-motto">"Vidyathe Vijayam" — Knowledge Brings Victory</div>
            <div class="school-sub">Official Prescribed Textbooks & Stationery List 2025-26</div>
          </div>
        </div>
        <p class="notice-doc-lead">All textbooks are compliant with the Andhra Pradesh SCERT curriculum, accompanied by specialized grammar and science laboratory workbooks.</p>
        <ul class="notice-doc-list">
          <li><i class="fa-solid fa-book"></i> <strong>Classes 1 to 5:</strong> AP SCERT English Reader, Telugu / Hindi Vachakam, Mathematics Magic, Environmental Studies (EVS).</li>
          <li><i class="fa-solid fa-book"></i> <strong>Classes 6 to 8:</strong> SCERT Textbooks, NCERT Science Foundation, Spoken English Companion & Map Practice Book.</li>
          <li><i class="fa-solid fa-book"></i> <strong>Classes 9 & 10:</strong> SSC Board Books (Math, Physical Science, Biological Science, Social Studies), Lab Manuals.</li>
          <li><i class="fa-solid fa-pen-nib"></i> <strong>Notebook Specifications:</strong> Four-line (English), Double-line (Telugu/Hindi), Square-rule (Math primary), Long Single-rule (Middle/High School).</li>
        </ul>
      </div>
    `
  },

  'School_Uniform_Guidelines.pdf': {
    id: 'uniform-doc',
    fileName: 'School_Uniform_Guidelines.pdf',
    badge: 'Dress Code & Grooming',
    badgeClass: 'tag-general',
    ref: 'SVEM/ADM/2025-26/UNIFORM-06',
    date: '01st June 2025',
    title: 'School Uniform, Footwear & Grooming Standards Guidelines',
    authority: 'Discipline & Student Welfare Committee',
    renderHtml: () => `
      <div class="notice-doc-wrapper">
        <div class="notice-doc-header">
          <img src="assets/images/school-logo.jpg" alt="Sri Vidya Logo">
          <div class="notice-doc-header-text">
            <h3>SRI VIDYA E.M HIGH SCHOOL</h3>
            <div class="school-motto">"Vidyathe Vijayam" — Knowledge Brings Victory</div>
            <div class="school-sub">Student Dress Code & Grooming Standards Manual</div>
          </div>
        </div>
        <div class="notice-table-responsive">
          <table class="notice-table">
            <thead>
              <tr><th>Schedule</th><th>Boys Dress Code</th><th>Girls Dress Code</th><th>Footwear</th></tr>
            </thead>
            <tbody>
              <tr><td><strong>Mon, Tue, Thu, Fri</strong></td><td>Sky Blue Shirt, Navy Blue Trousers/Shorts, School Tie & Belt</td><td>Sky Blue Shirt, Navy Blue Pinafore/Skirt with Bloomers, School Belt</td><td>Black Polished Shoes with Navy Blue Socks</td></tr>
              <tr><td><strong>Wednesday & Saturday</strong></td><td>Assigned House T-Shirt (Red, Blue, Green, Yellow), White Trousers</td><td>Assigned House T-Shirt, White Skirt/Divided Skirt</td><td>White Canvas Shoes with White Socks</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    `
  },

  'TC_Application_Form.pdf': {
    id: 'tc-application-doc',
    fileName: 'TC_Application_Form.pdf',
    badge: 'Administrative Clearance',
    badgeClass: 'tag-urgent',
    ref: 'SVEM/ADMIN/2025-26/TC-09',
    date: '10th June 2025',
    title: 'Application for Transfer Certificate (TC) & Clearance Form',
    authority: 'Administrative Secretariate',
    renderHtml: () => `
      <div class="notice-doc-wrapper">
        <div class="notice-doc-header">
          <img src="assets/images/school-logo.jpg" alt="Sri Vidya Logo">
          <div class="notice-doc-header-text">
            <h3>SRI VIDYA E.M HIGH SCHOOL</h3>
            <div class="school-motto">"Vidyathe Vijayam" — Knowledge Brings Victory</div>
            <div class="school-sub">Official Transfer Certificate (TC) Requisition & Clearance Slip</div>
          </div>
        </div>
        <div class="notice-doc-callout urgent">
          <strong>Notice:</strong> Parents can also track, verify, and digitally validate school Transfer Certificates using our online TC portal.
        </div>
        <div class="notice-table-responsive">
          <table class="notice-table">
            <tbody>
              <tr><td><strong>Student Name & Admission No:</strong></td><td>________________________________________________</td></tr>
              <tr><td><strong>Class & Section Last Studied:</strong></td><td>Class: ________ Section: ________ Roll: ________</td></tr>
              <tr><td><strong>Reason for Leaving School:</strong></td><td>[ ] Parent Relocation [ ] Higher Education [ ] Other: ______</td></tr>
              <tr><td><strong>Departmental Clearance:</strong></td><td>Library: [ OK ] | Sports: [ OK ] | Lab: [ OK ] | Accounts: [ OK ]</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    `,
    extraAction: `
      <a href="transfer-certificate.html" class="btn btn-primary">
        <i class="fa-solid fa-arrow-up-right-from-square"></i> Open Live TC Portal
      </a>
    `
  }
};

let currentModalNoticeDoc = null;

function openNoticeModal(docKeyOrFile) {
  const modal = document.getElementById('noticeDetailModal');
  const contentBox = document.getElementById('noticeModalContent');
  const extraActionBox = document.getElementById('noticeModalExtraAction');

  if (!modal || !contentBox) {
    console.warn('[NoticeModal] Modal elements missing in DOM');
    return;
  }

  let doc = NOTICE_DOCUMENTS_DATABASE[docKeyOrFile];
  if (!doc) {
    const match = Object.values(NOTICE_DOCUMENTS_DATABASE).find(d => 
      d.fileName === docKeyOrFile || d.id === docKeyOrFile
    );
    if (match) doc = match;
  }

  if (!doc) {
    const cleanName = (docKeyOrFile || 'Document').replace(/[_-]/g, ' ').replace(/\.pdf$/i, '');
    doc = {
      id: docKeyOrFile,
      fileName: docKeyOrFile.endsWith('.pdf') ? docKeyOrFile : `${docKeyOrFile}.pdf`,
      title: cleanName,
      renderHtml: () => `
        <div class="notice-doc-wrapper">
          <div class="notice-doc-header">
            <img src="assets/images/school-logo.jpg" alt="Logo">
            <div class="notice-doc-header-text">
              <h3>SRI VIDYA E.M HIGH SCHOOL</h3>
              <div class="school-motto">"Vidyathe Vijayam" — Knowledge Brings Victory</div>
              <div class="school-sub">Official Academic Resource • Sri Vidya Educational Platform</div>
            </div>
          </div>
          <div class="notice-doc-meta-bar">
            <div class="notice-doc-meta-item"><strong>Document:</strong> ${cleanName}</div>
            <div class="notice-doc-meta-item"><strong>Date:</strong> ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</div>
          </div>
          <h4 class="notice-doc-title">${cleanName}</h4>
          <p class="notice-doc-lead">This official publication is published by Sri Vidya E.M High School for the reference of enrolled students, parents, and faculty.</p>
        </div>
      `
    };
  }

  currentModalNoticeDoc = doc;
  contentBox.innerHTML = doc.renderHtml();

  if (extraActionBox) {
    extraActionBox.innerHTML = doc.extraAction || '';
  }

  modal.classList.add('active');
  showToast(`Viewing: ${doc.title || doc.fileName}`, 'info');
}

function downloadOfficialDocument(doc) {
  if (!doc) return;
  const fileName = doc.fileName || 'document.pdf';
  showToast(`Downloading official PDF: ${fileName}...`, 'success');

  const a = document.createElement('a');
  a.href = `downloads/${fileName}`;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

window.applyAdmissionFromNotice = function () {
  const modal = document.getElementById('noticeDetailModal');
  if (modal) modal.classList.remove('active');

  const admSection = document.getElementById('admissions');
  const applyTabBtn = document.getElementById('tabBtnAdmApply');
  if (applyTabBtn) {
    applyTabBtn.click();
  }
  if (admSection) {
    admSection.scrollIntoView({ behavior: 'smooth' });
  }
  setTimeout(() => {
    const studentInput = document.getElementById('admStudentName');
    if (studentInput) studentInput.focus();
  }, 400);
  showToast('Redirected to Online Admission Application', 'info');
};

function initDownloads() {
  const modal = document.getElementById('noticeDetailModal');
  const printBtn = document.getElementById('printNoticeModalBtn');
  const downloadBtn = document.getElementById('downloadNoticeModalBtn');

  if (printBtn) {
    printBtn.addEventListener('click', () => {
      window.print();
    });
  }

  if (downloadBtn) {
    downloadBtn.addEventListener('click', () => {
      if (currentModalNoticeDoc) {
        downloadOfficialDocument(currentModalNoticeDoc);
      }
    });
  }

  document.querySelectorAll('.direct-download-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const fileName = btn.getAttribute('data-file') || 'Document.pdf';
      showToast(`Downloading ${fileName} (Official PDF)...`, 'success');
    });
  });

  document.querySelectorAll('.preview-doc-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const noticeKey = btn.getAttribute('data-notice') || btn.getAttribute('data-file');
      if (noticeKey) {
        openNoticeModal(noticeKey);
      }
    });
  });

  document.querySelectorAll('.notice-trigger-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const noticeKey = btn.getAttribute('data-notice') || 
                        btn.getAttribute('data-notice-id') || 
                        btn.getAttribute('data-file');

      if (noticeKey) {
        openNoticeModal(noticeKey);
      }
    });
  });

  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        overlay.classList.remove('active');
      }
    });
  });

  document.querySelectorAll('.modal-close-trigger').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.modal-overlay').forEach(m => m.classList.remove('active'));
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      document.querySelectorAll('.modal-overlay.active').forEach(m => m.classList.remove('active'));
    }
  });
}

function initContactForm() {
  const contactForm = document.getElementById('contactInquiryForm');

  if (contactForm) {
    contactForm.addEventListener('submit', (e) => {
      e.preventDefault();

      const nameEl = document.getElementById('contactName');
      const phoneEl = document.getElementById('contactPhone');
      const emailEl = document.getElementById('contactEmail');
      const subjectEl = document.getElementById('contactSubject');
      const messageEl = document.getElementById('contactMessage');

      const name = nameEl ? nameEl.value.trim() : '';
      const phone = phoneEl ? phoneEl.value.trim() : '';
      const email = emailEl ? emailEl.value.trim() : '';
      const subject = subjectEl ? subjectEl.value.trim() : 'General Inquiry';
      const message = messageEl ? messageEl.value.trim() : '';

      if (!name || !phone) {
        showToast('Please provide your name and contact phone number.', 'error');
        return;
      }

      try {
        const inquiries = JSON.parse(localStorage.getItem('sv_contact_inquiries') || '[]');
        inquiries.unshift({
          id: 'INQ-' + Date.now(),
          name,
          phone,
          email,
          subject,
          message,
          submittedAt: new Date().toISOString()
        });
        localStorage.setItem('sv_contact_inquiries', JSON.stringify(inquiries));
      } catch (err) {
        console.warn('Inquiry storage note:', err);
      }

      showToast(`Thank you, ${name}! Your inquiry regarding "${subject}" has been received. Our administrative office will contact you shortly.`);
      contactForm.reset();
    });
  }
}

function initThemeToggle() {
  const toggleBtn = document.getElementById('themeToggleBtn');
  const savedTheme = localStorage.getItem('sv_theme') || 'light';

  applyTheme(savedTheme);

  if (toggleBtn) {
    toggleBtn.addEventListener('click', () => {
      const currentTheme = document.documentElement.getAttribute('data-theme') || 'light';
      const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
      applyTheme(newTheme);
      localStorage.setItem('sv_theme', newTheme);
      showToast(`Switched to ${newTheme === 'dark' ? 'Dark' : 'Light'} Mode`, 'info');
    });
  }

  function applyTheme(theme) {
    const isDark = theme === 'dark';
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.classList.toggle('dark-mode', isDark);
    if (document.body) {
      document.body.classList.toggle('dark-mode', isDark);
    }
    updateThemeIcon(theme);
  }

  function updateThemeIcon(theme) {
    if (!toggleBtn) return;
    const icon = toggleBtn.querySelector('i');
    if (icon) {
      if (theme === 'dark') {
        icon.className = 'fa-solid fa-sun';
        toggleBtn.setAttribute('title', 'Switch to Light Mode');
      } else {
        icon.className = 'fa-solid fa-moon';
        toggleBtn.setAttribute('title', 'Switch to Dark Mode');
      }
    }
  }
}

function initLanguageSelector() {
  const topLangSelector = document.getElementById('langSelector');
  const navLangSelector = document.getElementById('navLangSelector');
  let isTranslating = false;

  const translations = {
    en: {
      toast: 'Website restored to English',
      elements: {
        topBarMotto: 'Est. 2017 • Vidyathe Vijayam',
        brandMottoText: 'Est. 2017 • Knowledge Brings Victory',
        navHome: '<i class="fa-solid fa-house"></i> Home',
        navAbout: 'About Us <i class="fa-solid fa-chevron-down dropdown-caret"></i>',
        navAcademics: 'Academics <i class="fa-solid fa-chevron-down dropdown-caret"></i>',
        navAdmissions: 'Admissions <i class="fa-solid fa-chevron-down dropdown-caret"></i>',
        navNewsEvents: '<i class="fa-solid fa-bullhorn"></i> News &amp; Events',
        navGallery: '<i class="fa-solid fa-images"></i> Gallery',
        navAppointments: '<i class="fa-solid fa-calendar-check"></i> Appointments',
        navContact: '<i class="fa-solid fa-envelope"></i> Contact Us',
        navInstitutionalPortals: '<i class="fa-solid fa-shield-halved"></i> Institutional Portals <i class="fa-solid fa-chevron-down dropdown-caret"></i>',
        headerAppointmentBtn: '<i class="fa-solid fa-calendar-check"></i> <span>Book Appointment</span>',
        heroBadgeText: 'Admissions Open for Academic Year 2026-2027',
        heroMainTitle: 'Inspiring Young Minds Through <span class="highlight-red">Knowledge</span> &amp; <span class="highlight-gold">Character</span>',
        heroMottoText: 'Vidyathe Vijayam — <em>"Knowledge Empowers True Victory"</em>',
        heroDesc: 'Welcome to <strong>Sri Vidya E.M High School</strong> (Est. 2017), where traditional Indian values blend seamlessly with modern STEM education, smart digital classrooms, and vibrant co-curricular growth under experienced educational leadership.',
        heroApplyBtnText: 'Enquiry Form',
        heroExploreBtnText: 'About School'
      }
    },
    te: {
      toast: 'వెబ్‌సైట్ తెలుగులోకి మార్చబడింది (Website translated into Telugu)',
      elements: {
        topBarMotto: 'స్థాపన 2017 • విద్యాతే విజయం',
        brandMottoText: 'స్థాపన 2017 • విజ్ఞానమే విజయం',
        navHome: '<i class="fa-solid fa-house"></i> హోమ్',
        navAbout: 'మా గురించి <i class="fa-solid fa-chevron-down dropdown-caret"></i>',
        navAcademics: 'విద్యా విభాగాలు <i class="fa-solid fa-chevron-down dropdown-caret"></i>',
        navAdmissions: 'ప్రవేశాలు <i class="fa-solid fa-chevron-down dropdown-caret"></i>',
        navNewsEvents: '<i class="fa-solid fa-bullhorn"></i> వార్తలు &amp; విశేషాలు',
        navGallery: '<i class="fa-solid fa-images"></i> గ్యాలరీ',
        navAppointments: '<i class="fa-solid fa-calendar-check"></i> అపాయింట్‌మెంట్‌లు',
        navContact: '<i class="fa-solid fa-envelope"></i> మమ్మల్ని సంప్రదించండి',
        navInstitutionalPortals: '<i class="fa-solid fa-shield-halved"></i> సంస్థాగత పోర్టల్స్ <i class="fa-solid fa-chevron-down dropdown-caret"></i>',
        headerAppointmentBtn: '<i class="fa-solid fa-calendar-check"></i> <span>అపాయింట్‌మెంట్ బుక్ చేయండి</span>',
        heroBadgeText: 'విద్యా సంవత్సరం 2026-2027 ప్రవేశాలు ప్రారంభమైనవి',
        heroMainTitle: 'యువ మనస్సులను <span class="highlight-red">విజ్ఞానం</span> &amp; <span class="highlight-gold">సదాచారంతో</span> తీర్చిదిద్దుతూ',
        heroMottoText: 'విద్యాతే విజయం — <em>"విజ్ఞానమే నిజమైన విజయం"</em>',
        heroDesc: '<strong>శ్రీ విద్యా ఇంగ్లీష్ మీడియం హై స్కూల్‌కు</strong> (స్థాపన 2017) సాదర స్వాగతం. ఇక్కడ సంస్కృతి, నైతిక విలువలు మరియు ఆధునిక సైన్స్ విద్య విద్యార్థి వికాసానికి తోడ్పడతాయి.',
        heroApplyBtnText: 'విచారణ ఫారమ్',
        heroExploreBtnText: 'పాఠశాల గురించి'
      }
    },
    hi: {
      toast: 'वेबसाइट हिन्दी में बदल दी गई है (Website translated into Hindi)',
      elements: {
        topBarMotto: 'स्थापना 2017 • विद्याते विजयम्',
        brandMottoText: 'स्थापना 2017 • ज्ञान ही विजय है',
        navHome: '<i class="fa-solid fa-house"></i> होम',
        navAbout: 'हमारे बारे में <i class="fa-solid fa-chevron-down dropdown-caret"></i>',
        navAcademics: 'अकादमिक <i class="fa-solid fa-chevron-down dropdown-caret"></i>',
        navAdmissions: 'प्रवेश <i class="fa-solid fa-chevron-down dropdown-caret"></i>',
        navNewsEvents: '<i class="fa-solid fa-bullhorn"></i> समाचार एवं आयोजन',
        navGallery: '<i class="fa-solid fa-images"></i> गैलरी',
        navAppointments: '<i class="fa-solid fa-calendar-check"></i> अपॉइंटमेंट्स',
        navContact: '<i class="fa-solid fa-envelope"></i> संपर्क करें',
        navInstitutionalPortals: '<i class="fa-solid fa-shield-halved"></i> संस्थागत पोर्टल्स <i class="fa-solid fa-chevron-down dropdown-caret"></i>',
        headerAppointmentBtn: '<i class="fa-solid fa-calendar-check"></i> <span>अपॉइंटमेंट बुक करें</span>',
        heroBadgeText: 'शैक्षणिक सत्र 2026-2027 के लिए प्रवेश प्रारंभ',
        heroMainTitle: 'युवा मस्तिष्कों को <span class="highlight-red">ज्ञान</span> एवं <span class="highlight-gold">चरित्र</span> से प्रेरित करते हुए',
        heroMottoText: 'विद्याते विजयम् — <em>"ज्ञान ही सच्ची विजय है"</em>',
        heroDesc: '<strong>श्री विद्या ई.एम. हाई स्कूल</strong> (स्थापना 2017) में आपका स्वागत है, जहाँ भारतीय नैतिक मूल्य आधुनिक विज्ञान और डिजिटल शिक्षा के साथ मिलते हैं।',
        heroApplyBtnText: 'पूछताछ फॉर्म',
        heroExploreBtnText: 'विद्यालय परिचय'
      }
    }
  };

  function triggerGoogleTranslateCombo(langCode) {
    const hostname = window.location.hostname;

    if (langCode === 'en') {
      document.cookie = "googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
      document.cookie = "googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=" + hostname;
      document.cookie = "googtrans=/en/en; path=/;";

      const combo = document.querySelector('.goog-te-combo');
      if (combo) {
        combo.value = 'en';
        combo.dispatchEvent(new Event('change'));
      }

      if (sessionStorage.getItem('sv_has_translated') === 'true') {
        sessionStorage.removeItem('sv_has_translated');
        window.location.reload();
      }
      return;
    }

    sessionStorage.setItem('sv_has_translated', 'true');
    document.cookie = "googtrans=/en/" + langCode + "; path=/;";
    document.cookie = "googtrans=/en/" + langCode + "; path=/; domain=" + hostname;

    function applyCombo() {
      const combo = document.querySelector('.goog-te-combo');
      if (combo) {
        combo.value = langCode;
        combo.dispatchEvent(new Event('change'));
        return true;
      }
      return false;
    }

    if (!applyCombo()) {
      let tries = 0;
      const timer = setInterval(() => {
        tries++;
        if (applyCombo() || tries > 20) {
          clearInterval(timer);
        }
      }, 150);
    }
  }

  function applyLanguage(langCode, showFeedback = true) {
    if (isTranslating) return;
    isTranslating = true;

    const data = translations[langCode] || translations.en;

    if (topLangSelector) topLangSelector.value = langCode;
    if (navLangSelector) navLangSelector.value = langCode;

    Object.keys(data.elements).forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.innerHTML = data.elements[id];
      }
    });

    triggerGoogleTranslateCombo(langCode);

    if (showFeedback) {
      showToast(data.toast, 'info');
    }

    setTimeout(() => {
      isTranslating = false;
    }, 400);
  }

  if (topLangSelector) {
    topLangSelector.addEventListener('change', (e) => {
      applyLanguage(e.target.value, true);
    });
  }

  if (navLangSelector) {
    navLangSelector.addEventListener('change', (e) => {
      applyLanguage(e.target.value, true);
    });
  }

  sessionStorage.removeItem('sv_has_translated');
  applyLanguage('en', false);
}

function initPortalDropdown() {
  const btn = document.getElementById('portalDropdownBtn');
  const wrapper = document.getElementById('portalDropdownWrap');

  if (btn && wrapper) {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      wrapper.classList.toggle('open');
      const isOpen = wrapper.classList.contains('open');
      btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    });

    document.addEventListener('click', (e) => {
      if (!wrapper.contains(e.target)) {
        wrapper.classList.remove('open');
        btn.setAttribute('aria-expanded', 'false');
      }
    });
  }
}

function switchLeadershipDesk(target) {
  const pPanel = document.getElementById('leadershipDeskPrincipal');
  const vpPanel = document.getElementById('leadershipDeskVicePrincipal');
  const btnP = document.getElementById('btnSwitchPrincipal');
  const btnVp = document.getElementById('btnSwitchVicePrincipal');

  if (target === 'vp') {
    if (pPanel) pPanel.style.display = 'none';
    if (vpPanel) {
      vpPanel.style.display = 'grid';
    }
    if (btnP) btnP.classList.remove('active');
    if (btnVp) {
      btnVp.classList.add('active');
      btnVp.classList.add('vp-active');
    }
  } else {
    if (pPanel) {
      pPanel.style.display = 'grid';
    }
    if (vpPanel) vpPanel.style.display = 'none';
    if (btnP) btnP.classList.add('active');
    if (btnVp) {
      btnVp.classList.remove('active');
      btnVp.classList.remove('vp-active');
    }
  }
}
window.switchLeadershipDesk = switchLeadershipDesk;


window.switchTab = function(sectionId, tabId) {
  const section = document.getElementById(sectionId);
  if (section) {
    section.scrollIntoView({ behavior: 'smooth' });
    const btn = section.querySelector(`.tab-btn[data-tab="${tabId}"]`);
    if (btn) {
      btn.click();
    }
  }
};
