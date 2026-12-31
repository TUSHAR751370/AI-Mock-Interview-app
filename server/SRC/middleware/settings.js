const { SystemSettings } = require("../models/rbac.js");

const DEFAULT_SETTINGS = {
  maintenanceMode: false,
  allowRegistrations: true,
  arenaEnabled: true,
  defaultInterviewQuestions: 5,
  maxFailedLoginAttempts: 5,
  passwordPolicyDays: 90,
};

async function getSystemSettings() {
  try {
    const doc = await SystemSettings.findOne({ key: "default" }).lean();
    if (!doc) return { ...DEFAULT_SETTINGS };
    return {
      maintenanceMode: Boolean(doc.maintenanceMode),
      allowRegistrations: doc.allowRegistrations !== false,
      arenaEnabled: doc.arenaEnabled !== false,
      defaultInterviewQuestions: Math.max(
        3,
        Math.min(10, Number(doc.defaultInterviewQuestions) || 5)
      ),
      maxFailedLoginAttempts: Math.max(
        3,
        Math.min(10, Number(doc.maxFailedLoginAttempts) || 5)
      ),
      passwordPolicyDays: Math.max(
        30,
        Math.min(365, Number(doc.passwordPolicyDays) || 90)
      ),
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

async function checkMaintenanceMode(req, res, next) {
  // Admins bypass maintenance mode so they can manage and disable it
  if (req.userRole === "admin") return next();
  const settings = await getSystemSettings();
  if (settings.maintenanceMode) {
    return res.status(503).json({
      message:
        "The platform is currently undergoing scheduled maintenance. Please try again shortly.",
      code: "MAINTENANCE_MODE",
    });
  }
  next();
}

async function checkArenaEnabled(req, res, next) {
  if (req.userRole === "admin") return next();
  const settings = await getSystemSettings();
  if (!settings.arenaEnabled) {
    return res.status(403).json({
      message:
        "The Peer Challenge Arena is currently disabled by an administrator.",
      code: "ARENA_DISABLED",
    });
  }
  next();
}

module.exports = {
  getSystemSettings,
  checkMaintenanceMode,
  checkArenaEnabled,
};
