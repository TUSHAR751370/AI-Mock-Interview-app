const User = require("../models/user.js");
const Interview = require("../models/interview.js");
const ReadinessProfile = require("../models/readiness.js");
const {
  DEFAULT_SCORING_RULES,
  ROLE_BENCHMARKS,
  normalizeScoringRules,
  evaluatePlacementReadiness,
} = require("../services/readinessEngine.js");

async function loadUserContext(userId) {
  const [user, interviews, existingProfile] = await Promise.all([
    User.findById(userId).select("latestResumeAnalysis"),
    Interview.find({ userId, isComplete: true }).sort({ createdAt: 1 }),
    ReadinessProfile.findOne({ userId }),
  ]);

  let profile = existingProfile;
  if (!profile) {
    profile = new ReadinessProfile({
      userId,
      candidateType: "fresher",
      targetRole: "Full-Stack Developer",
      skillsAssessment: [],
      scoringRules: DEFAULT_SCORING_RULES,
    });
  }

  return {
    resumeAnalysis: user?.latestResumeAnalysis?.analyzedAt
      ? user.latestResumeAnalysis
      : null,
    interviews,
    profile,
  };
}

function appendSnapshot(profile, evaluation, interviewsCount) {
  const topRec =
    evaluation.roadmap?.technologies?.[0]?.name ||
    evaluation.roadmap?.interviewTopics?.[0]?.topic ||
    evaluation.category;

  profile.history.push({
    overallScore: evaluation.overallScore,
    category: evaluation.category,
    componentScores: evaluation.componentScores,
    interviewsCount,
    weakTechnicalAreas: evaluation.weakTechnicalAreas,
    communicationGaps: evaluation.communicationGaps,
    missingIndustrySkills: evaluation.missingIndustrySkills,
    topRecommendation: topRec,
    recordedAt: new Date(),
  });

  if (profile.history.length > 30) {
    profile.history = profile.history.slice(-30);
  }
}

// ── GET /api/readiness ────────────────────────────────────
const getReadiness = async (req, res) => {
  try {
    const { resumeAnalysis, interviews, profile } = await loadUserContext(
      req.userId
    );

    const lastSnapshot = profile.history[profile.history.length - 1];
    const hasNewInterviews =
      !lastSnapshot || lastSnapshot.interviewsCount !== interviews.length;
    const hasNewResume =
      resumeAnalysis?.analyzedAt &&
      (!profile.latestEvaluation?.evaluatedAt ||
        new Date(resumeAnalysis.analyzedAt) >
          new Date(profile.latestEvaluation.evaluatedAt));

    if (!profile.latestEvaluation?.evaluatedAt || hasNewInterviews || hasNewResume) {
      const evaluation = await evaluatePlacementReadiness({
        interviews,
        resumeAnalysis,
        skillsAssessment: profile.skillsAssessment,
        candidateType: profile.candidateType,
        targetRole: profile.targetRole,
        scoringRules: profile.scoringRules,
      });

      profile.latestEvaluation = evaluation;
      profile.scoringRules = evaluation.scoringRules;
      profile.updatedAt = new Date();
      appendSnapshot(profile, evaluation, interviews.length);
      await profile.save();
    }

    res.json({
      profile,
      resumeAnalyzed: Boolean(resumeAnalysis),
      interviewsCount: interviews.length,
      availableRoles: Object.keys(ROLE_BENCHMARKS),
    });
  } catch (err) {
    console.error("getReadiness error:", err);
    res
      .status(500)
      .json({ message: "Failed to load placement readiness", error: err.message });
  }
};

// ── POST /api/readiness/evaluate ──────────────────────────
const evaluateReadiness = async (req, res) => {
  try {
    const {
      candidateType,
      targetRole,
      skillsAssessment,
      scoringRules,
    } = req.body;

    const { resumeAnalysis, interviews, profile } = await loadUserContext(
      req.userId
    );

    if (["fresher", "internship", "experienced"].includes(candidateType)) {
      profile.candidateType = candidateType;
    }
    if (targetRole && typeof targetRole === "string") {
      profile.targetRole = targetRole;
    }
    if (Array.isArray(skillsAssessment)) {
      profile.skillsAssessment = skillsAssessment
        .filter((s) => s && s.name)
        .map((s) => ({
          name: String(s.name).trim(),
          proficiency: Math.max(1, Math.min(5, Number(s.proficiency) || 3)),
        }));
    }
    if (scoringRules && typeof scoringRules === "object") {
      profile.scoringRules = normalizeScoringRules(scoringRules);
    }

    const evaluation = await evaluatePlacementReadiness({
      interviews,
      resumeAnalysis,
      skillsAssessment: profile.skillsAssessment,
      candidateType: profile.candidateType,
      targetRole: profile.targetRole,
      scoringRules: profile.scoringRules,
    });

    profile.latestEvaluation = evaluation;
    profile.scoringRules = evaluation.scoringRules;
    profile.updatedAt = new Date();
    appendSnapshot(profile, evaluation, interviews.length);
    await profile.save();

    res.json({
      profile,
      resumeAnalyzed: Boolean(resumeAnalysis),
      interviewsCount: interviews.length,
      availableRoles: Object.keys(ROLE_BENCHMARKS),
    });
  } catch (err) {
    console.error("evaluateReadiness error:", err);
    res
      .status(500)
      .json({ message: "Failed to evaluate placement readiness", error: err.message });
  }
};

module.exports = { getReadiness, evaluateReadiness };
