const express = require("express");
const { protect } = require("../middleware/auth.js");
const { requirePermission } = require("../middleware/rbac.js");
const {
  checkMaintenanceMode,
  checkArenaEnabled,
} = require("../middleware/settings.js");
const { PERMISSIONS } = require("../config/rbac.js");
const {
  getChallenges,
  submitChallenge,
  getLeaderboard,
  getArenaStats,
} = require("../controllers/arenacontroller.js");

const router = express.Router();

router.use(protect);
router.use(checkMaintenanceMode);
router.use(checkArenaEnabled);
router.use(requirePermission(PERMISSIONS.ARENA_COMPETE));

router.get("/challenges", getChallenges);
router.post("/challenges/:id/submit", submitChallenge);
router.get("/leaderboard", getLeaderboard);
router.get("/stats", getArenaStats);

module.exports = router;
