const express = require("express");
const { protect } = require("../middleware/auth.js");
const { requirePermission } = require("../middleware/rbac.js");
const { checkMaintenanceMode } = require("../middleware/settings.js");
const { PERMISSIONS } = require("../config/rbac.js");
const {
  getReadiness,
  evaluateReadiness,
} = require("../controllers/readinesscontroller.js");

const router = express.Router();

router.use(protect);
router.use(checkMaintenanceMode);
router.use(requirePermission(PERMISSIONS.READINESS_VIEW_OWN));

router.get("/", getReadiness);
router.post("/evaluate", evaluateReadiness);

module.exports = router;
