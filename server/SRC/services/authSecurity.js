const crypto = require("crypto");

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MINUTES = 15;
const EMAIL_VERIFY_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const PASSWORD_RESET_TTL_MS = 15 * 60 * 1000; // 15 minutes
const PASSWORD_MAX_AGE_DAYS = 90;
const PASSWORD_HISTORY_LIMIT = 5;

const COMMON_PASSWORDS = new Set([
  "password",
  "password1",
  "password123",
  "12345678",
  "123456789",
  "qwerty123",
  "admin123",
  "welcome123",
  "letmein123",
  "iloveyou",
  "abc12345",
  "passw0rd",
  "password@123",
  "admin@123",
]);

function generateSecureToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString("hex");
}

function hashToken(rawToken = "") {
  return crypto.createHash("sha256").update(String(rawToken)).digest("hex");
}

function getEncryptionKey() {
  const secret =
    process.env.ENCRYPTION_KEY ||
    process.env.JWT_SECRET ||
    "fallback-dev-encryption-key-change-me";
  return crypto.createHash("sha256").update(secret).digest();
}

function encryptSensitive(plainText = "") {
  if (!plainText) return "";
  try {
    const iv = crypto.randomBytes(12);
    const key = getEncryptionKey();
    const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
    const encrypted = Buffer.concat([
      cipher.update(String(plainText), "utf8"),
      cipher.final(),
    ]);
    const authTag = cipher.getAuthTag();
    return `${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted.toString("hex")}`;
  } catch {
    return "";
  }
}

function decryptSensitive(cipherText = "") {
  if (!cipherText || !cipherText.includes(":")) return "";
  try {
    const [ivHex, tagHex, dataHex] = cipherText.split(":");
    const key = getEncryptionKey();
    const decipher = crypto.createDecipheriv(
      "aes-256-gcm",
      key,
      Buffer.from(ivHex, "hex")
    );
    decipher.setAuthTag(Buffer.from(tagHex, "hex"));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataHex, "hex")),
      decipher.final(),
    ]);
    return decrypted.toString("utf8");
  } catch {
    return "";
  }
}

function maskIp(ip = "") {
  if (!ip) return "unknown";
  const clean = ip.replace(/^::ffff:/, "");
  if (clean === "::1" || clean === "127.0.0.1") return "127.0.0.1 (local)";
  if (clean.includes(".")) {
    const parts = clean.split(".");
    if (parts.length === 4) return `${parts[0]}.${parts[1]}.*.*`;
  }
  return clean.slice(0, 10) + "…";
}

function extractClientIp(req) {
  const forwarded = req.headers?.["x-forwarded-for"];
  if (forwarded && typeof forwarded === "string") {
    return forwarded.split(",")[0].trim().replace(/^::ffff:/, "");
  }
  return (req.ip || req.socket?.remoteAddress || "127.0.0.1").replace(
    /^::ffff:/,
    ""
  );
}

function parseDeviceInfo(userAgent = "") {
  const ua = String(userAgent || "");
  let browser = "Unknown Browser";
  if (/Edg\//i.test(ua)) browser = "Edge";
  else if (/Chrome\//i.test(ua)) browser = "Chrome";
  else if (/Firefox\//i.test(ua)) browser = "Firefox";
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = "Safari";
  else if (/curl/i.test(ua)) browser = "CLI/curl";
  else if (/Postman/i.test(ua)) browser = "Postman";

  let os = "Unknown OS";
  if (/Windows NT/i.test(ua)) os = "Windows";
  else if (/Mac OS X/i.test(ua)) os = "macOS";
  else if (/Android/i.test(ua)) os = "Android";
  else if (/iPhone|iPad|iPod/i.test(ua)) os = "iOS";
  else if (/Linux/i.test(ua)) os = "Linux";

  let deviceType = "Desktop";
  if (/Mobile|Android|iPhone/i.test(ua)) deviceType = "Mobile";
  else if (/iPad|Tablet/i.test(ua)) deviceType = "Tablet";

  const label = `${browser} on ${os}`;
  return { browser, os, deviceType, label };
}

function validatePasswordStrength(password = "") {
  const pwd = String(password || "");

  const checks = {
    minLength: pwd.length >= 8,
    uppercase: /[A-Z]/.test(pwd),
    lowercase: /[a-z]/.test(pwd),
    number: /[0-9]/.test(pwd),
    special: /[^A-Za-z0-9]/.test(pwd),
  };

  const errors = [];
  if (!checks.minLength) errors.push("At least 8 characters");
  if (!checks.uppercase) errors.push("At least one uppercase letter");
  if (!checks.lowercase) errors.push("At least one lowercase letter");
  if (!checks.number) errors.push("At least one number");
  if (!checks.special) errors.push("At least one special character");

  const passedCount = Object.values(checks).filter(Boolean).length;
  const score = Math.round((passedCount / 5) * 100);
  const label =
    score >= 100
      ? "Strong"
      : score >= 80
        ? "Good"
        : score >= 40
          ? "Fair"
          : "Weak";

  return {
    valid: errors.length === 0,
    score,
    label,
    checks,
    errors,
  };
}

function detectSuspiciousLogin({
  loginHistory = [],
  deviceLabel,
  ipMasked,
  failedBeforeLogin = 0,
}) {
  const alerts = [];
  const priorSuccess = loginHistory.filter((entry) => entry.status === "success");

  if (failedBeforeLogin >= 3) {
    alerts.push({
      type: "login_after_failures",
      severity: "high",
      message: `Successful login after ${failedBeforeLogin} consecutive failed attempt(s).`,
    });
  }

  if (priorSuccess.length > 0) {
    const knownDevices = new Set(priorSuccess.map((e) => e.deviceLabel));
    const knownIps = new Set(priorSuccess.map((e) => e.ipMasked));

    if (!knownDevices.has(deviceLabel)) {
      alerts.push({
        type: "new_device",
        severity: "medium",
        message: `New device sign-in detected: ${deviceLabel}.`,
      });
    } else if (!knownIps.has(ipMasked)) {
      alerts.push({
        type: "new_location_ip",
        severity: "medium",
        message: `Sign-in from an unrecognized IP address (${ipMasked}).`,
      });
    }

    const latest = priorSuccess[priorSuccess.length - 1];
    if (latest?.timestamp) {
      const diffMinutes = (Date.now() - new Date(latest.timestamp).getTime()) / 60000;
      if (
        diffMinutes < 10 &&
        (latest.deviceLabel !== deviceLabel || latest.ipMasked !== ipMasked)
      ) {
        alerts.push({
          type: "rapid_device_switch",
          severity: "high",
          message: `Rapid sign-in from a different device/IP within ${Math.max(
            1,
            Math.round(diffMinutes)
          )} min.`,
        });
      }
    }
  }

  return alerts;
}

function isPasswordExpired(passwordChangedAt, maxAgeDays = PASSWORD_MAX_AGE_DAYS) {
  if (!passwordChangedAt) return { expired: false, ageDays: 0 };
  const ageDays = Math.floor(
    (Date.now() - new Date(passwordChangedAt).getTime()) / 86400000
  );
  return {
    expired: ageDays >= maxAgeDays,
    ageDays: Math.max(0, ageDays),
  };
}

module.exports = {
  MAX_FAILED_ATTEMPTS,
  LOCK_DURATION_MINUTES,
  EMAIL_VERIFY_TTL_MS,
  PASSWORD_RESET_TTL_MS,
  PASSWORD_MAX_AGE_DAYS,
  PASSWORD_HISTORY_LIMIT,
  generateSecureToken,
  hashToken,
  encryptSensitive,
  decryptSensitive,
  maskIp,
  extractClientIp,
  parseDeviceInfo,
  validatePasswordStrength,
  detectSuspiciousLogin,
  isPasswordExpired,
};
