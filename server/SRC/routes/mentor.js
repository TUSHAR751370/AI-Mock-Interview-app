const express = require("express");
const { protect } = require("../middleware/auth.js");
const { requirePermission } = require("../middleware/rbac.js");
const { PERMISSIONS } = require("../config/rbac.js");
const {
  listStudents,
  getStudentDetail,
  submitMentorFeedback,
} = require("../controllers/mentorcontroller.js");

const router = express.Router();

router.use(protect);

router.get(
  "/students",
  requirePermission(PERMISSIONS.MENTOR_VIEW_STUDENTS),
  listStudents
);
router.get(
  "/students/:studentId",
  requirePermission(PERMISSIONS.MENTOR_VIEW_STUDENTS),
  getStudentDetail
);
router.post(
  "/interviews/:interviewId/feedback",
  requirePermission(PERMISSIONS.MENTOR_GIVE_FEEDBACK),
  submitMentorFeedback
);

module.exports = router;
