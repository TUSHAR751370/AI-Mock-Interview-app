const PERMISSIONS = {
  // Student / Core Candidate Permissions
  INTERVIEWS_TAKE: "interviews:take",
  INTERVIEWS_VIEW_OWN: "interviews:view_own",
  RESUME_ANALYZE: "resume:analyze",
  READINESS_VIEW_OWN: "readiness:view_own",
  ARENA_COMPETE: "arena:compete",
  SECURITY_MANAGE_OWN: "security:manage_own",

  // Mentor Permissions
  MENTOR_VIEW_STUDENTS: "mentor:view_students",
  MENTOR_GIVE_FEEDBACK: "mentor:give_feedback",

  // Administrator Permissions
  ADMIN_MANAGE_USERS: "admin:manage_users",
  ADMIN_VIEW_ANALYTICS: "admin:view_analytics",
  ADMIN_MANAGE_SETTINGS: "admin:manage_settings",
  ADMIN_MANAGE_ROLES: "admin:manage_roles",
};

const ALL_PERMISSIONS = Object.values(PERMISSIONS);

const STUDENT_PERMISSIONS = [
  PERMISSIONS.INTERVIEWS_TAKE,
  PERMISSIONS.INTERVIEWS_VIEW_OWN,
  PERMISSIONS.RESUME_ANALYZE,
  PERMISSIONS.READINESS_VIEW_OWN,
  PERMISSIONS.ARENA_COMPETE,
  PERMISSIONS.SECURITY_MANAGE_OWN,
];

const BUILT_IN_ROLES = {
  student: {
    name: "student",
    label: "Student",
    description:
      "Can take adaptive interviews, analyze resumes, view readiness reports, and compete in the Peer Arena.",
    permissions: STUDENT_PERMISSIONS,
    isSystem: true,
  },
  mentor: {
    name: "mentor",
    label: "Mentor",
    description:
      "Includes student access plus the ability to review student performance and provide structured feedback.",
    permissions: [
      ...STUDENT_PERMISSIONS,
      PERMISSIONS.MENTOR_VIEW_STUDENTS,
      PERMISSIONS.MENTOR_GIVE_FEEDBACK,
    ],
    isSystem: true,
  },
  admin: {
    name: "admin",
    label: "Administrator",
    description:
      "Full platform access including user management, role creation, analytics, audit logs, and system settings.",
    permissions: ALL_PERMISSIONS,
    isSystem: true,
  },
};

const PERMISSION_LABELS = [
  { key: PERMISSIONS.INTERVIEWS_TAKE, label: "Take Interviews", group: "Candidate" },
  { key: PERMISSIONS.INTERVIEWS_VIEW_OWN, label: "View Own Reports", group: "Candidate" },
  { key: PERMISSIONS.RESUME_ANALYZE, label: "Analyze Resume", group: "Candidate" },
  { key: PERMISSIONS.READINESS_VIEW_OWN, label: "Placement Readiness", group: "Candidate" },
  { key: PERMISSIONS.ARENA_COMPETE, label: "Peer Challenge Arena", group: "Candidate" },
  { key: PERMISSIONS.SECURITY_MANAGE_OWN, label: "Manage Own Security", group: "Candidate" },
  { key: PERMISSIONS.MENTOR_VIEW_STUDENTS, label: "View Student Performance", group: "Mentor" },
  { key: PERMISSIONS.MENTOR_GIVE_FEEDBACK, label: "Provide Mentor Feedback", group: "Mentor" },
  { key: PERMISSIONS.ADMIN_MANAGE_USERS, label: "Manage Users", group: "Admin" },
  { key: PERMISSIONS.ADMIN_VIEW_ANALYTICS, label: "View Analytics & Audits", group: "Admin" },
  { key: PERMISSIONS.ADMIN_MANAGE_SETTINGS, label: "Control System Settings", group: "Admin" },
  { key: PERMISSIONS.ADMIN_MANAGE_ROLES, label: "Manage Custom Roles", group: "Admin" },
];

function getRoleBasePermissions(roleName = "student", customRoleDoc = null) {
  const key = String(roleName || "student").toLowerCase().trim();
  if (BUILT_IN_ROLES[key]) {
    return BUILT_IN_ROLES[key].permissions;
  }
  if (customRoleDoc && Array.isArray(customRoleDoc.permissions)) {
    return customRoleDoc.permissions;
  }
  return STUDENT_PERMISSIONS;
}

function resolveEffectivePermissions(user = {}, customRoleDoc = null) {
  const base = getRoleBasePermissions(user.role, customRoleDoc);
  const granted = Array.isArray(user.customPermissions)
    ? user.customPermissions
    : [];
  const revoked = new Set(
    Array.isArray(user.revokedPermissions) ? user.revokedPermissions : []
  );

  const merged = new Set([...base, ...granted]);
  for (const r of revoked) {
    merged.delete(r);
  }
  // Ensure only known permissions are returned
  return Array.from(merged).filter((p) => ALL_PERMISSIONS.includes(p));
}

function hasPermission(permissions = [], required) {
  if (!required) return true;
  if (Array.isArray(required)) {
    return required.every((p) => permissions.includes(p));
  }
  return permissions.includes(required);
}

module.exports = {
  PERMISSIONS,
  ALL_PERMISSIONS,
  BUILT_IN_ROLES,
  PERMISSION_LABELS,
  getRoleBasePermissions,
  resolveEffectivePermissions,
  hasPermission,
};
