const mongoose = require("mongoose");
const User = require("../models/user.js");
const Interview = require("../models/interview.js");
const ReadinessProfile = require("../models/readiness.js");
const { ArenaStats } = require("../models/arena.js");
const { logAudit } = require("../middleware/rbac.js");

// ── GET /api/mentor/students ──────────────────────────────
const listStudents = async (req, res) => {
  try {
    const students = await User.find({
      $or: [{ role: "student" }, { role: { $exists: false } }],
    })
      .select("name email role isActive isEmailVerified latestResumeAnalysis createdAt")
      .sort({ createdAt: -1 })
      .lean();

    const studentIds = students.map((s) => s._id);

    const [interviewsAgg, readinessDocs, arenaDocs] = await Promise.all([
      Interview.aggregate([
        { $match: { userId: { $in: studentIds }, isComplete: true } },
        {
          $group: {
            _id: "$userId",
            count: { $sum: 1 },
            avgScore: { $avg: "$score" },
            lastInterviewAt: { $max: "$createdAt" },
          },
        },
      ]),
      ReadinessProfile.find({ userId: { $in: studentIds } })
        .select("userId candidateType targetRole latestEvaluation.overallScore latestEvaluation.category")
        .lean(),
      ArenaStats.find({ userId: { $in: studentIds } })
        .select("userId totalPoints rank currentStreak challengesCompleted")
        .lean(),
    ]);

    const interviewMap = new Map(interviewsAgg.map((r) => [String(r._id), r]));
    const readinessMap = new Map(readinessDocs.map((r) => [String(r.userId), r]));
    const arenaMap = new Map(arenaDocs.map((r) => [String(r.userId), r]));

    const enriched = students.map((s) => {
      const id = String(s._id);
      const intMeta = interviewMap.get(id);
      const rd = readinessMap.get(id);
      const ar = arenaMap.get(id);
      return {
        id,
        name: s.name,
        email: s.email,
        isActive: s.isActive !== false,
        isEmailVerified: s.isEmailVerified !== false,
        interviewsCount: intMeta?.count || 0,
        averageScore: intMeta ? Math.round(intMeta.avgScore || 0) : null,
        lastInterviewAt: intMeta?.lastInterviewAt || null,
        readinessScore: rd?.latestEvaluation?.overallScore ?? null,
        readinessCategory: rd?.latestEvaluation?.category || "Not Evaluated",
        targetRole: rd?.targetRole || "General",
        candidateType: rd?.candidateType || "fresher",
        arenaRank: ar?.rank || "Rookie",
        arenaPoints: ar?.totalPoints || 0,
        skillsCount: s.latestResumeAnalysis?.skillsDetected?.length || 0,
        createdAt: s.createdAt,
      };
    });

    res.json({ students: enriched });
  } catch (err) {
    console.error("listStudents error:", err);
    res.status(500).json({ message: "Failed to load students", error: err.message });
  }
};

// ── GET /api/mentor/students/:studentId ───────────────────
const getStudentDetail = async (req, res) => {
  try {
    const { studentId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(studentId)) {
      return res.status(400).json({ message: "Invalid student ID" });
    }

    const student = await User.findById(studentId)
      .select("name email role isActive latestResumeAnalysis createdAt")
      .lean();
    if (!student) {
      return res.status(404).json({ message: "Student not found" });
    }

    const [interviews, readiness, arena] = await Promise.all([
      Interview.find({ userId: studentId, isComplete: true })
        .select(
          "domain company companyName score duration questionsAnswered createdAt finalReport mentorFeedback"
        )
        .sort({ createdAt: -1 })
        .lean(),
      ReadinessProfile.findOne({ userId: studentId }).lean(),
      ArenaStats.findOne({ userId: studentId }).lean(),
    ]);

    res.json({
      student: {
        id: student._id,
        name: student.name,
        email: student.email,
        role: student.role || "student",
        isActive: student.isActive !== false,
        resumeAnalysis: student.latestResumeAnalysis || null,
        createdAt: student.createdAt,
      },
      interviews,
      readiness,
      arena,
    });
  } catch (err) {
    console.error("getStudentDetail error:", err);
    res.status(500).json({ message: "Failed to load student details", error: err.message });
  }
};

// ── POST /api/mentor/interviews/:interviewId/feedback ─────
const submitMentorFeedback = async (req, res) => {
  try {
    const { interviewId } = req.params;
    const { comment = "", rating = 4 } = req.body;

    if (!mongoose.Types.ObjectId.isValid(interviewId)) {
      return res.status(400).json({ message: "Invalid interview ID" });
    }
    if (!String(comment).trim() || String(comment).trim().length < 5) {
      return res
        .status(400)
        .json({ message: "Please provide constructive feedback (at least 5 characters)." });
    }

    const interview = await Interview.findById(interviewId);
    if (!interview) {
      return res.status(404).json({ message: "Interview not found" });
    }

    const entry = {
      mentorId: req.userId,
      mentorName: req.userName || "Mentor",
      comment: String(comment).trim(),
      rating: Math.max(1, Math.min(5, Number(rating) || 4)),
      createdAt: new Date(),
    };

    interview.mentorFeedback = interview.mentorFeedback || [];
    interview.mentorFeedback.push(entry);
    await interview.save();

    await logAudit({
      req,
      action: "mentor_feedback_submitted",
      resource: `/api/mentor/interviews/${interviewId}/feedback`,
      status: "updated",
      details: `Mentor submitted feedback (${entry.rating}/5) on ${interview.domain} interview.`,
    });

    res.status(201).json({
      message: "Mentor feedback saved.",
      feedback: entry,
      mentorFeedback: interview.mentorFeedback,
    });
  } catch (err) {
    console.error("submitMentorFeedback error:", err);
    res.status(500).json({ message: "Failed to save feedback", error: err.message });
  }
};

module.exports = {
  listStudents,
  getStudentDetail,
  submitMentorFeedback,
};
