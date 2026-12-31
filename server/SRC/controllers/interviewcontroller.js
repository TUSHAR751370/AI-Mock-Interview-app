const Interview = require("../models/interview.js");
const {
  getCompanyProfile,
  listCompanyProfiles,
} = require("../config/companyProfiles.js");
const { getSystemSettings } = require("../middleware/settings.js");
const {
  DIFFICULTY_LEVELS,
  adjustDifficulty,
  isSkipResponse,
  detectRepeatedAnswer,
  generateInitialQuestion,
  evaluateAnswer,
  generateAdaptiveNextQuestion,
  generateFinalReport,
} = require("../services/adaptiveEngine.js");

const DEFAULT_TOTAL_QUESTIONS = 5;

// ── List Company Profiles ─────────────────────────────────
const getCompanies = async (req, res) => {
  try {
    res.json({ companies: listCompanyProfiles() });
  } catch (err) {
    res
      .status(500)
      .json({ message: "Failed to fetch company profiles", error: err.message });
  }
};

// ── Start Interview ───────────────────────────────────────
const startInterview = async (req, res) => {
  try {
    const {
      domain = "General",
      company = "standard",
      initialDifficulty,
      totalQuestions,
    } = req.body;

    if (!domain) return res.status(400).json({ message: "Domain is required" });

    const sysSettings = await getSystemSettings();
    const companyProfile = getCompanyProfile(company);
    const difficulty = DIFFICULTY_LEVELS.includes(initialDifficulty)
      ? initialDifficulty
      : companyProfile.defaultDifficulty || "Medium";
    const fallbackTotal =
      sysSettings.defaultInterviewQuestions || DEFAULT_TOTAL_QUESTIONS;
    const total = Math.max(
      3,
      Math.min(10, Number(totalQuestions) || fallbackTotal)
    );

    const firstQuestion = await generateInitialQuestion({
      domain,
      difficulty,
      companyProfile,
    });

    const interview = await Interview.create({
      userId: req.userId,
      domain,
      company: companyProfile.id,
      companyName: companyProfile.name,
      companyType: companyProfile.type,
      currentDifficulty: difficulty,
      totalQuestions: total,
      askedQuestions: [firstQuestion],
      messages: [
        {
          role: "ai",
          content: firstQuestion,
          type: "question",
          difficulty,
        },
      ],
    });

    res.status(201).json({
      sessionId: interview._id,
      question: firstQuestion,
      difficulty,
      totalQuestions: total,
      company: {
        id: companyProfile.id,
        name: companyProfile.name,
        shortName: companyProfile.shortName,
        type: companyProfile.type,
        icon: companyProfile.icon,
        expectedBar: companyProfile.expectedBar,
        tagline: companyProfile.tagline,
      },
    });
  } catch (err) {
    console.error("startInterview error:", err);
    res
      .status(500)
      .json({ message: "Failed to start interview", error: err.message });
  }
};

// ── Submit Answer (Adaptive) ──────────────────────────────
const submitAnswer = async (req, res) => {
  try {
    const { sessionId, answer = "", isSkipped: skipFlag = false } = req.body;

    if (!sessionId) {
      return res.status(400).json({ message: "Missing sessionId" });
    }

    const interview = await Interview.findOne({
      _id: sessionId,
      userId: req.userId,
    });
    if (!interview) {
      return res.status(404).json({ message: "Session not found" });
    }

    if (interview.isComplete) {
      return res.json({
        feedback: interview.feedback,
        score: interview.score,
        isComplete: true,
        progression: interview.progression,
        finalReport: interview.finalReport,
      });
    }

    const domain = interview.domain || "General";
    const companyProfile = getCompanyProfile(interview.company || "standard");
    const currentDifficulty = interview.currentDifficulty || "Medium";
    const totalQuestions = interview.totalQuestions || DEFAULT_TOTAL_QUESTIONS;
    const questionNumber = interview.progression.length + 1;

    const lastQuestion =
      interview.askedQuestions[interview.askedQuestions.length - 1] ||
      [...interview.messages]
        .reverse()
        .find((m) => m.role === "ai" && m.type === "question")?.content ||
      `Tell me about your experience with ${domain}.`;

    const previousUserAnswers = interview.messages
      .filter((m) => m.role === "user" && !m.isSkipped)
      .map((m) => m.content);

    const skipped = isSkipResponse(answer, Boolean(skipFlag));
    const repeated = !skipped && detectRepeatedAnswer(answer, previousUserAnswers);

    let evaluation;
    if (skipped) {
      evaluation = {
        quality: "skipped",
        score: 0,
        technicalAccuracy: 0,
        clarity: 0,
        depth: 0,
        topic: "Skipped",
        feedback:
          "Question skipped. No problem — let's switch to a more foundational question to keep momentum going.",
        decision: "decrease",
        decisionReason: "Candidate skipped the question; stepping down difficulty.",
        followUpFocus: "foundational concepts",
      };
    } else if (repeated) {
      evaluation = {
        quality: "repeated",
        score: 20,
        technicalAccuracy: 20,
        clarity: 30,
        depth: 10,
        topic: "Repeated Answer",
        feedback:
          "It looks like you repeated an earlier answer. Try providing fresh, question-specific details—let's move to a new concept.",
        decision: "decrease",
        decisionReason:
          "Repeated answer detected; lowering difficulty and switching topic.",
        followUpFocus: "a different core concept",
      };
    } else {
      evaluation = await evaluateAnswer({
        domain,
        question: lastQuestion,
        answer,
        difficulty: currentDifficulty,
        conversationHistory: interview.messages,
        companyProfile,
      });
    }

    const nextDifficulty = adjustDifficulty(currentDifficulty, evaluation.decision);
    const displayAnswer = skipped ? "[Skipped Question]" : answer.trim();

    interview.messages.push({
      role: "user",
      content: displayAnswer,
      type: "answer",
      difficulty: currentDifficulty,
      isSkipped: skipped,
      isRepeated: repeated,
      timestamp: new Date(),
    });

    interview.messages.push({
      role: "ai",
      content: evaluation.feedback,
      type: "feedback",
      difficulty: currentDifficulty,
      decision: evaluation.decision,
      isSkipped: skipped,
      isRepeated: repeated,
      timestamp: new Date(),
    });

    interview.progression.push({
      questionNumber,
      question: lastQuestion,
      answer: displayAnswer,
      topic: evaluation.topic,
      difficulty: currentDifficulty,
      nextDifficulty,
      decision: evaluation.decision,
      decisionReason: evaluation.decisionReason,
      quality: evaluation.quality,
      score: evaluation.score,
      technicalAccuracy: evaluation.technicalAccuracy,
      clarity: evaluation.clarity,
      depth: evaluation.depth,
      feedback: evaluation.feedback,
      isSkipped: skipped,
      isRepeated: repeated,
      timestamp: new Date(),
    });

    interview.currentDifficulty = nextDifficulty;
    interview.questionsAnswered = interview.progression.length;

    const isComplete = interview.questionsAnswered >= totalQuestions;

    if (isComplete) {
      const finalReport = await generateFinalReport({
        domain,
        progression: interview.progression,
        companyProfile,
      });

      interview.score = finalReport.overallScore;
      interview.finalReport = finalReport;
      interview.feedback = finalReport.summary;
      interview.isComplete = true;
      interview.duration = Math.max(
        1,
        Math.round((Date.now() - interview.createdAt.getTime()) / 60000)
      );

      await interview.save();

      return res.json({
        feedback: evaluation.feedback,
        score: finalReport.overallScore,
        answerScore: evaluation.score,
        difficulty: currentDifficulty,
        nextDifficulty,
        decision: evaluation.decision,
        decisionReason: evaluation.decisionReason,
        topic: evaluation.topic,
        isSkipped: skipped,
        isRepeated: repeated,
        isComplete: true,
        progression: interview.progression,
        finalReport,
      });
    }

    const nextQuestion = await generateAdaptiveNextQuestion({
      domain,
      targetDifficulty: nextDifficulty,
      decision: evaluation.decision,
      lastQuestion,
      lastAnswer: displayAnswer,
      followUpFocus: evaluation.followUpFocus,
      askedQuestions: interview.askedQuestions,
      conversationHistory: interview.messages,
      isSkipped: skipped,
      isRepeated: repeated,
      companyProfile,
    });

    interview.askedQuestions.push(nextQuestion);
    interview.messages.push({
      role: "ai",
      content: nextQuestion,
      type: "question",
      difficulty: nextDifficulty,
      timestamp: new Date(),
    });

    await interview.save();

    return res.json({
      feedback: evaluation.feedback,
      nextQuestion,
      answerScore: evaluation.score,
      difficulty: currentDifficulty,
      nextDifficulty,
      decision: evaluation.decision,
      decisionReason: evaluation.decisionReason,
      topic: evaluation.topic,
      isSkipped: skipped,
      isRepeated: repeated,
      questionsAnswered: interview.questionsAnswered,
      totalQuestions,
      isComplete: false,
    });
  } catch (err) {
    console.error("submitAnswer error:", err);
    res
      .status(500)
      .json({ message: "Internal server error", error: err.message });
  }
};

// ── Get All Completed Interviews ──────────────────────────
const getInterviews = async (req, res) => {
  try {
    const interviews = await Interview.find({
      userId: req.userId,
      isComplete: true,
    })
      .select(
        "domain company companyName companyType score duration questionsAnswered createdAt finalReport mentorFeedback"
      )
      .sort({ createdAt: -1 });

    const mapped = interviews.map((i) => ({
      id: i._id,
      topic: i.domain,
      company: i.company || "standard",
      companyName: i.companyName || "Standard Interview",
      companyType: i.companyType || "General",
      score: i.score,
      duration: i.duration,
      date: i.createdAt,
      peakDifficulty: i.finalReport?.peakDifficulty || "Medium",
      meetsStandard: i.finalReport?.companyEvaluation?.meetsStandard ?? null,
      verdict: i.finalReport?.companyEvaluation?.verdict || "",
      mentorFeedbackCount: i.mentorFeedback?.length || 0,
    }));

    res.json({ interviews: mapped });
  } catch (err) {
    res
      .status(500)
      .json({ message: "Failed to fetch interviews", error: err.message });
  }
};

// ── Get Single Interview ──────────────────────────────────
const getInterview = async (req, res) => {
  try {
    const interview = await Interview.findOne({
      _id: req.params.id,
      userId: req.userId,
    });
    if (!interview)
      return res.status(404).json({ message: "Interview not found" });
    res.json({ interview });
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
};

module.exports = {
  getCompanies,
  startInterview,
  submitAnswer,
  getInterviews,
  getInterview,
};
