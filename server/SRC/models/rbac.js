const mongoose = require("mongoose");

const RoleDefinitionSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true, lowercase: true, trim: true },
  label: { type: String, required: true, trim: true },
  description: { type: String, default: "" },
  permissions: { type: [String], default: [] },
  isSystem: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
});

const SystemSettingsSchema = new mongoose.Schema({
  key: { type: String, unique: true, default: "default" },
  maintenanceMode: { type: Boolean, default: false },
  allowRegistrations: { type: Boolean, default: true },
  arenaEnabled: { type: Boolean, default: true },
  defaultInterviewQuestions: { type: Number, default: 5, min: 3, max: 10 },
  maxFailedLoginAttempts: { type: Number, default: 5, min: 3, max: 10 },
  passwordPolicyDays: { type: Number, default: 90, min: 30, max: 365 },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  updatedAt: { type: Date, default: Date.now },
});

const AuditLogSchema = new mongoose.Schema({
  actorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  actorEmail: { type: String, default: "" },
  actorRole: { type: String, default: "" },
  action: { type: String, required: true },
  resource: { type: String, default: "" },
  status: {
    type: String,
    enum: ["allowed", "denied", "updated"],
    default: "updated",
  },
  details: { type: String, default: "" },
  ipMasked: { type: String, default: "" },
  createdAt: { type: Date, default: Date.now },
});

const RoleDefinition =
  mongoose.models.RoleDefinition ||
  mongoose.model("RoleDefinition", RoleDefinitionSchema);
const SystemSettings =
  mongoose.models.SystemSettings ||
  mongoose.model("SystemSettings", SystemSettingsSchema);
const AuditLog =
  mongoose.models.AuditLog || mongoose.model("AuditLog", AuditLogSchema);

module.exports = { RoleDefinition, SystemSettings, AuditLog };
