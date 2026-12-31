const { hasPermission } = require("../config/rbac.js");
const { AuditLog } = require("../models/rbac.js");
const { extractClientIp, maskIp } = require("../services/authSecurity.js");

async function logAudit({ req, action, resource = "", status = "updated", details = "" }) {
  try {
    await AuditLog.create({
      actorId: req?.userId || null,
      actorEmail: req?.userEmail || "",
      actorRole: req?.userRole || "",
      action,
      resource: resource || req?.originalUrl || "",
      status,
      details,
      ipMasked: req ? maskIp(extractClientIp(req)) : "",
    });
  } catch (err) {
    console.warn("[AUDIT] Failed to record audit log:", err.message);
  }
}

function requireRole(...allowedRoles) {
  const normalized = allowedRoles.map((r) => String(r).toLowerCase().trim());
  return async (req, res, next) => {
    const userRole = String(req.userRole || "student").toLowerCase();
    if (!normalized.includes(userRole)) {
      await logAudit({
        req,
        action: "unauthorized_role_access",
        resource: req.originalUrl,
        status: "denied",
        details: `Role "${userRole}" attempted to access resource requiring [${normalized.join(", ")}]`,
      });
      return res.status(403).json({
        message: "Access denied. Your role does not have permission for this resource.",
        code: "FORBIDDEN_ROLE",
        requiredRoles: normalized,
        currentRole: userRole,
      });
    }
    next();
  };
}

function requirePermission(...requiredPermissions) {
  return async (req, res, next) => {
    const effective = Array.isArray(req.permissions) ? req.permissions : [];
    if (!hasPermission(effective, requiredPermissions)) {
      await logAudit({
        req,
        action: "unauthorized_permission_access",
        resource: req.originalUrl,
        status: "denied",
        details: `Role "${req.userRole}" lacks required permission(s): [${requiredPermissions.join(", ")}]`,
      });
      return res.status(403).json({
        message: "Access denied. Missing required permission.",
        code: "FORBIDDEN_PERMISSION",
        requiredPermissions,
        currentRole: req.userRole || "student",
      });
    }
    next();
  };
}

function requireAnyPermission(...permissionsList) {
  return async (req, res, next) => {
    const effective = Array.isArray(req.permissions) ? req.permissions : [];
    const ok = permissionsList.some((p) => effective.includes(p));
    if (!ok) {
      await logAudit({
        req,
        action: "unauthorized_permission_access",
        resource: req.originalUrl,
        status: "denied",
        details: `Role "${req.userRole}" lacks any of: [${permissionsList.join(", ")}]`,
      });
      return res.status(403).json({
        message: "Access denied. Missing required permission.",
        code: "FORBIDDEN_PERMISSION",
        requiredPermissions: permissionsList,
        currentRole: req.userRole || "student",
      });
    }
    next();
  };
}

module.exports = {
  logAudit,
  requireRole,
  requirePermission,
  requireAnyPermission,
};
