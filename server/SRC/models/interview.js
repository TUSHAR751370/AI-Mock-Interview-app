const mongoose = require("mongoose");

const MessageSchema = new mongoose.Schema({
  role: { type: String, enum: ["ai", "user"], required: true },
  content: { type: String, required: true },
  type: {
    type: String,
    enum: ["question", "feedback", "answer", "system"],
    default: "question",
  },
  difficulty: { type: String, enum: ["Easy", "Medium", "Hard"] },
  decision: { type: String, enum: ["increase", "decrease", "maintain"] },
  isSkipped: { type: Boolean, default: false },
  isRepeated: { type: Boolean, default: false },
  timestamp: { type: Date, default: Date.now },
});

const ProgressionStepSchema = new mongoose.Schema({
  questionNumber: { type: Number, required: true },
  question: { type: String, required: true },
  answer: { type: String, default: "" },
  topic: { type: String, default: "General" },
  difficulty: {
    type: String,
    enum: ["Easy", "Medium", "Hard"],
    default: "Medium",
  },
  nextDifficulty: {
    type: String,
    enum: ["Easy", "Medium", "Hard"],
    default: "Medium",
  },
  decision: {
    type: String,
    enum: ["increase", "decrease", "maintain"],
    default: "maintain",
  },
  decisionReason: { type: String, default: "" },
  quality: {
    type: String,
    enum: ["strong", "average", "weak", "skipped", "repeated"],
    default: "average",
  },
  score: { type: Number, default: 0 },
  technicalAccuracy: { type: Number, default: 0 },
  clarity: { type: Number, default: 0 },
  depth: { type: Number, default: 0 },
  feedback: { type: String, default: "" },
  isSkipped: { type: Boolean, default: false },
  isRepeated: { type: Boolean, default: false },
  timestamp: { type: Date, default: Date.now },
});

const InterviewSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  domain: { type: String, required: true },
  company: { type: String, default: "standard" },
  companyName: { type: String, default: "Standard Interview" },
  companyType: { type: String, default: "General" },
  currentDifficulty: {
    type: String,
    enum: ["Easy", "Medium", "Hard"],
    default: "Medium",
  },
  totalQuestions: { type: Number, default: 5 },
  askedQuestions: { type: [String], default: [] },
  score: { type: Number, default: 0 },
  duration: { type: Number, default: 0 }, // minutes
  questionsAnswered: { type: Number, default: 0 },
  messages: [MessageSchema],
  progression: [ProgressionStepSchema],
  feedback: { type: String, default: "" },
  mentorFeedback: [
    {
      mentorId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
      mentorName: { type: String, default: "Mentor" },
      comment: { type: String, required: true },
      rating: { type: Number, min: 1, max: 5, default: 4 },
      createdAt: { type: Date, default: Date.now },
    },
  ],
  finalReport: {
    overallScore: { type: Number, default: 0 },
    startingDifficulty: { type: String, default: "Medium" },
    endingDifficulty: { type: String, default: "Medium" },
    peakDifficulty: { type: String, default: "Medium" },
    summary: { type: String, default: "" },
    strengths: { type: [String], default: [] },
    weaknesses: { type: [String], default: [] },
    recommendations: { type: [String], default: [] },
    breakdown: {
      technicalAccuracy: { type: Number, default: 0 },
      communicationClarity: { type: Number, default: 0 },
      problemSolvingDepth: { type: Number, default: 0 },
    },
    skippedCount: { type: Number, default: 0 },
    repeatedCount: { type: Number, default: 0 },
    companyEvaluation: {
      companyId: { type: String, default: "standard" },
      companyName: { type: String, default: "Standard Interview" },
      companyType: { type: String, default: "General" },
      expectedBar: { type: Number, default: 70 },
      meetsStandard: { type: Boolean, default: false },
      verdict: { type: String, default: "" },
      gapFromBar: { type: Number, default: 0 },
      companyFeedback: { type: String, default: "" },
      criteriaBreakdown: [
        {
          name: String,
          weight: Number,
          score: Number,
          status: String,
        },
      ],
    },
  },
  isComplete: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.models.Interview || mongoose.model("Interview", InterviewSchema);
