const TOKEN_KEY = 'sv_access_token';
const REFRESH_KEY = 'sv_refresh_token';
const USER_KEY = 'sv_auth_user';

export function getStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY) || sessionStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function getAccessToken() {
  return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY) || '';
}

export function saveSession(user, tokens, remember = true) {
  const store = remember ? localStorage : sessionStorage;
  if (tokens?.accessToken) store.setItem(TOKEN_KEY, tokens.accessToken);
  if (tokens?.refreshToken) store.setItem(REFRESH_KEY, tokens.refreshToken);
  if (user) store.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
  [localStorage, sessionStorage].forEach((s) => {
    s.removeItem(TOKEN_KEY);
    s.removeItem(REFRESH_KEY);
    s.removeItem(USER_KEY);
  });
}

async function refreshSession() {
  const refreshToken = localStorage.getItem(REFRESH_KEY) || sessionStorage.getItem(REFRESH_KEY);
  if (!refreshToken) return false;
  try {
    const res = await fetch('/api/v1/auth/refresh', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    if (!res.ok) return false;
    const json = await res.json();
    const newAccess = json?.data?.tokens?.accessToken || json?.data?.accessToken || json?.accessToken;
    if (!newAccess) return false;
    const store = localStorage.getItem(REFRESH_KEY) ? localStorage : sessionStorage;
    store.setItem(TOKEN_KEY, newAccess);
    const nextRefresh = json?.data?.tokens?.refreshToken || json?.data?.refreshToken;
    if (nextRefresh) store.setItem(REFRESH_KEY, nextRefresh);
    return true;
  } catch {
    return false;
  }
}

export async function apiRequest(endpoint, options = {}) {
  const url = endpoint.startsWith('/api')
    ? endpoint
    : `/api/v1${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;
  const headers = {
    Accept: 'application/json',
    ...(options.headers || {}),
  };
  const token = getAccessToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let body = options.body;
  if (body && typeof body === 'object' && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(url, { ...options, headers, body });
  } catch {
    const netErr = new Error(
      'Unable to connect. Please check your internet connection and try again.'
    );
    netErr.code = 'NETWORK_ERROR';
    throw netErr;
  }

  const isAuthPublicCall =
    endpoint.includes('/auth/login') ||
    endpoint.includes('/auth/verify-otp') ||
    endpoint.includes('/auth/forgot-password') ||
    endpoint.includes('/auth/reset-password');

  if (res.status === 401 && !isAuthPublicCall) {
    const ok = await refreshSession();
    if (ok) {
      headers.Authorization = `Bearer ${getAccessToken()}`;
      try {
        res = await fetch(url, { ...options, headers, body });
      } catch {
        const netErr = new Error(
          'Unable to connect. Please check your internet connection and try again.'
        );
        netErr.code = 'NETWORK_ERROR';
        throw netErr;
      }
    }
    if (res.status === 401 && getAccessToken()) {
      clearSession();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('sv:session-expired'));
      }
    }
  }

  const data = await res.json().catch(() => ({}));
  if (res.status === 403 && data?.errorCode === 'ACCOUNT_DEACTIVATED' && getAccessToken()) {
    clearSession();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('sv:session-expired'));
    }
  }

  if (!res.ok || data.success === false) {
    if (res.status >= 502) {
      const srvErr = new Error(
        'Unable to connect. Please check your internet connection and try again.'
      );
      srvErr.status = res.status;
      srvErr.code = 'NETWORK_ERROR';
      throw srvErr;
    }
    const fieldErrs =
      data.errors && typeof data.errors === 'object'
        ? Object.values(data.errors)
            .map((e) => (e && typeof e === 'object' ? e.message : e))
            .filter(Boolean)
            .join(', ')
        : '';
    const errMsg =
      fieldErrs && fieldErrs !== data.message
        ? `${data.message || 'Validation error'}: ${fieldErrs}`
        : data.message || 'Unable to process request right now.';
    const err = new Error(errMsg);
    err.status = res.status;
    err.code = data?.errorCode || data?.code || '';
    throw err;
  }
  return data;
}

export const api = {
  // Auth
  login: (identifier, password, extra = {}) =>
    apiRequest('/auth/login', {
      method: 'POST',
      body: { identifier, username: identifier, password, ...extra },
    }),
  verifyOtp: (preAuthToken, otp, extra = {}) =>
    apiRequest('/auth/verify-otp', {
      method: 'POST',
      body: { preAuthToken, otp, ...extra },
    }),
  resendOtp: (preAuthToken) =>
    apiRequest('/auth/resend-otp', {
      method: 'POST',
      body: { preAuthToken },
    }),
  forgotPassword: (identifier) =>
    apiRequest('/auth/forgot-password', {
      method: 'POST',
      body: { identifier, email: identifier },
    }),
  resetPassword: (resetToken, newPassword, confirmPassword) =>
    apiRequest('/auth/reset-password', {
      method: 'POST',
      body: { resetToken, newPassword, confirmPassword: confirmPassword || newPassword },
    }),
  logout: () => {
    const refreshToken = localStorage.getItem(REFRESH_KEY) || sessionStorage.getItem(REFRESH_KEY) || '';
    return apiRequest('/auth/logout', { method: 'POST', body: refreshToken ? { refreshToken } : {} }).catch(() => null);
  },
  changePassword: (currentPassword, newPassword) =>
    apiRequest('/auth/change-password', {
      method: 'POST',
      body: { currentPassword, newPassword, confirmPassword: newPassword },
    }),
  getMe: () => apiRequest('/auth/me'),
  getAuthAuditLogs: () => apiRequest('/auth/audit-logs'),

  // Public Website
  getGrades: () => apiRequest('/academic/grades'),
  getPublicAcademicContext: () => apiRequest('/academic/public-context'),
  submitAdmission: (payload) =>
    apiRequest('/admissions/apply', { method: 'POST', body: payload }),
  checkAdmissionStatus: (applicationNumber, phone) =>
    apiRequest(
      `/admissions/status?applicationNumber=${encodeURIComponent(
        applicationNumber || ''
      )}&phone=${encodeURIComponent(phone || '')}`
    ),
  submitAppointment: (payload) =>
    apiRequest('/contact/appointments', { method: 'POST', body: payload }),
  submitContactEnquiry: (payload) =>
    apiRequest('/contact/enquiries', { method: 'POST', body: payload }),
  submitCareerApplication: (payload) =>
    apiRequest('/contact/careers', { method: 'POST', body: payload }),
  subscribeNewsletter: (email) =>
    apiRequest('/contact/newsletter', { method: 'POST', body: { email } }),

  // Role Dashboards
  getManagementDashboard: () => apiRequest('/dashboard/management'),
  getTeacherDashboard: () => apiRequest('/dashboard/teacher'),
  getStudentDashboard: () => apiRequest('/dashboard/student'),
  getParentDashboard: (childId) =>
    apiRequest(childId ? `/dashboard/parent?childId=${encodeURIComponent(childId)}` : '/dashboard/parent'),
  getPlatformDashboard: () => apiRequest('/dashboard/platform'),

  // Management: Students, Teachers, Classes, Subjects
  getStudents: (params = '') => apiRequest(`/students?limit=500${params}`),
  getStudent: (id) => apiRequest(`/students/${encodeURIComponent(id)}`),
  getStudentStats: () => apiRequest('/students/dashboard/stats'),
  createStudent: (payload) => apiRequest('/students', { method: 'POST', body: payload }),
  updateStudent: (id, payload) =>
    apiRequest(`/students/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload }),
  getNextAdmissionNumber: () => apiRequest('/students/admission-numbers/next'),
  checkAdmissionNumber: (admissionNo, excludeStudentId = '') =>
    apiRequest(
      `/students/admission-numbers/check?admissionNo=${encodeURIComponent(admissionNo || '')}${
        excludeStudentId ? `&excludeStudentId=${encodeURIComponent(excludeStudentId)}` : ''
      }`
    ),
  updateAdmissionNumber: (id, payload) =>
    apiRequest(`/students/${encodeURIComponent(id)}/admission-number`, { method: 'PATCH', body: payload }),
  allocateStudentClass: (payload) =>
    apiRequest('/students/bulk/allocate-class', { method: 'PATCH', body: payload }),
  updateStudentStatus: (id, payload) =>
    apiRequest(`/students/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: payload }),
  getStudentDocuments: (studentId, params = '') =>
    apiRequest(
      studentId
        ? `/students/${encodeURIComponent(studentId)}/documents`
        : `/students/documents${params ? `?${params}` : ''}`
    ),
  uploadStudentDocument: (studentId, payload) =>
    apiRequest(`/students/${encodeURIComponent(studentId)}/documents`, {
      method: 'POST',
      body: payload,
    }),
  verifyStudentDocument: (docId, status, remarks = '') =>
    apiRequest(`/students/documents/${encodeURIComponent(docId)}/status`, {
      method: 'PATCH',
      body: { status, remarks },
    }),
  deleteStudentDocument: (docId) =>
    apiRequest(`/students/documents/${encodeURIComponent(docId)}`, { method: 'DELETE' }),
  postStudentPtm: (studentId, payload) =>
    apiRequest(`/students/${encodeURIComponent(studentId)}/ptms`, { method: 'POST', body: payload }),

  getTeachers: () => apiRequest('/teachers?limit=300'),
  getTeacher: (id) => apiRequest(`/teachers/${encodeURIComponent(id)}`),
  getNonTeachingStaff: () => apiRequest('/teachers/non-teaching'),
  createTeacher: (payload) => apiRequest('/teachers', { method: 'POST', body: payload }),
  updateTeacher: (id, payload) =>
    apiRequest(`/teachers/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload }),
  getNextEmployeeId: (category = 'Teaching') =>
    apiRequest(`/teachers/employee-ids/next?category=${encodeURIComponent(category)}`),
  checkEmployeeId: (employeeId, excludeTeacherId = '') =>
    apiRequest(
      `/teachers/employee-ids/check?employeeId=${encodeURIComponent(employeeId || '')}${
        excludeTeacherId ? `&excludeTeacherId=${encodeURIComponent(excludeTeacherId)}` : ''
      }`
    ),
  updateEmployeeId: (id, payload) =>
    apiRequest(`/teachers/${encodeURIComponent(id)}/employee-id`, { method: 'PATCH', body: payload }),
  updateTeacherAllocations: (id, payload) =>
    apiRequest(`/teachers/${encodeURIComponent(id)}/allocations`, { method: 'PATCH', body: payload }),
  updateTeacherStatus: (id, payload) =>
    apiRequest(`/teachers/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: payload }),
  provisionTeacherAccount: (id, payload) =>
    apiRequest(`/teachers/${encodeURIComponent(id)}/account`, { method: 'POST', body: payload }),
  updateTeacherPermissions: (id, payload) =>
    apiRequest(`/teachers/${encodeURIComponent(id)}/permissions`, { method: 'PATCH', body: payload }),

  getAcademicDashboard: () => apiRequest('/academic/dashboard'),
  getAcademicYears: () => apiRequest('/academic/years'),
  createAcademicYear: (payload) =>
    apiRequest('/academic/years', { method: 'POST', body: payload }),
  updateAcademicYear: (id, payload) =>
    apiRequest(`/academic/years/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload }),
  setCurrentAcademicYear: (id) =>
    apiRequest(`/academic/years/${encodeURIComponent(id)}/set-current`, { method: 'PATCH' }),
  createGrade: (payload) => apiRequest('/academic/grades', { method: 'POST', body: payload }),
  updateGrade: (id, payload) =>
    apiRequest(`/academic/grades/${id}`, { method: 'PATCH', body: payload }),
  getClasses: (params = '') =>
    apiRequest(`/academic/classes?limit=200${params ? `&${params.replace(/^[?&]/, '')}` : ''}`),
  getClassById: (id) => apiRequest(`/academic/classes/${encodeURIComponent(id)}`),
  createClass: (payload) => apiRequest('/academic/classes', { method: 'POST', body: payload }),
  updateClass: (id, payload) =>
    apiRequest(`/academic/classes/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload }),
  seedDefaultClassSections: (payload = {}) =>
    apiRequest('/academic/classes/seed-defaults', { method: 'POST', body: payload }),
  assignClassTeacher: (id, teacherId, extra = {}) =>
    apiRequest(`/academic/classes/${encodeURIComponent(id)}/assign-teacher`, {
      method: 'POST',
      body: { teacherId, isClassTeacher: true, ...extra },
    }),
  allocateClassStudents: (id, payload) =>
    apiRequest(`/academic/classes/${encodeURIComponent(id)}/allocate-students`, {
      method: 'POST',
      body: payload,
    }),
  getSubjects: (params = '') =>
    apiRequest(`/academic/subjects?limit=200${params ? `&${params.replace(/^[?&]/, '')}` : ''}`),
  seedDefaultSubjects: () =>
    apiRequest('/academic/subjects/seed-defaults', { method: 'POST', body: {} }),
  createSubject: (payload) =>
    apiRequest('/academic/subjects', { method: 'POST', body: payload }),
  updateSubject: (id, payload) =>
    apiRequest(`/academic/subjects/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload }),
  deleteSubject: (id) =>
    apiRequest(`/academic/subjects/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  allocateSubjectToClass: (payload) =>
    apiRequest('/academic/subjects/allocate', { method: 'POST', body: payload }),
  getSyllabusPlans: (params = '') =>
    apiRequest(`/academic/syllabus${params ? `?${params.replace(/^[?&]/, '')}` : ''}`),
  getSyllabusPlanById: (id) => apiRequest(`/academic/syllabus/${encodeURIComponent(id)}`),
  upsertSyllabusPlan: (payload) =>
    apiRequest('/academic/syllabus', { method: 'POST', body: payload }),
  deleteSyllabusPlan: (id) =>
    apiRequest(`/academic/syllabus/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  addSyllabusChapter: (syllabusId, payload) =>
    apiRequest(`/academic/syllabus/${encodeURIComponent(syllabusId)}/chapters`, {
      method: 'POST',
      body: payload,
    }),
  updateSyllabusChapter: (syllabusId, chapterId, payload) =>
    apiRequest(
      `/academic/syllabus/${encodeURIComponent(syllabusId)}/chapters/${encodeURIComponent(chapterId)}`,
      { method: 'PATCH', body: payload }
    ),
  deleteSyllabusChapter: (syllabusId, chapterId) =>
    apiRequest(
      `/academic/syllabus/${encodeURIComponent(syllabusId)}/chapters/${encodeURIComponent(chapterId)}`,
      { method: 'DELETE' }
    ),
  uploadSyllabusDocument: (syllabusId, payload) =>
    apiRequest(`/academic/syllabus/${encodeURIComponent(syllabusId)}/documents`, {
      method: 'POST',
      body: payload,
    }),
  deleteSyllabusDocument: (syllabusId, docId) =>
    apiRequest(
      `/academic/syllabus/${encodeURIComponent(syllabusId)}/documents/${encodeURIComponent(docId)}`,
      { method: 'DELETE' }
    ),
  getSyllabusReports: (params = '') =>
    apiRequest(`/academic/syllabus/reports${params ? `?${params.replace(/^[?&]/, '')}` : ''}`),
  getAcademicReports: (params = {}) => {
    const q = new URLSearchParams();
    Object.entries(params || {}).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '' && v !== 'ALL') q.set(k, v);
    });
    const qs = q.toString();
    return apiRequest(`/academic/reports${qs ? `?${qs}` : ''}`);
  },
  getAssignments: () => apiRequest('/academic/assignments'),
  createAssignment: (payload) =>
    apiRequest('/academic/assignments', { method: 'POST', body: payload }),

  // Admissions (Admin)
  getAdmissions: () => apiRequest('/admissions?limit=150'),
  updateAdmissionStatus: (id, status, remarks = '') =>
    apiRequest(`/admissions/${id}/status`, { method: 'PATCH', body: { status, remarks } }),
  enrollAdmission: (id, payload = {}) =>
    apiRequest(`/admissions/${id}/enroll`, { method: 'POST', body: payload }),

  // Transfers / Exit (TC)
  getTransfers: (params = '') => apiRequest(`/transfers${params ? `?${params}` : ''}`),
  createTransfer: (payload) => apiRequest('/transfers', { method: 'POST', body: payload }),
  verifyTransferParent: (id, payload) =>
    apiRequest(`/transfers/${encodeURIComponent(id)}/verify-parent`, { method: 'PUT', body: payload }),
  updateTransferClearance: (id, payload) =>
    apiRequest(`/transfers/${encodeURIComponent(id)}/clearance`, { method: 'PUT', body: payload }),
  principalDecisionTransfer: (id, payload) =>
    apiRequest(`/transfers/${encodeURIComponent(id)}/principal-decision`, { method: 'PUT', body: payload }),
  issueTransferTc: (id, payload = {}) =>
    apiRequest(`/transfers/${encodeURIComponent(id)}/issue-tc`, { method: 'POST', body: payload }),

  // Certificates & Issuance Permissions
  getCertificates: (params = {}) => {
    const query =
      typeof params === 'string'
        ? params.replace(/^[?&]/, '')
        : new URLSearchParams(
            Object.entries(params || {}).filter(([, v]) => v !== '' && v !== undefined && v !== null && v !== 'ALL')
          ).toString();
    return apiRequest(`/certificates${query ? `?${query}` : ''}`);
  },
  createCertificateRequest: (payload) =>
    apiRequest('/certificates', { method: 'POST', body: payload }),
  reviewCertificateRequest: (id, payload) =>
    apiRequest(`/certificates/${encodeURIComponent(id)}/review`, { method: 'PATCH', body: payload }),
  issueCertificate: (id, payload = {}) =>
    apiRequest(`/certificates/${encodeURIComponent(id)}/issue`, { method: 'POST', body: payload }),
  revokeCertificate: (id, payload = {}) =>
    apiRequest(`/certificates/${encodeURIComponent(id)}/revoke`, { method: 'PATCH', body: payload }),
  getCertificatePermissions: () => apiRequest('/certificates/permissions'),
  updateCertificatePermission: (certificateType, payload) =>
    apiRequest(`/certificates/permissions/${encodeURIComponent(certificateType)}`, {
      method: 'PUT',
      body: payload,
    }),

  // Attendance & Timetable
  getTeacherClasses: () => apiRequest('/attendance/teacher/classes'),
  getClassStudents: (cls, sec, session) =>
    apiRequest(
      `/attendance/classes/${encodeURIComponent(cls)}/${encodeURIComponent(sec)}/students${
        session ? `?session=${encodeURIComponent(session)}` : ''
      }`
    ),
  getAttendanceDailyRoster: (cls, sec, date) =>
    apiRequest(
      `/attendance/classes/${encodeURIComponent(cls)}/${encodeURIComponent(sec)}/students?date=${encodeURIComponent(
        date || new Date().toISOString().slice(0, 10)
      )}`
    ),
  getAttendanceHistory: (params = '') => apiRequest(`/attendance/history${params}`),
  markAttendance: (payload) => apiRequest('/attendance/mark', { method: 'POST', body: payload }),
  reopenAttendanceRegister: (payload) =>
    apiRequest('/attendance/reopen', { method: 'POST', body: payload }),
  getAttendanceCorrections: () => apiRequest('/attendance/management/corrections'),
  createAttendanceCorrectionRequest: (payload) =>
    apiRequest('/attendance/management/corrections', { method: 'POST', body: payload }),
  reviewAttendanceCorrectionRequest: (id, payload) =>
    apiRequest(`/attendance/management/corrections/${encodeURIComponent(id)}/review`, {
      method: 'PATCH',
      body: payload,
    }),
  getAttendanceMonthlySummary: (month, cls = '', sec = '') => {
    const q = new URLSearchParams();
    if (month) q.set('month', month);
    if (cls && cls !== 'ALL') q.set('class', cls);
    if (sec && sec !== 'ALL') q.set('section', sec);
    return apiRequest(`/attendance/management/monthly-summary?${q.toString()}`);
  },
  updateStudentAttendanceRecord: (id, payload) =>
    apiRequest(`/attendance/records/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload }),

  // Staff Attendance (Authorised Personnel Only)
  getStaffDailyAttendance: (date, dept = '') => {
    const q = new URLSearchParams();
    if (date) q.set('date', date);
    if (dept && dept !== 'ALL') q.set('department', dept);
    return apiRequest(`/attendance/staff/daily?${q.toString()}`);
  },
  markStaffAttendance: (payload) =>
    apiRequest('/attendance/staff/mark', { method: 'POST', body: payload }),
  correctStaffAttendanceRecord: (id, payload) =>
    apiRequest(`/attendance/staff/records/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: payload,
    }),
  getStaffAttendanceHistory: (params = {}) => {
    const q = new URLSearchParams();
    Object.entries(params || {}).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '' && v !== 'ALL') q.set(k, v);
    });
    return apiRequest(`/attendance/staff/history?${q.toString()}`);
  },
  getStaffMonthlyReport: (month, dept = '') => {
    const q = new URLSearchParams();
    if (month) q.set('month', month);
    if (dept && dept !== 'ALL') q.set('department', dept);
    return apiRequest(`/attendance/staff/monthly-report?${q.toString()}`);
  },

  getTimetable: (academicYear = '') =>
    apiRequest(
      `/timetable/management/overview${academicYear ? `?academicYear=${encodeURIComponent(academicYear)}` : ''}`
    ).catch(() => apiRequest('/timetable/today')),
  getPeriodTimings: (academicYear = '', wing = 'ALL') =>
    apiRequest(
      `/timetable/timings?${new URLSearchParams({
        ...(academicYear ? { academicYear } : {}),
        ...(wing ? { wing } : {}),
      }).toString()}`
    ),
  savePeriodTimings: (payload) =>
    apiRequest('/timetable/timings', { method: 'PUT', body: payload }),
  getClassTimetable: (className, section = 'A', academicYear = '') => {
    const q = new URLSearchParams({ section });
    if (academicYear) q.set('academicYear', academicYear);
    return apiRequest(`/timetable/class/${encodeURIComponent(className)}?${q.toString()}`);
  },
  getTeacherTimetableByRef: (teacherRef, academicYear = '') =>
    apiRequest(
      `/timetable/teacher/${encodeURIComponent(teacherRef)}${
        academicYear ? `?academicYear=${encodeURIComponent(academicYear)}` : ''
      }`
    ),
  getRoomAllocations: (academicYear = '', day = 'ALL') => {
    const q = new URLSearchParams();
    if (academicYear) q.set('academicYear', academicYear);
    if (day && day !== 'ALL') q.set('day', day);
    return apiRequest(`/timetable/rooms?${q.toString()}`);
  },
  scanTimetableConflicts: (academicYear = '') =>
    apiRequest(`/timetable/conflicts${academicYear ? `?academicYear=${encodeURIComponent(academicYear)}` : ''}`),
  validateTimetableConflict: (payload) =>
    apiRequest('/timetable/validate-conflict', { method: 'POST', body: payload }),
  getTodayTimetable: () => apiRequest('/timetable/today'),
  getTeacherTimetable: () => apiRequest('/teachers/me/timetable'),
  createTimetableSlot: (payload) =>
    apiRequest('/timetable/assign', { method: 'POST', body: payload }),
  updateTimetableSlot: (id, payload) =>
    apiRequest(`/timetable/slots/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload }),
  deleteTimetableSlot: (id) =>
    apiRequest(`/timetable/slots/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  publishTimetable: (payload) =>
    apiRequest('/timetable/publish', { method: 'POST', body: payload }),

  // Exams & Marks
  getExams: (params = '') => apiRequest(`/exams${params ? `?${params.replace(/^[?&]/, '')}` : ''}`),
  getExamById: (id) => apiRequest(`/exams/${encodeURIComponent(id)}`),
  createExam: (payload) => apiRequest('/exams', { method: 'POST', body: payload }),
  updateExam: (id, payload) =>
    apiRequest(`/exams/${encodeURIComponent(id)}`, { method: 'PUT', body: payload }),
  updateExamClassSetup: (id, payload) =>
    apiRequest(`/exams/${encodeURIComponent(id)}/class-setup`, { method: 'PATCH', body: payload }),
  getExamSchedule: (id, className = '') =>
    apiRequest(
      `/exams/${encodeURIComponent(id)}/schedule${
        className && className !== 'ALL' ? `?class=${encodeURIComponent(className)}` : ''
      }`
    ),
  createExamSchedule: (id, payload) =>
    apiRequest(`/exams/${encodeURIComponent(id)}/schedule`, { method: 'POST', body: payload }),
  getSubjectMarksSheet: (id, className, section, subject) =>
    apiRequest(
      `/exams/${encodeURIComponent(id)}/marks-sheet?${new URLSearchParams({
        class: className,
        section,
        subject,
      }).toString()}`
    ),
  enterExamMarks: (id, payload) =>
    apiRequest(`/exams/${encodeURIComponent(id)}/marks`, { method: 'POST', body: payload }),
  modifyExamMark: (markId, payload) =>
    apiRequest(`/exams/marks/${encodeURIComponent(markId)}/subject`, {
      method: 'PATCH',
      body: payload,
    }),
  verifyExamMarks: (id, payload) =>
    apiRequest(`/exams/${encodeURIComponent(id)}/verify-marks`, { method: 'POST', body: payload }),
  calculateExamResults: (id, className, section = 'A') =>
    apiRequest(
      `/exams/${encodeURIComponent(id)}/calculate-results?${new URLSearchParams({
        class: className,
        section,
      }).toString()}`,
      { method: 'POST' }
    ),
  getExamClassDossier: (id, className, section = 'A') =>
    apiRequest(
      `/exams/${encodeURIComponent(id)}/class/${encodeURIComponent(className)}/${encodeURIComponent(section)}/dossier`
    ),
  publishExam: (id, publish = true) =>
    apiRequest(`/exams/${encodeURIComponent(id)}/publish`, { method: 'POST', body: { publish } }),
  generateExamReportCards: (id, payload = {}) =>
    apiRequest(`/exams/${encodeURIComponent(id)}/report-cards`, { method: 'POST', body: payload }),
  getPreviousExamsArchive: (params = '') =>
    apiRequest(`/exams/archive/previous${params ? `?${params.replace(/^[?&]/, '')}` : ''}`),
  getMarks: (params = '') => apiRequest(`/marks${params}`),
  saveMarks: (payload) => apiRequest('/marks', { method: 'POST', body: payload }),
  getReportCards: () => apiRequest('/report-cards/history'),

  // Fees & Receipts
  getFees: () => apiRequest('/fees/pending?limit=150').catch(() => apiRequest('/fees?limit=100')),
  getFeeOverview: (academicYear = '') =>
    apiRequest(`/fees/dashboard-overview${academicYear ? `?academicYear=${encodeURIComponent(academicYear)}` : ''}`),
  getPendingFees: (params = '') =>
    apiRequest(`/fees/pending${params ? `?${params.replace(/^[?&]/, '')}` : ''}`),
  getFeeStructures: (params = '') =>
    apiRequest(`/fees/structures${params ? `?${params.replace(/^[?&]/, '')}` : ''}`),
  createFeeStructure: (payload) =>
    apiRequest('/fees/structures', { method: 'POST', body: payload }),
  updateFeeStructure: (id, payload) =>
    apiRequest(`/fees/structures/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload }),
  getFeeCategories: (params = '') =>
    apiRequest(`/fees/categories${params ? `?${params.replace(/^[?&]/, '')}` : ''}`),
  createFeeCategory: (payload) =>
    apiRequest('/fees/categories', { method: 'POST', body: payload }),
  updateFeeCategory: (id, payload) =>
    apiRequest(`/fees/categories/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload }),
  deleteFeeCategory: (id) =>
    apiRequest(`/fees/categories/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  assignStudentFee: (payload) =>
    apiRequest('/fees/assign', { method: 'POST', body: payload }),
  recordFeePayment: (payload) =>
    apiRequest('/fees/record-payment', {
      method: 'POST',
      body: {
        ...payload,
        paymentMethod: payload?.paymentMethod || payload?.paymentMode || 'CASH',
      },
    }),
  verifyRecordedPayment: (paymentId, payload) =>
    apiRequest(`/fees/payments/${encodeURIComponent(paymentId)}/verify`, {
      method: 'PATCH',
      body: payload,
    }),
  getPaymentHistory: (params = '') => {
    const query =
      typeof params === 'string'
        ? params.replace(/^[?&]/, '')
        : new URLSearchParams(
            Object.entries(params || {}).filter(([, v]) => v !== '' && v !== undefined && v !== null && v !== 'ALL')
          ).toString();
    return apiRequest(`/payments/history${query ? `?${query}` : ''}`);
  },
  getFeeReceipt: (receiptNumber) =>
    apiRequest(`/payments/receipts/${encodeURIComponent(receiptNumber)}`),
  getFeeCollectionReport: (params = {}) => {
    const query =
      typeof params === 'string'
        ? params.replace(/^[?&]/, '')
        : new URLSearchParams(
            Object.entries(params || {}).filter(([, v]) => v !== '' && v !== undefined && v !== null && v !== 'ALL')
          ).toString();
    return apiRequest(`/fees/reports${query ? `?${query}` : ''}`);
  },
  getFeeApprovalRequests: (params = {}) => {
    const query =
      typeof params === 'string'
        ? params.replace(/^[?&]/, '')
        : new URLSearchParams(
            Object.entries(params || {}).filter(([, v]) => v !== '' && v !== undefined && v !== null && v !== 'ALL')
          ).toString();
    return apiRequest(`/fees/approvals${query ? `?${query}` : ''}`);
  },
  createFeeApprovalRequest: (payload) =>
    apiRequest('/fees/approvals', { method: 'POST', body: payload }),
  reviewFeeApprovalRequest: (id, payload) =>
    apiRequest(`/fees/approvals/${encodeURIComponent(id)}/review`, {
      method: 'PATCH',
      body: payload,
    }),
  sendFeeReminder: (payload) =>
    apiRequest('/fees/reminders/send', { method: 'POST', body: payload }),

  // Discipline & Merits
  getDiscipline: (params = {}) => {
    const query =
      typeof params === 'string'
        ? params.replace(/^[?&]/, '')
        : new URLSearchParams(
            Object.entries(params || {}).filter(([, v]) => v !== '' && v !== undefined && v !== null && v !== 'ALL')
          ).toString();
    return apiRequest(`/discipline${query ? `?${query}` : ''}`);
  },
  getDisciplineById: (id) => apiRequest(`/discipline/${encodeURIComponent(id)}`),
  getBehaviourReports: (params = {}) => {
    const query =
      typeof params === 'string'
        ? params.replace(/^[?&]/, '')
        : new URLSearchParams(
            Object.entries(params || {}).filter(([, v]) => v !== '' && v !== undefined && v !== null && v !== 'ALL')
          ).toString();
    return apiRequest(`/discipline/behaviour-reports${query ? `?${query}` : ''}`);
  },
  getDisciplineAuthorizedStaff: () => apiRequest('/discipline/authorized-staff'),
  createDiscipline: (payload) => apiRequest('/discipline', { method: 'POST', body: payload }),
  updateDiscipline: (id, payload) =>
    apiRequest(`/discipline/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload }),
  addDisciplineFollowUp: (id, payload) =>
    apiRequest(`/discipline/${encodeURIComponent(id)}/follow-ups`, { method: 'POST', body: payload }),
  addDisciplineParentComm: (id, payload) =>
    apiRequest(`/discipline/${encodeURIComponent(id)}/parent-communications`, { method: 'POST', body: payload }),
  updateDisciplineAccess: (id, payload) =>
    apiRequest(`/discipline/${encodeURIComponent(id)}/access`, { method: 'PATCH', body: payload }),
  getMyLeaves: () => apiRequest('/teachers/leaves'),
  applyLeave: (payload) => apiRequest('/teachers/leaves', { method: 'POST', body: payload }),
  updateLeaveStatus: (id, status, remarks = '') =>
    apiRequest(`/teachers/leaves/${id}/status`, {
      method: 'PATCH',
      body: { status, reviewRemarks: remarks },
    }),

  // Leave Management Suite
  getLeaveRequests: (params = {}) => {
    const query =
      typeof params === 'string'
        ? params.replace(/^[?&]/, '')
        : new URLSearchParams(
            Object.entries(params || {}).filter(([, v]) => v !== '' && v !== undefined && v !== null && v !== 'ALL')
          ).toString();
    return apiRequest(`/leaves/requests${query ? `?${query}` : ''}`);
  },
  createLeaveRequest: (payload) =>
    apiRequest('/leaves/requests', { method: 'POST', body: payload }),
  recommendLeaveRequest: (id, payload) =>
    apiRequest(`/leaves/requests/${encodeURIComponent(id)}/recommend`, {
      method: 'PATCH',
      body: payload,
    }),
  reviewLeaveRequest: (id, payload) =>
    apiRequest(`/leaves/requests/${encodeURIComponent(id)}/review`, {
      method: 'PATCH',
      body: payload,
    }),
  getLeaveCategories: (params = '') =>
    apiRequest(`/leaves/categories${params ? `?${params.replace(/^[?&]/, '')}` : ''}`),
  createLeaveCategory: (payload) =>
    apiRequest('/leaves/categories', { method: 'POST', body: payload }),
  updateLeaveCategory: (id, payload) =>
    apiRequest(`/leaves/categories/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload }),
  deleteLeaveCategory: (id) =>
    apiRequest(`/leaves/categories/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  getLeaveBalances: (params = '') =>
    apiRequest(`/leaves/balances${params ? `?${params.replace(/^[?&]/, '')}` : ''}`),
  adjustLeaveBalance: (teacherId, payload) =>
    apiRequest(`/leaves/balances/${encodeURIComponent(teacherId)}`, { method: 'PATCH', body: payload }),
  getLeaveReports: (params = {}) => {
    const query =
      typeof params === 'string'
        ? params.replace(/^[?&]/, '')
        : new URLSearchParams(
            Object.entries(params || {}).filter(([, v]) => v !== '' && v !== undefined && v !== null && v !== 'ALL')
          ).toString();
    return apiRequest(`/leaves/reports${query ? `?${query}` : ''}`);
  },
  getLeaveApprovalPolicy: () => apiRequest('/leaves/policy'),
  updateLeaveApprovalPolicy: (payload) =>
    apiRequest('/leaves/policy', { method: 'PUT', body: payload }),
  getAppointments: (params = {}) => {
    const query =
      typeof params === 'string'
        ? params.replace(/^[?&]/, '')
        : new URLSearchParams(
            Object.entries(params || {}).filter(([, v]) => v !== '' && v !== undefined && v !== null && v !== 'ALL')
          ).toString();
    return apiRequest(`/appointments${query ? `?${query}` : ''}`);
  },
  bookAppointment: (payload) =>
    apiRequest('/appointments/book', { method: 'POST', body: payload }),
  updateAppointment: (id, payload) =>
    apiRequest(`/appointments/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: payload }),
  addAppointmentFollowUp: (id, payload) =>
    apiRequest(`/appointments/${encodeURIComponent(id)}/follow-ups`, { method: 'POST', body: payload }),
  getContactEnquiries: (params = {}) => {
    const query =
      typeof params === 'string'
        ? params.replace(/^[?&]/, '')
        : new URLSearchParams(
            Object.entries(params || {}).filter(([, v]) => v !== '' && v !== undefined && v !== null && v !== 'ALL')
          ).toString();
    return apiRequest(`/contact/enquiries${query ? `?${query}` : ''}`);
  },
  createStaffEnquiry: (payload) =>
    apiRequest('/contact/enquiries/staff', { method: 'POST', body: payload }),
  updateEnquiryStatus: (id, payload) =>
    apiRequest(`/contact/enquiries/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: payload }),
  addEnquiryFollowUp: (id, payload) =>
    apiRequest(`/contact/enquiries/${encodeURIComponent(id)}/follow-ups`, { method: 'POST', body: payload }),
  getEvents: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, v);
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest(`/events${suffix}`);
  },
  createEvent: (payload) => apiRequest('/events', { method: 'POST', body: payload }),
  updateEvent: (id, payload) =>
    apiRequest(`/events/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload }),
  deleteEvent: (id) => apiRequest(`/events/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  addEventParticipant: (id, payload) =>
    apiRequest(`/events/${encodeURIComponent(id)}/participants`, { method: 'POST', body: payload }),
  updateEventParticipant: (id, participantId, payload) =>
    apiRequest(`/events/${encodeURIComponent(id)}/participants/${encodeURIComponent(participantId)}`, {
      method: 'PATCH',
      body: payload,
    }),
  removeEventParticipant: (id, participantId) =>
    apiRequest(`/events/${encodeURIComponent(id)}/participants/${encodeURIComponent(participantId)}`, {
      method: 'DELETE',
    }),
  sendEventAnnouncement: (id, payload) =>
    apiRequest(`/events/${encodeURIComponent(id)}/announcements`, { method: 'POST', body: payload }),
  getManagementNotifications: () => apiRequest('/management/notifications'),
  sendManagementNotification: (payload) =>
    apiRequest('/management/notifications', { method: 'POST', body: payload }),
  getCommunicationDirectory: () => apiRequest('/management/communication/directory'),
  getManagementMessages: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, v);
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest(`/management/messages${suffix}`);
  },
  sendManagementMessage: (payload) =>
    apiRequest('/management/messages', { method: 'POST', body: payload }),
  replyManagementMessage: (id, payload) =>
    apiRequest(`/management/messages/${encodeURIComponent(id)}/reply`, {
      method: 'POST',
      body: payload,
    }),
  updateMessageStatus: (id, payload) =>
    apiRequest(`/management/messages/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: payload,
    }),
  markAllMessagesRead: () =>
    apiRequest('/management/messages/read-all', { method: 'PATCH' }),
  getReportsAnalytics: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, v);
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest(`/management/reports-analytics${suffix}`);
  },
  getReportsExports: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, v);
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest(`/management/reports-exports${suffix}`);
  },
  downloadReportExport: async (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, v);
    });
    const url = `/api/v1/management/reports-exports/download?${qs.toString()}`;
    const headers = {};
    const token = getAccessToken();
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetch(url, { headers });
    if (!res.ok) {
      let msg = `Export failed (${res.status})`;
      try {
        const errJson = await res.json();
        if (errJson?.message) msg = errJson.message;
      } catch {
        // ignore non-json
      }
      throw new Error(msg);
    }
    const blob = await res.blob();
    const disp = res.headers.get('Content-Disposition') || '';
    const match = disp.match(/filename="([^"]+)"/);
    const ext = params.format === 'EXCEL' ? 'xls' : params.format === 'PDF' ? 'pdf' : 'csv';
    const filename = match ? match[1] : `report-${new Date().toISOString().slice(0, 10)}.${ext}`;
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(blobUrl);
    return { filename };
  },
  updateReportExportPolicy: (payload) =>
    apiRequest('/management/reports-exports/permissions', { method: 'PATCH', body: payload }),
  getManagementProfile: () => apiRequest('/management/profile'),
  updateManagementProfile: (payload) =>
    apiRequest('/management/profile', { method: 'PATCH', body: payload }),
  getSettingsSecurity: () => apiRequest('/management/settings-security'),
  updateSettingsSecurity: (payload) =>
    apiRequest('/management/settings-security', { method: 'PATCH', body: payload }),
  revokeActiveSession: (sessionId) =>
    apiRequest(`/management/settings-security/sessions/${encodeURIComponent(sessionId)}`, {
      method: 'DELETE',
    }),
  revokeOtherSessions: (keepSessionId) =>
    apiRequest('/management/settings-security/sessions/revoke-others', {
      method: 'POST',
      body: keepSessionId ? { keepSessionId } : {},
    }),
  getMyPermissions: () => apiRequest('/management/permissions/my'),
  getSubAdminPermissionDirectory: () => apiRequest('/management/permissions/users'),
  updateSubAdminUserPermissions: (userId, payload) =>
    apiRequest(`/management/permissions/users/${encodeURIComponent(userId)}`, {
      method: 'PUT',
      body: payload,
    }),
  applySubAdminPreset: (userId, payload) =>
    apiRequest(`/management/permissions/users/${encodeURIComponent(userId)}/apply-preset`, {
      method: 'POST',
      body: payload,
    }),
  updateSubAdminDelegationStatus: (userId, payload) =>
    apiRequest(`/management/permissions/users/${encodeURIComponent(userId)}/delegation-status`, {
      method: 'PATCH',
      body: payload,
    }),
  getPermissionChangeHistory: (userId = '') => {
    const suffix = userId ? `?userId=${encodeURIComponent(userId)}` : '';
    return apiRequest(`/management/permissions/history${suffix}`);
  },
  getSubSuperAdminDashboard: () => apiRequest('/management/sub-super-admin/dashboard'),
  getSubSuperAdminStudentsOversight: () =>
    apiRequest('/management/sub-super-admin/students-oversight'),
  getSubSuperAdminFacultySupervision: () =>
    apiRequest('/management/sub-super-admin/faculty-supervision'),
  getAcademicStructureRequests: (status = 'ALL') =>
    apiRequest(`/management/academic-structure-requests?status=${encodeURIComponent(status)}`),
  createAcademicStructureRequest: (payload) =>
    apiRequest('/management/academic-structure-requests', { method: 'POST', body: payload }),
  reviewAcademicStructureRequest: (id, payload) =>
    apiRequest(`/management/academic-structure-requests/${encodeURIComponent(id)}/review`, {
      method: 'PATCH',
      body: payload,
    }),
  getSubSuperAdminSyllabusOversight: (academicYear = 'ALL') =>
    apiRequest(
      `/management/sub-super-admin/syllabus-oversight?academicYear=${encodeURIComponent(academicYear)}`
    ),
  getSubSuperAdminAttendanceOversight: () =>
    apiRequest('/management/sub-super-admin/attendance-oversight'),
  getSubSuperAdminTimetableOversight: (academicYear = 'ALL') =>
    apiRequest(
      `/management/sub-super-admin/timetable-oversight?academicYear=${encodeURIComponent(academicYear)}`
    ),
  getApprovalCentre: () => apiRequest('/management/approvals/centre'),
  processApprovalCentreAction: (domain, id, payload) =>
    apiRequest(
      `/management/approvals/centre/${encodeURIComponent(domain)}/${encodeURIComponent(id)}/action`,
      { method: 'POST', body: payload }
    ),
  getSubSuperAdminTransportOversight: () =>
    apiRequest('/management/sub-super-admin/transport-oversight'),
  managementTaskAction: (id, payload) =>
    apiRequest(`/tasks/${encodeURIComponent(id)}/management-action`, {
      method: 'POST',
      body: payload,
    }),
  reviewEventProposal: (id, payload) =>
    apiRequest(`/events/${encodeURIComponent(id)}/review-proposal`, {
      method: 'PATCH',
      body: payload,
    }),
  getApprovalHistory: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, v);
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest(`/management/approvals/history${suffix}`);
  },
  getAdminActivity: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, v);
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest(`/management/admin-activity${suffix}`);
  },
  getTeacherNotifications: () => apiRequest('/teachers/notifications'),
  createTeacherNotification: (payload) =>
    apiRequest('/teachers/notifications', { method: 'POST', body: payload }),

  // Transport Management
  getTransportOverview: () => apiRequest('/transport/overview'),
  createTransportVehicle: (payload) =>
    apiRequest('/transport/vehicles', { method: 'POST', body: payload }),
  updateTransportVehicle: (id, payload) =>
    apiRequest(`/transport/vehicles/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload }),
  addVehicleDocument: (vehicleId, payload) =>
    apiRequest(`/transport/vehicles/${encodeURIComponent(vehicleId)}/documents`, {
      method: 'POST',
      body: payload,
    }),
  updateVehicleDocument: (vehicleId, docId, payload) =>
    apiRequest(
      `/transport/vehicles/${encodeURIComponent(vehicleId)}/documents/${encodeURIComponent(docId)}`,
      { method: 'PATCH', body: payload }
    ),
  deleteVehicleDocument: (vehicleId, docId) =>
    apiRequest(
      `/transport/vehicles/${encodeURIComponent(vehicleId)}/documents/${encodeURIComponent(docId)}`,
      { method: 'DELETE' }
    ),
  createTransportRoute: (payload) =>
    apiRequest('/transport/routes', { method: 'POST', body: payload }),
  updateTransportRoute: (id, payload) =>
    apiRequest(`/transport/routes/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload }),
  addTransportStop: (routeId, payload) =>
    apiRequest(`/transport/routes/${encodeURIComponent(routeId)}/stops`, {
      method: 'POST',
      body: payload,
    }),
  updateTransportStop: (routeId, stopId, payload) =>
    apiRequest(
      `/transport/routes/${encodeURIComponent(routeId)}/stops/${encodeURIComponent(stopId)}`,
      { method: 'PATCH', body: payload }
    ),
  deleteTransportStop: (routeId, stopId) =>
    apiRequest(
      `/transport/routes/${encodeURIComponent(routeId)}/stops/${encodeURIComponent(stopId)}`,
      { method: 'DELETE' }
    ),
  allocateStudentTransport: (payload) =>
    apiRequest('/transport/allocations', { method: 'POST', body: payload }),
  removeStudentTransportAllocation: (studentId) =>
    apiRequest(`/transport/allocations/${encodeURIComponent(studentId)}`, { method: 'DELETE' }),
  getTransportFeesOverview: () => apiRequest('/transport/fees'),
  getTransportNotices: () => apiRequest('/transport/notices'),
  createTransportNotice: (payload) =>
    apiRequest('/transport/notices', { method: 'POST', body: payload }),
  deleteTransportNotice: (id) =>
    apiRequest(`/transport/notices/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // Inventory & Assets
  getInventoryAssets: (params = {}) => {
    const query =
      typeof params === 'string'
        ? params.replace(/^[?&]/, '')
        : new URLSearchParams(
            Object.entries(params || {}).filter(([, v]) => v !== '' && v !== undefined && v !== null && v !== 'ALL')
          ).toString();
    return apiRequest(`/inventory${query ? `?${query}` : ''}`);
  },
  createInventoryAsset: (payload) =>
    apiRequest('/inventory', { method: 'POST', body: payload }),
  updateInventoryAsset: (id, payload) =>
    apiRequest(`/inventory/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload }),
  deleteInventoryAsset: (id) =>
    apiRequest(`/inventory/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  allocateInventoryAsset: (id, payload) =>
    apiRequest(`/inventory/${encodeURIComponent(id)}/allocations`, { method: 'POST', body: payload }),
  returnInventoryAllocation: (id, logId) =>
    apiRequest(`/inventory/${encodeURIComponent(id)}/allocations/${encodeURIComponent(logId)}/return`, {
      method: 'PATCH',
    }),
  addAssetMaintenance: (id, payload) =>
    apiRequest(`/inventory/${encodeURIComponent(id)}/maintenance`, { method: 'POST', body: payload }),
  updateAssetMaintenance: (id, logId, payload) =>
    apiRequest(`/inventory/${encodeURIComponent(id)}/maintenance/${encodeURIComponent(logId)}`, {
      method: 'PATCH',
      body: payload,
    }),
  getInventoryReports: () => apiRequest('/inventory/reports'),

  // Tasks & Responsibilities
  getTasks: (params = {}) => {
    const query =
      typeof params === 'string'
        ? params.replace(/^[?&]/, '')
        : new URLSearchParams(
            Object.entries(params || {}).filter(([, v]) => v !== '' && v !== undefined && v !== null && v !== 'ALL')
          ).toString();
    return apiRequest(`/tasks${query ? `?${query}` : ''}`);
  },
  createTask: (payload) => apiRequest('/tasks', { method: 'POST', body: payload }),
  assignTaskResponsibility: (id, payload) =>
    apiRequest(`/tasks/${encodeURIComponent(id)}/assign`, { method: 'PATCH', body: payload }),
  updateTaskProgress: (id, payload) =>
    apiRequest(`/tasks/${encodeURIComponent(id)}/progress`, { method: 'PATCH', body: payload }),
  getTaskPolicy: () => apiRequest('/tasks/policy'),
  updateTaskPolicy: (payload) =>
    apiRequest('/tasks/policy', { method: 'PUT', body: payload }),

  // Notices & Circulars
  getNotices: (params = {}) => {
    const query =
      typeof params === 'string'
        ? params.replace(/^[?&]/, '')
        : new URLSearchParams(
            Object.entries(params || {}).filter(([, v]) => v !== '' && v !== undefined && v !== null && v !== 'ALL')
          ).toString();
    return apiRequest(`/notices${query ? `?${query}` : ''}`);
  },
  createNotice: (payload) => apiRequest('/notices', { method: 'POST', body: payload }),
  updateNotice: (id, payload) =>
    apiRequest(`/notices/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload }),
  publishNoticeNow: (id) =>
    apiRequest(`/notices/${encodeURIComponent(id)}/publish`, { method: 'POST' }),
  markNoticeRead: (id) =>
    apiRequest(`/notices/${encodeURIComponent(id)}/read`, { method: 'POST' }),
  deleteNotice: (id) =>
    apiRequest(`/notices/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // Student Portal
  getStudentPortalDashboard: () => apiRequest('/student-portal/dashboard'),
  getStudentProfile: () => apiRequest('/student-portal/profile'),
  getStudentClasses: () => apiRequest('/student-portal/classes'),
  getStudentAttendance: () => apiRequest('/student-portal/attendance'),
  getStudentDailyAttendance: () => apiRequest('/attendance/student/me/daily'),
  getStudentPortalFees: () => apiRequest('/student-portal/fees'),
  getStudentCertificates: () => apiRequest('/student-portal/certificates'),
  getStudentFees: (studentId) => apiRequest(`/fees/student/${encodeURIComponent(studentId)}`),
  getStudentTimetable: () => apiRequest('/student-portal/timetable'),
  getStudentAssignments: () => apiRequest('/student-portal/assignments'),
  submitStudentAssignment: (id, payload) =>
    apiRequest(`/student-portal/assignments/${id}/submit`, { method: 'POST', body: payload }),
  getStudentMaterials: () => apiRequest('/student-portal/study-materials'),
  getStudentExamSchedule: () => apiRequest('/student-portal/exam-schedule'),
  getStudentResults: () => apiRequest('/student-portal/results'),
  getStudentNotices: () => apiRequest('/student-portal/notices'),
  getStudentEvents: () => apiRequest('/student-portal/events'),
  getStudentLibrary: () => apiRequest('/student-portal/library'),
  getStudentTransport: () => apiRequest('/student-portal/transport'),
  getStudentSupport: () => apiRequest('/student-portal/help-support'),
  postStudentSupport: (payload) =>
    apiRequest('/student-portal/help-support', { method: 'POST', body: payload }),

  // Parent Portal
  getParentProfile: () => apiRequest('/parent/profile'),
  updateParentProfile: (payload) =>
    apiRequest('/parent/profile', { method: 'PATCH', body: payload }),
  getParentChildren: () => apiRequest('/parent/children'),
  getParentChildProfile: (id) => apiRequest(`/parent/children/${id}/profile`),
  getParentChildOverview: (id) => apiRequest(`/parent/children/${id}/overview`),
  getParentChildAttendance: (id) => apiRequest(`/parent/children/${id}/attendance`),
  getParentChildProgress: (id) => apiRequest(`/parent/children/${id}/academic-progress`),
  getParentChildAssignments: (id) => apiRequest(`/parent/children/${id}/assignments`),
  getParentChildResults: (id) => apiRequest(`/parent/children/${id}/results`),
  getParentChildFees: (id) => apiRequest(`/parent/children/${id}/fees`),
  getParentChildReceipts: (id) => apiRequest(`/parent/children/${id}/receipts`),
  getParentChildNotices: (id) => apiRequest(`/parent/children/${id}/notices`),
  getParentChildDocuments: (id) => apiRequest(`/parent/children/${id}/documents`),
  requestParentChildCertificate: (id, payload) =>
    apiRequest(`/parent/children/${id}/documents/requests`, { method: 'POST', body: payload }),
  getParentChildTimetable: (id) => apiRequest(`/parent/children/${id}/timetable`),
  getParentChildStudyMaterials: (id) => apiRequest(`/parent/children/${id}/study-materials`),
  getParentChildTransport: (id) => apiRequest(`/parent/children/${id}/transport`),
  getParentChildLeaves: (id) => apiRequest(`/parent/children/${id}/leaves`),
  applyParentChildLeave: (id, payload) =>
    apiRequest(`/parent/children/${id}/leaves`, { method: 'POST', body: payload }),
  getParentChildCorrectionRequests: (id) =>
    apiRequest(`/parent/children/${id}/correction-requests`),
  submitParentCorrectionRequest: (id, payload) =>
    apiRequest(`/parent/children/${id}/correction-requests`, { method: 'POST', body: payload }),
  getParentAppointments: () => apiRequest('/parent/appointments'),
  bookParentAppointment: (payload) =>
    apiRequest('/parent/appointments', { method: 'POST', body: payload }),
  getParentEvents: () => apiRequest('/parent/events'),
  getParentMessages: () => apiRequest('/parent/messages'),
  sendParentMessage: (payload) =>
    apiRequest('/parent/messages', { method: 'POST', body: payload }),
  markParentMessageRead: (id, isRead = true) =>
    apiRequest(`/parent/messages/${id}/read`, { method: 'PATCH', body: { isRead } }),
  markAllParentMessagesRead: () =>
    apiRequest('/parent/messages/read-all', { method: 'PATCH' }),
  getParentNotifications: () => apiRequest('/parent/notifications'),
  getParentHelpSupport: () => apiRequest('/parent/help-support'),
  postParentHelpSupport: (payload) =>
    apiRequest('/parent/help-support', { method: 'POST', body: payload }),
  getParentSettings: () => apiRequest('/parent/settings'),
  updateParentSettings: (payload) =>
    apiRequest('/parent/settings', { method: 'PATCH', body: payload }),
  createFeePaymentOrder: (payload) =>
    apiRequest('/payments/create', { method: 'POST', body: payload }),
  verifyFeePaymentOrder: (payload) =>
    apiRequest('/payments/verify', { method: 'POST', body: payload }),

  // Platform Admin
  getInstitutions: () => apiRequest('/platform/institutions'),
  createInstitution: (payload) =>
    apiRequest('/platform/institutions', { method: 'POST', body: payload }),
  getPlatformUsers: () => apiRequest('/platform/users'),
  createPlatformUser: (payload) =>
    apiRequest('/platform/users', { method: 'POST', body: payload }),
  getPlatformRoles: () => apiRequest('/platform/roles'),
  getPlatformAudit: () => apiRequest('/platform/audit'),
  getPlatformSecurity: () => apiRequest('/platform/security'),
  getPlatformHealth: () => apiRequest('/platform/health'),
  getPlatformBackups: () => apiRequest('/platform/backups'),
  startPlatformBackup: () => apiRequest('/platform/backups', { method: 'POST' }),
  getPlatformGateways: () => apiRequest('/platform/gateways/status'),
  getPlatformSettings: () => apiRequest('/platform/settings'),

  // Super Admin / Principal Governance & System APIs
  getSuperAdminExecutiveDashboard: () =>
    apiRequest('/management/super-admin/executive-dashboard'),
  promoteStudents: (payload) =>
    apiRequest('/management/students/promote', { method: 'POST', body: payload }),
  archiveStudentRecord: (id, payload = {}) =>
    apiRequest(`/management/students/${encodeURIComponent(id)}/archive`, {
      method: 'POST',
      body: payload,
    }),
  getStudentArchivals: (params = '') =>
    apiRequest(`/student-archivals${params ? `?${params.replace(/^[?&]/, '')}` : ''}`),
  createStudentArchival: (payload) =>
    apiRequest('/student-archivals', { method: 'POST', body: payload }),
  completeStudentArchival: (id) =>
    apiRequest(`/student-archivals/${encodeURIComponent(id)}/complete`, { method: 'POST' }),
  getExamCorrectionRequests: () => apiRequest('/management/exams/correction-requests'),
  createExamCorrectionRequest: (payload) =>
    apiRequest('/management/exams/correction-requests', { method: 'POST', body: payload }),
  decideExamCorrectionRequest: (id, payload) =>
    apiRequest(`/management/exams/correction-requests/${encodeURIComponent(id)}/decision`, {
      method: 'PATCH',
      body: payload,
    }),
  getSuperAdminUsers: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, v);
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest(`/management/super-admin/users${suffix}`);
  },
  createSuperAdminUser: (payload) =>
    apiRequest('/management/super-admin/users', { method: 'POST', body: payload }),
  updateSuperAdminUserStatus: (userId, accountStatus) =>
    apiRequest(`/management/super-admin/users/${encodeURIComponent(userId)}/status`, {
      method: 'PATCH',
      body: { accountStatus },
    }),
  updateSuperAdminUserRole: (userId, role) =>
    apiRequest(`/management/super-admin/users/${encodeURIComponent(userId)}/role`, {
      method: 'PATCH',
      body: { role },
    }),
  resetRecoverSuperAdminUser: (userId, payload = {}) =>
    apiRequest(`/management/super-admin/users/${encodeURIComponent(userId)}/reset-recovery`, {
      method: 'POST',
      body: payload,
    }),
  getSuperAdminUserActivity: (userId) =>
    apiRequest(`/management/super-admin/users/${encodeURIComponent(userId)}/activity`),
  provisionStudentParentAccounts: (payload) =>
    apiRequest('/management/super-admin/users/provision-student-parent', {
      method: 'POST',
      body: payload,
    }),
  bulkProvisionSuperAdminUsers: (payload) =>
    apiRequest('/management/super-admin/users/bulk-provision', {
      method: 'POST',
      body: payload,
    }),
  getSuperAdminPlatformOverview: () => apiRequest('/management/super-admin/platform-overview'),
  getSchoolBackupsOverview: () => apiRequest('/backups/overview'),
  listSchoolBackups: () => apiRequest('/backups'),
  startSchoolBackup: (payload = {}) =>
    apiRequest('/backups', { method: 'POST', body: payload }),
  verifySchoolBackup: (backupId) =>
    apiRequest(`/backups/${encodeURIComponent(backupId)}/verify`, { method: 'POST' }),
  downloadSchoolBackup: (backupId) =>
    apiRequest(`/backups/${encodeURIComponent(backupId)}/download`),
  listBackupRecoveryRequests: () => apiRequest('/backups/recovery-requests'),
  createBackupRecoveryRequest: (payload) =>
    apiRequest('/backups/recovery-requests', { method: 'POST', body: payload }),
  approveBackupRecoveryRequest: (recoveryId, payload = {}) =>
    apiRequest(`/backups/recovery-requests/${encodeURIComponent(recoveryId)}/approve`, {
      method: 'POST',
      body: payload,
    }),
  getSchoolConfiguration: (institutionId = 'INST-001') =>
    apiRequest(`/schools/config/${encodeURIComponent(institutionId)}`),
  updateSchoolConfigProfile: (profile, action = 'publish', institutionId = 'INST-001') =>
    apiRequest('/schools/config/profile', {
      method: 'POST',
      body: { institutionId, action, profile },
    }),
  updateSchoolConfigAcademic: (academic, action = 'publish', institutionId = 'INST-001') =>
    apiRequest('/schools/config/academic', {
      method: 'POST',
      body: { institutionId, action, academic },
    }),
  updateSchoolConfigOperational: (operational, institutionId = 'INST-001') =>
    apiRequest('/schools/config/operational', {
      method: 'POST',
      body: { institutionId, operational },
    }),
};
