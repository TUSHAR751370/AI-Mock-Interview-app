const express = require("express");
const { protect } = require("../middleware/auth.js");
const { requirePermission } = require("../middleware/rbac.js");
const { PERMISSIONS } = require("../config/rbac.js");
const {
  getAdminOverview,
  listUsers,
  updateUserAccess,
  listRoles,
  createCustomRole,
  getSettings,
  updateSettings,
  getAuditLogs,
} = require("../controllers/admincontroller.js");

const router = express.Router();

router.use(protect);

router.get(
  "/overview",
  requirePermission(PERMISSIONS.ADMIN_VIEW_ANALYTICS),
  getAdminOverview
);
router.get(
  "/audit-logs",
  requirePermission(PERMISSIONS.ADMIN_VIEW_ANALYTICS),
  getAuditLogs
);
router.get(
  "/users",
  requirePermission(PERMISSIONS.ADMIN_MANAGE_USERS),
  listUsers
);
router.patch(
  "/users/:id",
  requirePermission(PERMISSIONS.ADMIN_MANAGE_USERS),
  updateUserAccess
);
router.get(
  "/roles",
  requirePermission(PERMISSIONS.ADMIN_MANAGE_ROLES),
  listRoles
);
router.post(
  "/roles",
  requirePermission(PERMISSIONS.ADMIN_MANAGE_ROLES),
  createCustomRole
);
router.get(
  "/settings",
  requirePermission(PERMISSIONS.ADMIN_MANAGE_SETTINGS),
  getSettings
);
router.patch(
  "/settings",
  requirePermission(PERMISSIONS.ADMIN_MANAGE_SETTINGS),
  updateSettings
);

module.exports = router;
