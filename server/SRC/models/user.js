const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const ActiveSessionSchema = new mongoose.Schema(
  {
    sessionId: { type: String, required: true },
    tokenHash: { type: String, required: true },
    deviceLabel: { type: String, default: "Unknown Device" },
    browser: { type: String, default: "Unknown" },
    os: { type: String, default: "Unknown" },
    deviceType: { type: String, default: "Desktop" },
    ipEncrypted: { type: String, default: "" },
    ipMasked: { type: String, default: "unknown" },
    createdAt: { type: Date, default: Date.now },
    lastActiveAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const LoginActivitySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ["success", "failed", "locked", "logout"],
      required: true,
    },
    deviceLabel: { type: String, default: "Unknown Device" },
    ipMasked: { type: String, default: "unknown" },
    ipEncrypted: { type: String, default: "" },
    reason: { type: String, default: "" },
    isSuspicious: { type: Boolean, default: false },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const SecurityAlertSchema = new mongoose.Schema({
  type: { type: String, required: true },
  severity: {
    type: String,
    enum: ["low", "medium", "high"],
    default: "medium",
  },
  message: { type: String, required: true },
  deviceLabel: { type: String, default: "" },
  ipMasked: { type: String, default: "" },
  acknowledged: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
});

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, lowercase: true, unique: true },
  password: { type: String, required: true, minlength: 6 },

  // Role-Based Access Control (RBAC)
  role: { type: String, default: "student", lowercase: true, trim: true },
  customPermissions: { type: [String], default: [] },
  revokedPermissions: { type: [String], default: [] },
  isActive: { type: Boolean, default: true },

  // Enterprise Auth & Security Fields
  isEmailVerified: { type: Boolean }, // undefined on legacy accounts = allowed
  emailVerificationTokenHash: { type: String, default: null },
  emailVerificationExpires: { type: Date, default: null },

  passwordResetTokenHash: { type: String, default: null },
  passwordResetExpires: { type: Date, default: null },

  failedLoginAttempts: { type: Number, default: 0 },
  lockUntil: { type: Date, default: null },

  passwordChangedAt: { type: Date, default: Date.now },
  passwordHistory: { type: [String], default: [] },
  passwordPolicyDays: { type: Number, default: 90 },

  allowMultipleSessions: { type: Boolean, default: false },
  activeSessions: { type: [ActiveSessionSchema], default: [] },
  loginHistory: { type: [LoginActivitySchema], default: [] },
  securityAlerts: { type: [SecurityAlertSchema], default: [] },

  // Persisted Resume Analysis (for Placement Readiness Engine)
  latestResumeAnalysis: {
    summary: { type: String, default: "" },
    experienceLevel: { type: String, default: "" },
    skillsDetected: { type: [String], default: [] },
    strengths: { type: [String], default: [] },
    recommendedDomains: [
      {
        label: String,
        reason: String,
        confidence: Number,
      },
    ],
    analyzedAt: { type: Date },
  },
  createdAt: { type: Date, default: Date.now },
});

userSchema.pre("save", async function () {
  if (!this.isModified("password")) return;
  const hashed = await bcrypt.hash(this.password, 12);
  this.password = hashed;
  this.passwordChangedAt = new Date();
  this.passwordHistory = [...(this.passwordHistory || []), hashed];
});

userSchema.methods.comparePassword = async function (candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

userSchema.methods.isPasswordReused = async function (candidatePassword) {
  const candidates = this.passwordHistory || [];
  for (const oldHash of candidates) {
    if (await bcrypt.compare(candidatePassword, oldHash)) {
      return true;
    }
  }
  return await bcrypt.compare(candidatePassword, this.password);
};

userSchema.methods.isLocked = function () {
  return Boolean(this.lockUntil && this.lockUntil.getTime() > Date.now());
};

module.exports = mongoose.models.User || mongoose.model("User", userSchema);
