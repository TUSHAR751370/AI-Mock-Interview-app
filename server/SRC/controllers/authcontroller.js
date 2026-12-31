const jwt = require("jsonwebtoken");
const User = require("../models/user.js");
const {
  MAX_FAILED_ATTEMPTS,
  LOCK_DURATION_MINUTES,
  EMAIL_VERIFY_TTL_MS,
  PASSWORD_RESET_TTL_MS,
  PASSWORD_MAX_AGE_DAYS,
  generateSecureToken,
  hashToken,
  encryptSensitive,
  maskIp,
  extractClientIp,
  parseDeviceInfo,
  validatePasswordStrength,
  detectSuspiciousLogin,
  isPasswordExpired,
} = require("../services/authSecurity.js");
const { BUILT_IN_ROLES, resolveEffectivePermissions } = require("../config/rbac.js");
const { RoleDefinition, SystemSettings } = require("../models/rbac.js");
const { getSystemSettings } = require("../middleware/settings.js");
const {
  sendPasswordResetEmail,
  sendVerificationEmail,
} = require("../services/mailer.js");

const CLIENT_URL = process.env.CLIENT_URL || "http://localhost:3000";
const IS_DEV = process.env.NODE_ENV !== "production";

const signToken = (userId, sessionId) =>
  jwt.sign({ userId, sessionId }, process.env.JWT_SECRET, { expiresIn: "7d" });

function pushCapped(arr, item, max = 30) {
  arr.push(item);
  if (arr.length > max) {
    arr.splice(0, arr.length - max);
  }
}

function addSecurityAlert(user, { type, severity = "medium", message, deviceLabel = "", ipMasked = "" }) {
  pushCapped(
    user.securityAlerts,
    {
      type,
      severity,
      message,
      deviceLabel,
      ipMasked,
      acknowledged: false,
      createdAt: new Date(),
    },
    30
  );
}

// ── POST /api/auth/register ───────────────────────────────
const register = async (req, res) => {
  try {
    const settings = await SystemSettings.findOne({ key: "default" }).lean();
    if (settings && settings.allowRegistrations === false) {
      return res.status(403).json({
        message: "New user registrations are currently disabled by an administrator.",
        code: "REGISTRATIONS_DISABLED",
      });
    }

    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: "All fields are required" });
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const strength = validatePasswordStrength(password, {
      email: normalizedEmail,
      name,
    });
    if (!strength.valid) {
      return res.status(400).json({
        message: "Password does not meet security requirements.",
        errors: strength.errors,
        strength,
      });
    }

    const exists = await User.findOne({ email: normalizedEmail });
    if (exists) {
      return res.status(409).json({ message: "Email already in use" });
    }

    const rawVerifyToken = generateSecureToken(32);
    const ip = extractClientIp(req);
    const device = parseDeviceInfo(req.headers["user-agent"]);

    const user = new User({
      name: String(name).trim(),
      email: normalizedEmail,
      password,
      isEmailVerified: false,
      emailVerificationTokenHash: hashToken(rawVerifyToken),
      emailVerificationExpires: new Date(Date.now() + EMAIL_VERIFY_TTL_MS),
      allowMultipleSessions: false,
      passwordPolicyDays:
        (await getSystemSettings()).passwordPolicyDays || PASSWORD_MAX_AGE_DAYS,
    });

    addSecurityAlert(user, {
      type: "account_created",
      severity: "low",
      message: "Account created. Please verify your email address to activate sign-in.",
      deviceLabel: device.label,
      ipMasked: maskIp(ip),
    });

    await user.save();

    const verificationUrl = `${CLIENT_URL}/verify-email?token=${rawVerifyToken}`;
    const mailResult = await sendVerificationEmail({
      to: normalizedEmail,
      name: user.name,
      verificationUrl,
    });
    if (!mailResult.sent) {
      console.log(
        `[AUTH] Email verification link for ${normalizedEmail} (email not sent: ${mailResult.reason}): ${verificationUrl}`
      );
    }

    res.status(201).json({
      message: mailResult.sent
        ? "Account created! A verification link has been sent to your email address."
        : "Account created! Please verify your email address before signing in.",
      requiresVerification: true,
      emailSent: mailResult.sent,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        isEmailVerified: false,
      },
      ...(IS_DEV && !mailResult.sent
        ? { verificationUrl, verificationToken: rawVerifyToken }
        : {}),
    });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

// ── POST /api/auth/verify-email ───────────────────────────
const verifyEmail = async (req, res) => {
  try {
    const { token } = req.body;
    if (!token) {
      return res.status(400).json({ message: "Verification token is required" });
    }

    const tokenHash = hashToken(token);
    const user = await User.findOne({
      emailVerificationTokenHash: tokenHash,
      emailVerificationExpires: { $gt: new Date() },
    });

    if (!user) {
      return res.status(400).json({
        message: "Invalid or expired verification token.",
      });
    }

    user.isEmailVerified = true;
    user.emailVerificationTokenHash = null;
    user.emailVerificationExpires = null;

    addSecurityAlert(user, {
      type: "email_verified",
      severity: "low",
      message: "Email address verified successfully.",
      deviceLabel: parseDeviceInfo(req.headers["user-agent"]).label,
      ipMasked: maskIp(extractClientIp(req)),
    });

    await user.save();

    res.json({
      message: "Email verified successfully! You can now sign in.",
      verified: true,
    });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

// ── POST /api/auth/resend-verification ────────────────────
const resendVerification = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ message: "Email is required" });
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail });

    if (!user || user.isEmailVerified === true) {
      return res.json({
        message:
          "If an unverified account exists for that email, a verification link has been sent.",
      });
    }

    const rawVerifyToken = generateSecureToken(32);
    user.emailVerificationTokenHash = hashToken(rawVerifyToken);
    user.emailVerificationExpires = new Date(Date.now() + EMAIL_VERIFY_TTL_MS);
    await user.save();

    const verificationUrl = `${CLIENT_URL}/verify-email?token=${rawVerifyToken}`;
    const mailResult = await sendVerificationEmail({
      to: normalizedEmail,
      name: user.name,
      verificationUrl,
    });
    if (!mailResult.sent) {
      console.log(
        `[AUTH] Resent verification link for ${normalizedEmail} (email not sent: ${mailResult.reason}): ${verificationUrl}`
      );
    }

    res.json({
      message: mailResult.sent
        ? "A fresh verification link has been sent to your email address."
        : "A fresh verification link has been generated (configure EMAIL_USER/EMAIL_PASS to send via email).",
      emailSent: mailResult.sent,
      ...(IS_DEV && !mailResult.sent
        ? { verificationUrl, verificationToken: rawVerifyToken }
        : {}),
    });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

// ── POST /api/auth/login ──────────────────────────────────
const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const ip = extractClientIp(req);
    const ipMasked = maskIp(ip);
    const ipEncrypted = encryptSensitive(ip);
    const device = parseDeviceInfo(req.headers["user-agent"]);

    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    if (user.isActive === false) {
      return res.status(403).json({
        message: "Your account has been suspended by an administrator.",
        code: "ACCOUNT_SUSPENDED",
      });
    }

    // 1️⃣ Check account lockout
    if (user.isLocked()) {
      const minutesLeft = Math.max(
        1,
        Math.ceil((user.lockUntil.getTime() - Date.now()) / 60000)
      );
      pushCapped(user.loginHistory, {
        status: "locked",
        deviceLabel: device.label,
        ipMasked,
        ipEncrypted,
        reason: `Blocked login during lockout (${minutesLeft}m left)`,
        isSuspicious: true,
        timestamp: new Date(),
      });
      await user.save();

      return res.status(423).json({
        message: `Account temporarily locked due to multiple failed attempts. Try again in ${minutesLeft} minute(s).`,
        lockedUntil: user.lockUntil,
        minutesLeft,
      });
    }

    const sysSettings = await getSystemSettings();
    const maxAttempts = sysSettings.maxFailedLoginAttempts || MAX_FAILED_ATTEMPTS;

    // 2️⃣ Check password
    const validPassword = await user.comparePassword(password);
    if (!validPassword) {
      user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;

      const reachedLock = user.failedLoginAttempts >= maxAttempts;
      if (reachedLock) {
        user.lockUntil = new Date(Date.now() + LOCK_DURATION_MINUTES * 60000);
        addSecurityAlert(user, {
          type: "account_locked",
          severity: "high",
          message: `Account locked for ${LOCK_DURATION_MINUTES} minutes after ${user.failedLoginAttempts} failed login attempts.`,
          deviceLabel: device.label,
          ipMasked,
        });
      } else if (user.failedLoginAttempts >= Math.max(2, maxAttempts - 2)) {
        addSecurityAlert(user, {
          type: "multiple_failed_logins",
          severity: "medium",
          message: `${user.failedLoginAttempts} failed login attempts detected from ${device.label} (${ipMasked}).`,
          deviceLabel: device.label,
          ipMasked,
        });
      }

      pushCapped(user.loginHistory, {
        status: "failed",
        deviceLabel: device.label,
        ipMasked,
        ipEncrypted,
        reason: reachedLock
          ? "Invalid password — account locked"
          : `Invalid password (attempt ${user.failedLoginAttempts}/${maxAttempts})`,
        isSuspicious: user.failedLoginAttempts >= 3,
        timestamp: new Date(),
      });

      await user.save();

      if (reachedLock) {
        return res.status(423).json({
          message: `Too many failed attempts. Your account is locked for ${LOCK_DURATION_MINUTES} minutes.`,
          lockedUntil: user.lockUntil,
          minutesLeft: LOCK_DURATION_MINUTES,
        });
      }

      const attemptsLeft = maxAttempts - user.failedLoginAttempts;
      return res.status(401).json({
        message: `Invalid email or password. ${attemptsLeft} attempt(s) remaining before lockout.`,
        attemptsLeft,
      });
    }

    // 3️⃣ Check email verification (legacy accounts with undefined are allowed)
    if (user.isEmailVerified === false) {
      return res.status(403).json({
        message: "Please verify your email address before signing in.",
        requiresVerification: true,
        email: user.email,
      });
    }

    // 4️⃣ Suspicious activity detection
    const failedBeforeLogin = user.failedLoginAttempts || 0;
    const suspiciousAlerts = detectSuspiciousLogin({
      loginHistory: user.loginHistory || [],
      deviceLabel: device.label,
      ipMasked,
      failedBeforeLogin,
    });
    for (const alert of suspiciousAlerts) {
      addSecurityAlert(user, {
        ...alert,
        deviceLabel: device.label,
        ipMasked,
      });
    }

    // Reset lockout counters
    user.failedLoginAttempts = 0;
    user.lockUntil = null;

    // 5️⃣ Duplicate session prevention
    let sessionReplaced = false;
    if (!user.allowMultipleSessions && (user.activeSessions || []).length > 0) {
      sessionReplaced = true;
      addSecurityAlert(user, {
        type: "session_replaced",
        severity: "medium",
        message: `Previous session(s) signed out automatically because single-device mode is active.`,
        deviceLabel: device.label,
        ipMasked,
      });
      user.activeSessions = [];
    }

    const sessionId = generateSecureToken(16);
    const token = signToken(user._id.toString(), sessionId);

    pushCapped(
      user.activeSessions,
      {
        sessionId,
        tokenHash: hashToken(token),
        deviceLabel: device.label,
        browser: device.browser,
        os: device.os,
        deviceType: device.deviceType,
        ipEncrypted,
        ipMasked,
        createdAt: new Date(),
        lastActiveAt: new Date(),
      },
      10
    );

    pushCapped(user.loginHistory, {
      status: "success",
      deviceLabel: device.label,
      ipMasked,
      ipEncrypted,
      reason: sessionReplaced
        ? "Signed in (previous session replaced)"
        : "Signed in successfully",
      isSuspicious: suspiciousAlerts.length > 0,
      timestamp: new Date(),
    });

    await user.save();

    const pwdStatus = isPasswordExpired(
      user.passwordChangedAt,
      sysSettings.passwordPolicyDays || user.passwordPolicyDays || PASSWORD_MAX_AGE_DAYS
    );

    const roleName = String(user.role || "student").toLowerCase();
    const customRoleDoc = BUILT_IN_ROLES[roleName]
      ? null
      : await RoleDefinition.findOne({ name: roleName }).lean();
    const permissions = resolveEffectivePermissions(
      {
        role: roleName,
        customPermissions: user.customPermissions,
        revokedPermissions: user.revokedPermissions,
      },
      customRoleDoc
    );

    res.json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: roleName,
        permissions,
        isEmailVerified: user.isEmailVerified !== false,
      },
      security: {
        sessionReplaced,
        suspiciousActivity: suspiciousAlerts.length > 0,
        alertsTriggered: suspiciousAlerts.map((a) => a.message),
        passwordExpired: pwdStatus.expired,
        passwordAgeDays: pwdStatus.ageDays,
      },
    });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

// ── POST /api/auth/logout ─────────────────────────────────
const logout = async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (user && req.sessionId) {
      user.activeSessions = (user.activeSessions || []).filter(
        (s) => s.sessionId !== req.sessionId
      );
      const ip = extractClientIp(req);
      pushCapped(user.loginHistory, {
        status: "logout",
        deviceLabel: parseDeviceInfo(req.headers["user-agent"]).label,
        ipMasked: maskIp(ip),
        ipEncrypted: encryptSensitive(ip),
        reason: "User signed out",
        isSuspicious: false,
        timestamp: new Date(),
      });
      await user.save();
    }
    res.json({ message: "Signed out successfully" });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

// ── POST /api/auth/forgot-password ────────────────────────
const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ message: "Email is required" });
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail });

    // Prevent account enumeration with generic message
    const genericMsg =
      "If an account exists for that email, a password reset link (valid for 15 minutes) has been generated.";

    if (!user) {
      return res.json({ message: genericMsg });
    }

    const rawResetToken = generateSecureToken(32);
    user.passwordResetTokenHash = hashToken(rawResetToken);
    user.passwordResetExpires = new Date(Date.now() + PASSWORD_RESET_TTL_MS);

    addSecurityAlert(user, {
      type: "password_reset_requested",
      severity: "medium",
      message: "Password reset link requested.",
      deviceLabel: parseDeviceInfo(req.headers["user-agent"]).label,
      ipMasked: maskIp(extractClientIp(req)),
    });

    await user.save();

    const resetUrl = `${CLIENT_URL}/reset-password?token=${rawResetToken}`;
    const mailResult = await sendPasswordResetEmail({
      to: normalizedEmail,
      name: user.name,
      resetUrl,
      expiresInMinutes: 15,
    });

    if (!mailResult.sent) {
      console.log(
        `[AUTH] Password reset link for ${normalizedEmail} (email not sent: ${mailResult.reason}): ${resetUrl}`
      );
    }

    res.json({
      message: mailResult.sent
        ? "A password reset link (valid for 15 minutes) has been sent to your email address."
        : genericMsg,
      expiresInMinutes: 15,
      emailSent: mailResult.sent,
      ...(IS_DEV && !mailResult.sent
        ? { resetUrl, resetToken: rawResetToken }
        : {}),
    });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

// ── POST /api/auth/reset-password ─────────────────────────
const resetPassword = async (req, res) => {
  try {
    const { token, newPassword } = req.body;
    if (!token || !newPassword) {
      return res
        .status(400)
        .json({ message: "Reset token and new password are required" });
    }

    const tokenHash = hashToken(token);
    const user = await User.findOne({
      passwordResetTokenHash: tokenHash,
      passwordResetExpires: { $gt: new Date() },
    });

    if (!user) {
      return res.status(400).json({
        message: "Invalid or expired password reset token.",
      });
    }

    const strength = validatePasswordStrength(newPassword, {
      email: user.email,
      name: user.name,
    });
    if (!strength.valid) {
      return res.status(400).json({
        message: "New password does not meet security requirements.",
        errors: strength.errors,
        strength,
      });
    }

    if (await user.isPasswordReused(newPassword)) {
      return res.status(400).json({
        message: "You cannot reuse any previously used password.",
      });
    }

    user.password = newPassword;
    user.passwordResetTokenHash = null;
    user.passwordResetExpires = null;
    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    // Revoke ALL active sessions after password reset
    user.activeSessions = [];

    addSecurityAlert(user, {
      type: "password_reset_completed",
      severity: "high",
      message:
        "Password was reset successfully. All active sessions have been signed out.",
      deviceLabel: parseDeviceInfo(req.headers["user-agent"]).label,
      ipMasked: maskIp(extractClientIp(req)),
    });

    await user.save();

    res.json({
      message:
        "Password reset successful! All previous sessions were revoked. Please sign in with your new password.",
    });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

// ── POST /api/auth/change-password ────────────────────────
const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword, revokeOthers = true } = req.body;
    if (!currentPassword || !newPassword) {
      return res
        .status(400)
        .json({ message: "Current and new passwords are required" });
    }

    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ message: "User not found" });

    const matches = await user.comparePassword(currentPassword);
    if (!matches) {
      return res.status(401).json({ message: "Current password is incorrect" });
    }

    const strength = validatePasswordStrength(newPassword, {
      email: user.email,
      name: user.name,
    });
    if (!strength.valid) {
      return res.status(400).json({
        message: "New password does not meet security requirements.",
        errors: strength.errors,
        strength,
      });
    }

    if (await user.isPasswordReused(newPassword)) {
      return res.status(400).json({
        message: "You cannot reuse any previously used password.",
      });
    }

    user.password = newPassword;
    if (revokeOthers && req.sessionId) {
      user.activeSessions = (user.activeSessions || []).filter(
        (s) => s.sessionId === req.sessionId
      );
    }

    addSecurityAlert(user, {
      type: "password_changed",
      severity: "medium",
      message: revokeOthers
        ? "Password updated. Other active sessions were signed out."
        : "Password updated successfully.",
      deviceLabel: parseDeviceInfo(req.headers["user-agent"]).label,
      ipMasked: maskIp(extractClientIp(req)),
    });

    await user.save();

    res.json({ message: "Password updated successfully." });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

// ── GET /api/auth/me ──────────────────────────────────────
const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.userId).select(
      "-password -passwordHistory -emailVerificationTokenHash -passwordResetTokenHash -activeSessions.tokenHash -activeSessions.ipEncrypted -loginHistory.ipEncrypted"
    );
    if (!user) return res.status(404).json({ message: "User not found" });
    res.json({
      user: {
        ...user.toObject(),
        id: user._id,
        role: req.userRole || user.role || "student",
        permissions: req.permissions || [],
      },
    });
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};

// ── GET /api/auth/security ────────────────────────────────
const getSecurityOverview = async (req, res) => {
  try {
    const user = await User.findById(req.userId).select(
      "email isEmailVerified failedLoginAttempts lockUntil passwordChangedAt passwordPolicyDays allowMultipleSessions activeSessions loginHistory securityAlerts"
    );
    if (!user) return res.status(404).json({ message: "User not found" });

    const sysSettings = await getSystemSettings();
    const effectivePolicyDays =
      sysSettings.passwordPolicyDays || user.passwordPolicyDays || PASSWORD_MAX_AGE_DAYS;
    const pwdStatus = isPasswordExpired(
      user.passwordChangedAt,
      effectivePolicyDays
    );

    const activeSessions = (user.activeSessions || [])
      .map((s) => ({
        sessionId: s.sessionId,
        deviceLabel: s.deviceLabel,
        browser: s.browser,
        os: s.os,
        deviceType: s.deviceType,
        ipMasked: s.ipMasked,
        createdAt: s.createdAt,
        lastActiveAt: s.lastActiveAt,
        isCurrent: s.sessionId === req.sessionId,
      }))
      .sort((a, b) => new Date(b.lastActiveAt) - new Date(a.lastActiveAt));

    res.json({
      email: user.email,
      isEmailVerified: user.isEmailVerified !== false,
      failedLoginAttempts: user.failedLoginAttempts || 0,
      lockUntil: user.lockUntil,
      passwordChangedAt: user.passwordChangedAt,
      passwordPolicyDays: effectivePolicyDays,
      passwordAgeDays: pwdStatus.ageDays,
      passwordExpired: pwdStatus.expired,
      allowMultipleSessions: Boolean(user.allowMultipleSessions),
      activeSessions,
      loginHistory: [...(user.loginHistory || [])]
        .reverse()
        .slice(0, 20)
        .map((entry) => ({
          status: entry.status,
          deviceLabel: entry.deviceLabel,
          ipMasked: entry.ipMasked,
          reason: entry.reason,
          isSuspicious: entry.isSuspicious,
          timestamp: entry.timestamp,
        })),
      securityAlerts: [...(user.securityAlerts || [])].reverse().slice(0, 20),
    });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

// ── PATCH /api/auth/security/policy ───────────────────────
const updateSecurityPolicy = async (req, res) => {
  try {
    const { allowMultipleSessions, passwordPolicyDays } = req.body;
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ message: "User not found" });

    if (typeof allowMultipleSessions === "boolean") {
      user.allowMultipleSessions = allowMultipleSessions;
      // If tightening to single-device mode, immediately revoke other sessions
      if (!allowMultipleSessions && req.sessionId) {
        user.activeSessions = (user.activeSessions || []).filter(
          (s) => s.sessionId === req.sessionId
        );
      }
      addSecurityAlert(user, {
        type: "policy_updated",
        severity: "low",
        message: allowMultipleSessions
          ? "Multiple active device sessions enabled."
          : "Single-device mode enabled. Other active sessions were signed out.",
        deviceLabel: parseDeviceInfo(req.headers["user-agent"]).label,
        ipMasked: maskIp(extractClientIp(req)),
      });
    }

    if (passwordPolicyDays !== undefined) {
      user.passwordPolicyDays = Math.max(
        30,
        Math.min(365, Number(passwordPolicyDays) || 90)
      );
    }

    await user.save();
    res.json({
      message: "Security policy updated.",
      allowMultipleSessions: user.allowMultipleSessions,
      passwordPolicyDays: user.passwordPolicyDays,
    });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

// ── DELETE /api/auth/sessions/:sessionId ──────────────────
const revokeSession = async (req, res) => {
  try {
    const { sessionId } = req.params;
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ message: "User not found" });

    const target = (user.activeSessions || []).find(
      (s) => s.sessionId === sessionId
    );
    if (!target) {
      return res.status(404).json({ message: "Session not found" });
    }

    user.activeSessions = user.activeSessions.filter(
      (s) => s.sessionId !== sessionId
    );

    addSecurityAlert(user, {
      type: "session_revoked",
      severity: "low",
      message: `Session revoked for ${target.deviceLabel} (${target.ipMasked}).`,
      deviceLabel: target.deviceLabel,
      ipMasked: target.ipMasked,
    });

    await user.save();
    res.json({
      message: "Session revoked successfully.",
      revokedCurrent: sessionId === req.sessionId,
    });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

// ── POST /api/auth/sessions/revoke-others ─────────────────
const revokeOtherSessions = async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ message: "User not found" });

    const before = (user.activeSessions || []).length;
    user.activeSessions = (user.activeSessions || []).filter(
      (s) => s.sessionId === req.sessionId
    );
    const removed = Math.max(0, before - user.activeSessions.length);

    if (removed > 0) {
      addSecurityAlert(user, {
        type: "other_sessions_revoked",
        severity: "medium",
        message: `Signed out ${removed} other active session(s).`,
        deviceLabel: parseDeviceInfo(req.headers["user-agent"]).label,
        ipMasked: maskIp(extractClientIp(req)),
      });
      await user.save();
    }

    res.json({ message: `Signed out ${removed} other session(s).`, removed });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

// ── PATCH /api/auth/alerts/:alertId/ack ───────────────────
const acknowledgeAlert = async (req, res) => {
  try {
    const { alertId } = req.params;
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ message: "User not found" });

    const alert = user.securityAlerts.id(alertId);
    if (!alert) return res.status(404).json({ message: "Alert not found" });

    alert.acknowledged = true;
    await user.save();
    res.json({ message: "Alert acknowledged." });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

module.exports = {
  register,
  verifyEmail,
  resendVerification,
  login,
  logout,
  forgotPassword,
  resetPassword,
  changePassword,
  getMe,
  getSecurityOverview,
  updateSecurityPolicy,
  revokeSession,
  revokeOtherSessions,
  acknowledgeAlert,
};
