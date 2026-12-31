const express = require("express");
const {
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
} = require("../controllers/authcontroller.js");
const { protect } = require("../middleware/auth.js");

const router = express.Router();

// Public auth endpoints
router.post("/register", register);
router.post("/verify-email", verifyEmail);
router.post("/resend-verification", resendVerification);
router.post("/login", login);
router.post("/forgot-password", forgotPassword);
router.post("/reset-password", resetPassword);

// Protected auth & security endpoints
router.post("/logout", protect, logout);
router.post("/change-password", protect, changePassword);
router.get("/me", protect, getMe);
router.get("/security", protect, getSecurityOverview);
router.patch("/security/policy", protect, updateSecurityPolicy);
router.delete("/sessions/:sessionId", protect, revokeSession);
router.post("/sessions/revoke-others", protect, revokeOtherSessions);
router.patch("/alerts/:alertId/ack", protect, acknowledgeAlert);

module.exports = router;
