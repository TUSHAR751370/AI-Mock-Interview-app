const mongoose = require("mongoose");

const ChallengeSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  description: { type: String, default: "" },
  cadence: { type: String, enum: ["daily", "weekly"], required: true },
  periodKey: { type: String, required: true },
  category: {
    type: String,
    enum: ["HR", "Technical", "Aptitude", "Domain-Specific"],
    required: true,
  },
  domain: { type: String, default: "General" },
  difficulty: {
    type: String,
    enum: ["Easy", "Medium", "Hard"],
    default: "Medium",
  },
  prompt: { type: String, required: true },
  evaluationFocus: { type: [String], default: [] },
  maxPoints: { type: Number, default: 100 },
  createdAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true },
});

ChallengeSchema.index(
  { periodKey: 1, cadence: 1, category: 1 },
  { unique: true }
);

const ChallengeAttemptSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  challengeId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Challenge",
    required: true,
  },
  periodKey: { type: String, required: true },
  cadence: { type: String, enum: ["daily", "weekly"], required: true },
  category: {
    type: String,
    enum: ["HR", "Technical", "Aptitude", "Domain-Specific"],
    required: true,
  },
  answer: { type: String, required: true },
  score: { type: Number, min: 0, max: 100, required: true },
  pointsEarned: { type: Number, required: true },
  streakBonus: { type: Number, default: 0 },
  feedback: { type: String, default: "" },
  strengths: { type: [String], default: [] },
  improvements: { type: [String], default: [] },
  completedAt: { type: Date, default: Date.now },
});

ChallengeAttemptSchema.index({ userId: 1, challengeId: 1 }, { unique: true });

const EarnedBadgeSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    icon: { type: String, required: true },
    description: { type: String, default: "" },
    earnedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const RankHistorySchema = new mongoose.Schema(
  {
    rank: { type: String, required: true },
    position: { type: Number, required: true },
    totalPoints: { type: Number, required: true },
    challengeTitle: { type: String, default: "" },
    score: { type: Number, default: 0 },
    recordedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const ArenaStatsSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    unique: true,
  },
  totalPoints: { type: Number, default: 0 },
  challengesCompleted: { type: Number, default: 0 },
  totalScoreSum: { type: Number, default: 0 },
  averageScore: { type: Number, default: 0 },
  bestScore: { type: Number, default: 0 },
  weeklyCompleted: { type: Number, default: 0 },
  currentStreak: { type: Number, default: 0 },
  longestStreak: { type: Number, default: 0 },
  lastCompletedDate: { type: String, default: "" },
  rank: { type: String, default: "Rookie" },
  badges: { type: [EarnedBadgeSchema], default: [] },
  categoryStats: {
    HR: {
      completed: { type: Number, default: 0 },
      totalScore: { type: Number, default: 0 },
    },
    Technical: {
      completed: { type: Number, default: 0 },
      totalScore: { type: Number, default: 0 },
    },
    Aptitude: {
      completed: { type: Number, default: 0 },
      totalScore: { type: Number, default: 0 },
    },
    DomainSpecific: {
      completed: { type: Number, default: 0 },
      totalScore: { type: Number, default: 0 },
    },
  },
  rankHistory: { type: [RankHistorySchema], default: [] },
  updatedAt: { type: Date, default: Date.now },
});

const Challenge =
  mongoose.models.Challenge || mongoose.model("Challenge", ChallengeSchema);
const ChallengeAttempt =
  mongoose.models.ChallengeAttempt ||
  mongoose.model("ChallengeAttempt", ChallengeAttemptSchema);
const ArenaStats =
  mongoose.models.ArenaStats || mongoose.model("ArenaStats", ArenaStatsSchema);

module.exports = { Challenge, ChallengeAttempt, ArenaStats };
