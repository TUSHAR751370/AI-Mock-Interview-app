const express = require("express");
const {
  getCompanies,
  startInterview,
  submitAnswer,
  getInterviews,
  getInterview,
} = require("../controllers/interviewcontroller.js");
const { protect } = require("../middleware/auth.js");
const { requirePermission } = require("../middleware/rbac.js");
const { checkMaintenanceMode } = require("../middleware/settings.js");
const { PERMISSIONS } = require("../config/rbac.js");

const router = express.Router();

router.use(protect); // all routes require auth
router.use(checkMaintenanceMode);

router.get("/companies", getCompanies);
router.post("/start", requirePermission(PERMISSIONS.INTERVIEWS_TAKE), startInterview);
router.post("/submit-answer", requirePermission(PERMISSIONS.INTERVIEWS_TAKE), submitAnswer);
router.get("/", requirePermission(PERMISSIONS.INTERVIEWS_VIEW_OWN), getInterviews);
router.get("/:id", requirePermission(PERMISSIONS.INTERVIEWS_VIEW_OWN), getInterview);

module.exports = router;
