const PERMISSION_ACTIONS = [
  { key: 'view', label: 'View', example: 'View student records' },
  { key: 'create', label: 'Create', example: 'Add a new student' },
  { key: 'edit', label: 'Edit', example: 'Update permitted student details' },
  { key: 'delete', label: 'Delete', example: 'Delete or deactivate records where authorised' },
  { key: 'approve', label: 'Approve', example: 'Approve permitted requests' },
  { key: 'publish', label: 'Publish', example: 'Publish notices or examination results' },
  { key: 'export', label: 'Export', example: 'Download authorised reports' },
  { key: 'manage', label: 'Manage', example: 'Manage assigned operational modules' },
];

const MODULES_CATALOG = [
  { key: 'dashboard', label: 'Dashboard', group: 'OVERVIEW' },
  { key: 'students', label: 'Student Management', group: 'SCHOOL MANAGEMENT' },
  { key: 'teachers', label: 'Faculty & Staff', group: 'SCHOOL MANAGEMENT' },
  { key: 'academics', label: 'Classes & Sections', group: 'SCHOOL MANAGEMENT' },
  { key: 'subjects', label: 'Subjects & Syllabus', group: 'SCHOOL MANAGEMENT' },
  { key: 'attendance', label: 'Attendance Management', group: 'ACADEMIC OPERATIONS' },
  { key: 'timetable', label: 'Timetable Management', group: 'ACADEMIC OPERATIONS' },
  { key: 'examinations', label: 'Examinations & Marks', group: 'ACADEMIC OPERATIONS' },
  { key: 'academic-reports', label: 'Academic Reports', group: 'ACADEMIC OPERATIONS' },
  { key: 'fees', label: 'Fees & Receipts', group: 'STUDENT SERVICES' },
  { key: 'certificates', label: 'Certificates & Documents', group: 'STUDENT SERVICES' },
  { key: 'discipline', label: 'Discipline & Merits', group: 'STUDENT SERVICES' },
  { key: 'transport', label: 'Transport Management', group: 'STUDENT SERVICES' },
  { key: 'leaves', label: 'Leave Management', group: 'ADMINISTRATIVE OPERATIONS' },
  { key: 'appointments', label: 'Appointments & Enquiries', group: 'ADMINISTRATIVE OPERATIONS' },
  { key: 'inventory', label: 'Inventory & Assets', group: 'ADMINISTRATIVE OPERATIONS' },
  { key: 'tasks', label: 'Tasks & Responsibilities', group: 'ADMINISTRATIVE OPERATIONS' },
  { key: 'notices', label: 'Notices & Circulars', group: 'COMMUNICATION' },
  { key: 'events', label: 'Events Management', group: 'COMMUNICATION' },
  { key: 'communication', label: 'Messages & Communication', group: 'COMMUNICATION' },
  { key: 'analytics', label: 'Reports & Analytics', group: 'REPORTS' },
  { key: 'reports', label: 'Reports & Exports', group: 'REPORTS' },
  { key: 'profile', label: 'My Profile', group: 'ACCOUNT' },
  { key: 'settings', label: 'Settings & Security', group: 'ACCOUNT' },
];

const AUTHORITY_COMPARISON_MATRIX = [
  { responsibility: 'Overall school administration', superAdmin: 'Full', subSuperAdmin: 'Senior oversight', subAdmin: 'Assigned operations' },
  { responsibility: 'Student management', superAdmin: 'Full', subSuperAdmin: 'Oversight and delegated access', subAdmin: 'Assigned access' },
  { responsibility: 'Faculty management', superAdmin: 'Full', subSuperAdmin: 'Supervision', subAdmin: 'Assigned access' },
  { responsibility: 'Academic management', superAdmin: 'Full', subSuperAdmin: 'Senior academic supervision', subAdmin: 'Assigned tasks' },
  { responsibility: 'Examination publication', superAdmin: 'Full authority', subSuperAdmin: 'If explicitly delegated', subAdmin: 'Normally no' },
  { responsibility: 'Fee refunds and adjustments', superAdmin: 'Highest approval', subSuperAdmin: 'Delegated approval only', subAdmin: 'No blanket authority' },
  { responsibility: 'Staff leave approvals', superAdmin: 'Full authority', subSuperAdmin: 'Policy-based approval', subAdmin: 'Assigned review only' },
  { responsibility: 'Certificate issuance', superAdmin: 'Full authority', subSuperAdmin: 'If delegated', subAdmin: 'Draft/review as authorised' },
  { responsibility: 'Sub Admin permissions', superAdmin: 'Full', subSuperAdmin: 'Configure delegated permissions', subAdmin: 'No' },
  { responsibility: 'Platform Administration', superAdmin: 'Full, where authorised', subSuperAdmin: 'No access', subAdmin: 'No access' },
  { responsibility: 'Audit oversight', superAdmin: 'Full', subSuperAdmin: 'Operational oversight', subAdmin: 'Own/assigned activity' },
];

const HIERARCHY_TIERS = [
  {
    tier: 'SUPER_ADMIN',
    level: 1,
    title: 'SUPER ADMIN',
    subtitle: 'Principal',
    description: 'Highest school administration with unrestricted authority across all modules, financial approvals, result publication, user provisioning, and hierarchy governance.',
    roles: ['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL'],
  },
  {
    tier: 'SUB_SUPER_ADMIN',
    level: 2,
    title: 'SUB SUPER ADMIN',
    subtitle: 'Vice Principal',
    description: 'Senior executive leadership overseeing academics, staff approvals, higher-level workflows, and configurable Sub Admin permission allocation.',
    roles: ['SUB_SUPER_ADMIN', 'VICE_PRINCIPAL'],
  },
  {
    tier: 'SUB_ADMIN',
    level: 3,
    title: 'SUB ADMIN',
    subtitle: 'Management · Faculty · Staff · Authorised Personnel',
    description: 'Permission-scoped operational roles. Access is granted strictly per module and action (View, Create, Edit, Delete, Approve, Publish, Export, Manage) with zero Platform Administration access.',
    roles: ['SUB_ADMIN', 'OFFICE', 'ADMIN'],
  },
];

function emptyActionSet(overrides = {}) {
  return {
    view: false,
    create: false,
    edit: false,
    delete: false,
    approve: false,
    publish: false,
    export: false,
    manage: false,
    ...overrides,
  };
}

function fullActionSet(overrides = {}) {
  return {
    view: true,
    create: true,
    edit: true,
    delete: true,
    approve: true,
    publish: true,
    export: true,
    manage: true,
    ...overrides,
  };
}

function buildPresetModules(category) {
  const mods = {};
  MODULES_CATALOG.forEach((m) => {
    mods[m.key] = emptyActionSet();
  });

  // Account & Dashboard baseline for all active Sub Admin staff
  mods.dashboard = emptyActionSet({ view: true });
  mods.profile = emptyActionSet({ view: true, edit: true });
  mods.settings = emptyActionSet({ view: true, edit: true });
  mods.platform_admin = emptyActionSet(); // Explicitly locked false for all Sub Admin presets

  if (category === 'MANAGEMENT_STAFF') {
    [
      'students',
      'teachers',
      'academics',
      'subjects',
      'attendance',
      'timetable',
      'examinations',
      'academic-reports',
      'certificates',
      'discipline',
      'transport',
      'leaves',
      'appointments',
      'inventory',
      'tasks',
      'notices',
      'events',
      'communication',
      'analytics',
      'reports',
    ].forEach((k) => {
      mods[k] = emptyActionSet({
        view: true,
        create: true,
        edit: true,
        export: true,
        manage: true,
      });
    });
    mods.fees = emptyActionSet({ view: true, create: true, edit: true });
    mods.notices = emptyActionSet({ view: true, create: true, edit: true, publish: true, manage: true });
    mods.events = emptyActionSet({ view: true, create: true, edit: true, publish: true, manage: true });
    mods.tasks = emptyActionSet({ view: true, create: true, edit: true, approve: true, manage: true });
    mods.appointments = emptyActionSet({ view: true, create: true, edit: true, approve: true, manage: true });
    return mods;
  }

  if (category === 'FACULTY_COORDINATOR') {
    mods.students = emptyActionSet({ view: true }); // View assigned students
    mods.teachers = emptyActionSet({ view: true }); // View assigned faculty
    mods.academics = emptyActionSet({ view: true });
    mods.subjects = emptyActionSet({ view: true, create: true, edit: true, manage: true });
    mods.attendance = emptyActionSet({ view: true, create: true, edit: true }); // Assigned classes
    mods.timetable = emptyActionSet({ view: true }); // View assigned timetable
    mods.examinations = emptyActionSet({ view: true, create: true, edit: true }); // Assigned academic work
    mods['academic-reports'] = emptyActionSet({ view: true, export: true });
    mods.fees = emptyActionSet(); // No access by default
    mods.discipline = emptyActionSet({ view: true, create: true });
    mods.leaves = emptyActionSet({ view: true, create: true });
    mods.tasks = emptyActionSet({ view: true, edit: true });
    mods.notices = emptyActionSet({ view: true, create: true, edit: true, publish: false }); // Draft/assigned access
    mods.events = emptyActionSet({ view: true, create: true });
    mods.communication = emptyActionSet({ view: true, create: true });
    mods.analytics = emptyActionSet({ view: true });
    mods.reports = emptyActionSet({ view: true, export: true }); // Academic reports
    return mods;
  }

  // OFFICE_STAFF default preset
  mods.students = emptyActionSet({ view: true, create: true, edit: true });
  mods.teachers = emptyActionSet({ view: true });
  mods.academics = emptyActionSet({ view: true });
  mods.attendance = emptyActionSet({ view: true, create: true });
  mods.timetable = emptyActionSet({ view: true });
  mods.fees = emptyActionSet({ view: true, create: true });
  mods.certificates = emptyActionSet({ view: true, create: true, edit: true });
  mods.transport = emptyActionSet({ view: true, create: true, edit: true, manage: true });
  mods.appointments = emptyActionSet({ view: true, create: true, edit: true, manage: true });
  mods.inventory = emptyActionSet({ view: true, create: true, edit: true });
  mods.tasks = emptyActionSet({ view: true, edit: true });
  mods.notices = emptyActionSet({ view: true, create: true, edit: true });
  mods.events = emptyActionSet({ view: true, create: true, edit: true });
  mods.communication = emptyActionSet({ view: true, create: true, edit: true });
  mods.reports = emptyActionSet({ view: true, export: true }); // Assigned non-financial reports
  return mods;
}

const SUB_ADMIN_PRESETS = {
  MANAGEMENT_STAFF: {
    key: 'MANAGEMENT_STAFF',
    label: 'Management Staff',
    description: 'Configurable administrative operations across assigned school modules with no Platform Administration access.',
    defaultScope: 'ALL_RECORDS',
    modules: buildPresetModules('MANAGEMENT_STAFF'),
  },
  FACULTY_COORDINATOR: {
    key: 'FACULTY_COORDINATOR',
    label: 'Faculty Coordinator',
    description: 'Scoped to assigned students, faculty, attendance, timetable, exams, draft notices, and academic reports. No Fees access by default.',
    defaultScope: 'ASSIGNED_CLASSES',
    modules: buildPresetModules('FACULTY_COORDINATOR'),
  },
  OFFICE_STAFF: {
    key: 'OFFICE_STAFF',
    label: 'Office Staff',
    description: 'Front-office admissions, counter receipts, certificate drafts, transport/inventory support, and assigned reports.',
    defaultScope: 'ALL_RECORDS',
    modules: buildPresetModules('OFFICE_STAFF'),
  },
};

function getHierarchyTierForRole(role) {
  const upper = String(role || '').toUpperCase();
  if (['SUPER_ADMIN', 'PLATFORM_ADMIN', 'PRINCIPAL'].includes(upper)) return 'SUPER_ADMIN';
  if (['SUB_SUPER_ADMIN', 'VICE_PRINCIPAL'].includes(upper)) return 'SUB_SUPER_ADMIN';
  return 'SUB_ADMIN';
}

function resolveEffectivePermissions(userDoc, permDoc = null) {
  const role = String(userDoc?.role || 'OFFICE').toUpperCase();
  const tier = getHierarchyTierForRole(role);

  if (tier === 'SUPER_ADMIN') {
    const modules = {};
    MODULES_CATALOG.forEach((m) => {
      modules[m.key] = fullActionSet();
    });
    modules.platform_admin = fullActionSet();
    return {
      hierarchyTier: 'SUPER_ADMIN',
      hierarchyTitle: 'SUPER ADMIN (Principal)',
      subAdminCategory: 'EXECUTIVE_PRINCIPAL',
      recordScope: 'ALL_RECORDS',
      assignedClasses: [],
      assignedDepartments: [],
      canManageHierarchy: true,
      canManageExecutiveRoles: true,
      platformAdminAccess: true,
      hasCustomConfig: false,
      modules,
    };
  }

  if (tier === 'SUB_SUPER_ADMIN') {
    const rawStored =
      permDoc?.modulePermissions instanceof Map
        ? Object.fromEntries(permDoc.modulePermissions.entries())
        : permDoc?.modulePermissions || {};
    const delegationStatus = permDoc?.delegationStatus || 'ACTIVE';
    const isRestricted = delegationStatus === 'SUSPENDED' || delegationStatus === 'REVOKED';

    const PRINCIPAL_DELEGATED_ACTIONS = {
      examinations: new Set(['publish']),
      fees: new Set(['approve', 'delete', 'manage']),
      students: new Set(['delete']),
      teachers: new Set(['delete']),
      academics: new Set(['delete']),
    };

    const modules = {};
    MODULES_CATALOG.forEach((m) => {
      if (isRestricted) {
        modules[m.key] = m.key === 'profile' ? emptyActionSet({ view: true }) : emptyActionSet();
      } else {
        const base = fullActionSet();
        const delegatedOnly = PRINCIPAL_DELEGATED_ACTIONS[m.key];
        if (delegatedOnly) {
          delegatedOnly.forEach((act) => {
            base[act] = false;
          });
        }
        if (m.key === 'examinations' && userDoc?.permissions?.canPublishResults) {
          base.publish = true;
        }
        const override = rawStored[m.key];
        if (override && typeof override === 'object') {
          Object.keys(base).forEach((act) => {
            if (delegatedOnly && delegatedOnly.has(act)) {
              if (override[act] === true) base[act] = true;
            } else if (override[act] === false) {
              base[act] = false;
            }
          });
        }
        modules[m.key] = base;
      }
    });
    modules.platform_admin = emptyActionSet(); // Platform Admin reserved strictly for Super Admin
    return {
      hierarchyTier: 'SUB_SUPER_ADMIN',
      hierarchyTitle: 'SUB SUPER ADMIN (Vice Principal)',
      subAdminCategory: 'EXECUTIVE_VICE_PRINCIPAL',
      recordScope: permDoc?.recordScope || 'ALL_RECORDS',
      assignedClasses: permDoc?.assignedClasses || [],
      assignedDepartments: permDoc?.assignedDepartments || [],
      delegationStatus,
      canManageHierarchy: !isRestricted,
      canManageExecutiveRoles: false,
      platformAdminAccess: false,
      hasCustomConfig: Boolean(permDoc),
      modules,
    };
  }

  // Tier 3: SUB_ADMIN / OFFICE / ADMIN / FACULTY_COORDINATOR
  const category = permDoc?.subAdminCategory || 'OFFICE_STAFF';
  const presetMods = buildPresetModules(
    SUB_ADMIN_PRESETS[category] ? category : 'OFFICE_STAFF'
  );
  const rawStored =
    permDoc?.modulePermissions instanceof Map
      ? Object.fromEntries(permDoc.modulePermissions.entries())
      : permDoc?.modulePermissions || {};
  const delegationStatus = permDoc?.delegationStatus || 'ACTIVE';
  const isSuspendedOrRevoked = delegationStatus === 'SUSPENDED' || delegationStatus === 'REVOKED';

  const modules = {};
  MODULES_CATALOG.forEach((m) => {
    if (isSuspendedOrRevoked) {
      modules[m.key] = m.key === 'profile' ? emptyActionSet({ view: true }) : emptyActionSet();
    } else {
      const base = presetMods[m.key] || emptyActionSet();
      const override = rawStored[m.key];
      if (override) {
        modules[m.key] = {
          view: Boolean(override.view),
          create: Boolean(override.create),
          edit: Boolean(override.edit),
          delete: Boolean(override.delete),
          approve: Boolean(override.approve),
          publish: Boolean(override.publish),
          export: Boolean(override.export),
          manage: Boolean(override.manage),
        };
      } else {
        modules[m.key] = { ...base };
      }
    }
  });
  modules.platform_admin = emptyActionSet(); // Strictly no access across all Sub Admin personas

  return {
    hierarchyTier: 'SUB_ADMIN',
    hierarchyTitle: 'SUB ADMIN (Management · Faculty · Staff · Authorised Personnel)',
    subAdminCategory: category,
    recordScope: permDoc?.recordScope || SUB_ADMIN_PRESETS[category]?.defaultScope || 'ALL_RECORDS',
    assignedClasses: permDoc?.assignedClasses || [],
    assignedDepartments: permDoc?.assignedDepartments || [],
    delegationStatus,
    canManageHierarchy: false,
    canManageExecutiveRoles: false,
    platformAdminAccess: false,
    hasCustomConfig: Boolean(permDoc),
    modules,
  };
}

module.exports = {
  PERMISSION_ACTIONS,
  MODULES_CATALOG,
  AUTHORITY_COMPARISON_MATRIX,
  HIERARCHY_TIERS,
  SUB_ADMIN_PRESETS,
  emptyActionSet,
  fullActionSet,
  buildPresetModules,
  getHierarchyTierForRole,
  resolveEffectivePermissions,
};
