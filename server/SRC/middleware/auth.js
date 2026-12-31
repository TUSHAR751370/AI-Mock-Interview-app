const jwt = require("jsonwebtoken");
const User = require("../models/user.js");
const { RoleDefinition } = require("../models/rbac.js");
const { BUILT_IN_ROLES, resolveEffectivePermissions } = require("../config/rbac.js");
const { hashToken } = require("../services/authSecurity.js");

const protect = async (req, res, next) => {
  const header = req.headers.authorization;

  if (!header || !header.startsWith("Bearer ")) {
    return res.status(401).json({ message: "No token provided" });
  }

  try {
    const token = header.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await User.findById(decoded.userId).select(
      "_id name email role customPermissions revokedPermissions isActive isEmailVerified activeSessions allowMultipleSessions"
    );
    if (!user) {
      return res.status(401).json({ message: "Account no longer exists" });
    }

    if (user.isActive === false) {
      return res.status(403).json({
        message: "Your account has been suspended by an administrator.",
        code: "ACCOUNT_SUSPENDED",
      });
    }

    // Validate active session against DB (enforces single-device policy & manual revocation)
    if (decoded.sessionId) {
      const tokenHash = hashToken(token);
      const session = (user.activeSessions || []).find(
        (s) => s.sessionId === decoded.sessionId && s.tokenHash === tokenHash
      );

      if (!session) {
        return res.status(401).json({
          message:
            "Your session has expired or was signed out from another device.",
          code: "SESSION_REVOKED",
        });
      }

      const msSinceActive =
        Date.now() - new Date(session.lastActiveAt || 0).getTime();
      if (msSinceActive > 60000) {
        User.updateOne(
          { _id: user._id, "activeSessions.sessionId": decoded.sessionId },
          { $set: { "activeSessions.$.lastActiveAt": new Date() } }
        ).catch(() => {});
      }

      req.sessionId = decoded.sessionId;
    }

    const roleName = String(user.role || "student").toLowerCase();
    let customRoleDoc = null;
    if (!BUILT_IN_ROLES[roleName]) {
      customRoleDoc = await RoleDefinition.findOne({ name: roleName }).lean();
    }

    req.userId = user._id.toString();
    req.userEmail = user.email;
    req.userName = user.name;
    req.userRole = roleName;
    req.permissions = resolveEffectivePermissions(
      {
        role: roleName,
        customPermissions: user.customPermissions,
        revokedPermissions: user.revokedPermissions,
      },
      customRoleDoc
    );
    req.authToken = token;
    next();
  } catch (err) {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
};

module.exports = { protect };
