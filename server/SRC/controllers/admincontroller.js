const mongoose = require("mongoose");
const User = require("../models/user.js");
const Interview = require("../models/interview.js");
const { ChallengeAttempt } = require("../models/arena.js");
const { RoleDefinition, SystemSettings, AuditLog } = require("../models/rbac.js");
const {
  ALL_PERMISSIONS,
  BUILT_IN_ROLES,
  PERMISSION_LABELS,
  resolveEffectivePermissions,
} = require("../config/rbac.js");
const { logAudit } = require("../middleware/rbac.js");

async function getOrCreateSettings() {
  let settings = await SystemSettings.findOne({ key: "default" });
  if (!settings) {
    settings = await SystemSettings.create({ key: "default" });
  }
  return settings;
}

// ── GET /api/admin/overview ───────────────────────────────
const getAdminOverview = async (req, res) => {
  try {
    const [
      totalUsers,
      suspendedUsers,
      usersByRoleAgg,
      totalInterviews,
      avgScoreAgg,
      arenaAttempts,
      deniedCount,
      recentAudits,
      settings,
    ] = await Promise.all([
      User.countDocuments({}),
      User.countDocuments({ isActive: false }),
      User.aggregate([
        {
          $group: {
            _id: { $ifNull: ["$role", "student"] },
            count: { $sum: 1 },
          },
        },
      ]),
      Interview.countDocuments({ isComplete: true }),
      Interview.aggregate([
        { $match: { isComplete: true } },
        { $group: { _id: null, avg: { $avg: "$score" } } },
      ]),
      ChallengeAttempt.countDocuments({}),
      AuditLog.countDocuments({ status: "denied" }),
      AuditLog.find({}).sort({ createdAt: -1 }).limit(20).lean(),
      getOrCreateSettings(),
    ]);

    const roleCounts = {};
    for (const row of usersByRoleAgg) {
      roleCounts[row._id] = row.count;
    }

    res.json({
      metrics: {
        totalUsers,
        activeUsers: totalUsers - suspendedUsers,
        suspendedUsers,
        roleCounts,
        totalInterviews,
        averageInterviewScore: Math.round(avgScoreAgg[0]?.avg || 0),
        arenaAttempts,
        deniedAccessAttempts: deniedCount,
      },
      recentAudits,
      settings,
    });
  } catch (err) {
    console.error("getAdminOverview error:", err);
    res.status(500).json({ message: "Failed to load admin overview", error: err.message });
  }
};

// ── GET /api/admin/users ──────────────────────────────────
const listUsers = async (req, res) => {
  try {
    const [users, customRoles] = await Promise.all([
      User.find({})
        .select(
          "name email role customPermissions revokedPermissions isActive isEmailVerified failedLoginAttempts lockUntil createdAt"
        )
        .sort({ createdAt: -1 })
        .lean(),
      RoleDefinition.find({}).lean(),
    ]);

    const customRoleMap = new Map(customRoles.map((r) => [r.name, r]));

    const mapped = users.map((u) => {
      const roleName = String(u.role || "student").toLowerCase();
      return {
        id: String(u._id),
        name: u.name,
        email: u.email,
        role: roleName,
        isActive: u.isActive !== false,
        isEmailVerified: u.isEmailVerified !== false,
        isLocked: Boolean(u.lockUntil && new Date(u.lockUntil).getTime() > Date.now()),
        customPermissions: u.customPermissions || [],
        revokedPermissions: u.revokedPermissions || [],
        effectivePermissions: resolveEffectivePermissions(
          { ...u, role: roleName },
          customRoleMap.get(roleName)
        ),
        createdAt: u.createdAt,
      };
    });

    res.json({ users: mapped, permissionsCatalog: PERMISSION_LABELS });
  } catch (err) {
    console.error("listUsers error:", err);
    res.status(500).json({ message: "Failed to list users", error: err.message });
  }
};

// ── PATCH /api/admin/users/:id ────────────────────────────
const updateUserAccess = async (req, res) => {
  try {
    const { id } = req.params;
    const { role, isActive, customPermissions, revokedPermissions, unlockAccount } =
      req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid user ID" });
    }

    const user = await User.findById(id);
    if (!user) return res.status(404).json({ message: "User not found" });

    // Prevent admin from accidentally suspending/demoting themselves
    if (String(user._id) === String(req.userId)) {
      if (isActive === false) {
        return res
          .status(400)
          .json({ message: "You cannot suspend your own admin account." });
      }
      if (role && String(role).toLowerCase() !== "admin") {
        return res
          .status(400)
          .json({ message: "You cannot remove your own admin role." });
      }
    }

    const changes = [];

    if (role !== undefined) {
      const normalizedRole = String(role).toLowerCase().trim();
      const existsBuiltIn = Boolean(BUILT_IN_ROLES[normalizedRole]);
      const existsCustom = existsBuiltIn
        ? true
        : Boolean(await RoleDefinition.findOne({ name: normalizedRole }));
      if (!existsCustom) {
        return res.status(400).json({ message: `Unknown role "${normalizedRole}"` });
      }
      if (user.role !== normalizedRole) {
        changes.push(`role: ${user.role || "student"} -> ${normalizedRole}`);
        user.role = normalizedRole;
      }
    }

    if (typeof isActive === "boolean") {
      user.isActive = isActive;
      if (!isActive) {
        user.activeSessions = []; // force sign-out immediately
      }
      changes.push(`isActive: ${isActive}`);
    }

    if (Array.isArray(customPermissions)) {
      user.customPermissions = customPermissions.filter((p) =>
        ALL_PERMISSIONS.includes(p)
      );
      changes.push(`customPermissions updated (${user.customPermissions.length})`);
    }

    if (Array.isArray(revokedPermissions)) {
      user.revokedPermissions = revokedPermissions.filter((p) =>
        ALL_PERMISSIONS.includes(p)
      );
      changes.push(`revokedPermissions updated (${user.revokedPermissions.length})`);
    }

    if (unlockAccount === true) {
      user.failedLoginAttempts = 0;
      user.lockUntil = null;
      changes.push("account unlocked");
    }

    await user.save();

    await logAudit({
      req,
      action: "admin_user_updated",
      resource: `/api/admin/users/${id}`,
      status: "updated",
      details: `Updated ${user.email}: ${changes.join(", ") || "no changes"}`,
    });

    res.json({
      message: "User access updated successfully.",
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
        customPermissions: user.customPermissions,
        revokedPermissions: user.revokedPermissions,
      },
    });
  } catch (err) {
    console.error("updateUserAccess error:", err);
    res.status(500).json({ message: "Failed to update user", error: err.message });
  }
};

// ── GET /api/admin/roles ──────────────────────────────────
const listRoles = async (req, res) => {
  try {
    const customRoles = await RoleDefinition.find({}).sort({ createdAt: 1 }).lean();
    const roles = [
      ...Object.values(BUILT_IN_ROLES),
      ...customRoles.map((r) => ({
        name: r.name,
        label: r.label,
        description: r.description,
        permissions: r.permissions,
        isSystem: false,
      })),
    ];
    res.json({ roles, permissionsCatalog: PERMISSION_LABELS });
  } catch (err) {
    res.status(500).json({ message: "Failed to load roles", error: err.message });
  }
};

// ── POST /api/admin/roles ─────────────────────────────────
const createCustomRole = async (req, res) => {
  try {
    const { name, label, description = "", permissions = [] } = req.body;
    if (!name || !label) {
      return res.status(400).json({ message: "Role key and display label are required." });
    }

    const key = String(name)
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9_]/g, "_");
    if (BUILT_IN_ROLES[key]) {
      return res.status(409).json({ message: "Cannot overwrite a built-in system role." });
    }

    const validPermissions = Array.isArray(permissions)
      ? permissions.filter((p) => ALL_PERMISSIONS.includes(p))
      : [];

    const existing = await RoleDefinition.findOne({ name: key });
    if (existing) {
      return res.status(409).json({ message: `Role "${key}" already exists.` });
    }

    const role = await RoleDefinition.create({
      name: key,
      label: String(label).trim(),
      description: String(description).trim(),
      permissions: validPermissions,
      isSystem: false,
    });

    await logAudit({
      req,
      action: "admin_role_created",
      resource: "/api/admin/roles",
      status: "updated",
      details: `Created custom role "${key}" with ${validPermissions.length} permission(s).`,
    });

    res.status(201).json({ role, message: "Custom role created." });
  } catch (err) {
    res.status(500).json({ message: "Failed to create role", error: err.message });
  }
};

// ── GET /api/admin/settings ───────────────────────────────
const getSettings = async (req, res) => {
  try {
    const settings = await getOrCreateSettings();
    res.json({ settings });
  } catch (err) {
    res.status(500).json({ message: "Failed to load settings", error: err.message });
  }
};

// ── PATCH /api/admin/settings ─────────────────────────────
const updateSettings = async (req, res) => {
  try {
    const settings = await getOrCreateSettings();
    const {
      maintenanceMode,
      allowRegistrations,
      arenaEnabled,
      defaultInterviewQuestions,
      maxFailedLoginAttempts,
      passwordPolicyDays,
    } = req.body;

    if (typeof maintenanceMode === "boolean")
      settings.maintenanceMode = maintenanceMode;
    if (typeof allowRegistrations === "boolean")
      settings.allowRegistrations = allowRegistrations;
    if (typeof arenaEnabled === "boolean") settings.arenaEnabled = arenaEnabled;
    if (defaultInterviewQuestions !== undefined) {
      settings.defaultInterviewQuestions = Math.max(
        3,
        Math.min(10, Number(defaultInterviewQuestions) || 5)
      );
    }
    if (maxFailedLoginAttempts !== undefined) {
      settings.maxFailedLoginAttempts = Math.max(
        3,
        Math.min(10, Number(maxFailedLoginAttempts) || 5)
      );
    }
    if (passwordPolicyDays !== undefined) {
      settings.passwordPolicyDays = Math.max(
        30,
        Math.min(365, Number(passwordPolicyDays) || 90)
      );
    }
    settings.updatedBy = req.userId;
    settings.updatedAt = new Date();
    await settings.save();

    await logAudit({
      req,
      action: "admin_settings_updated",
      resource: "/api/admin/settings",
      status: "updated",
      details: `Updated system settings (registrations=${settings.allowRegistrations}, maintenance=${settings.maintenanceMode}, arena=${settings.arenaEnabled}).`,
    });

    res.json({ settings, message: "System settings saved." });
  } catch (err) {
    res.status(500).json({ message: "Failed to update settings", error: err.message });
  }
};

// ── GET /api/admin/audit-logs ─────────────────────────────
const getAuditLogs = async (req, res) => {
  try {
    const statusFilter = ["allowed", "denied", "updated"].includes(req.query.status)
      ? req.query.status
      : null;
    const query = statusFilter ? { status: statusFilter } : {};
    const logs = await AuditLog.find(query)
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    res.json({ logs });
  } catch (err) {
    res.status(500).json({ message: "Failed to load audit logs", error: err.message });
  }
};

module.exports = {
  getAdminOverview,
  listUsers,
  updateUserAccess,
  listRoles,
  createCustomRole,
  getSettings,
  updateSettings,
  getAuditLogs,
};
