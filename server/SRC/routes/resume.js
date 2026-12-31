const express = require("express");
const { protect } = require("../middleware/auth.js");
const { requirePermission } = require("../middleware/rbac.js");
const { checkMaintenanceMode } = require("../middleware/settings.js");
const { PERMISSIONS } = require("../config/rbac.js");
const multer=require("multer");
const { analyzeResume } = require("../controllers/resumecontroller.js");
const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      "application/pdf",
      "text/plain",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/octet-stream",
    ];
    if (
      allowedTypes.includes(file.mimetype) ||
      file.originalname.match(/\.(pdf|txt|doc|docx)$/i)
    ) {
      cb(null, true);
    } else {
      cb(new Error("Invalid file type. Please upload a PDF or text resume."));
    }
  },
});

const handleUpload = (req, res, next) => {
  upload.single("resume")(req, res, (err) => {
    if (err) {
      console.error("Multer upload error:", err.message);
      return res.status(400).json({
        message: err.message || "File upload failed",
        error: err.message,
      });
    }
    next();
  });
};

router.post("/analyze", protect, checkMaintenanceMode, requirePermission(PERMISSIONS.RESUME_ANALYZE), handleUpload, analyzeResume);

module.exports = router;