const mongoose = require("mongoose");
const User = require("../models/user.js");
const { Challenge, ChallengeAttempt, ArenaStats } = require("../models/arena.js");
const {
  CATEGORIES,
  CATEGORY_KEY_MAP,
  RANK_TIERS,
  BADGE_DEFINITIONS,
  getPeriodInfo,
  getRankForPoints,
  getNextRankInfo,
  updateStreak,
  evaluateNewBadges,
  generateChallengeContent,
  evaluateChallengeAnswer,
} = require("../services/arenaEngine.js");

async function ensureActiveChallenges() {
  const { dailyKey, dailyExpiresAt, weeklyKey, weeklyExpiresAt } =
    getPeriodInfo();

  const existing = await Challenge.find({
    $or: [
      { cadence: "daily", periodKey: dailyKey },
      { cadence: "weekly", periodKey: weeklyKey },
    ],
  });

  const existingSet = new Set(
    existing.map((c) => `${c.cadence}:${c.periodKey}:${c.category}`)
  );

  const missingSpecs = [];
  for (const category of CATEGORIES) {
    if (!existingSet.has(`daily:${dailyKey}:${category}`)) {
      missingSpecs.push({
        cadence: "daily",
        periodKey: dailyKey,
        category,
        expiresAt: dailyExpiresAt,
      });
    }
    if (!existingSet.has(`weekly:${weeklyKey}:${category}`)) {
      missingSpecs.push({
        cadence: "weekly",
        periodKey: weeklyKey,
        category,
        expiresAt: weeklyExpiresAt,
      });
    }
  }

  if (missingSpecs.length > 0) {
    const created = await Promise.all(
      missingSpecs.map(async (spec) => {
        const content = await generateChallengeContent(spec);
        try {
          return await Challenge.create({
            ...content,
            cadence: spec.cadence,
            periodKey: spec.periodKey,
            category: spec.category,
            expiresAt: spec.expiresAt,
          });
        } catch (err) {
          if (err.code === 11000) {
            return await Challenge.findOne({
              cadence: spec.cadence,
              periodKey: spec.periodKey,
              category: spec.category,
            });
          }
          throw err;
        }
      })
    );
    existing.push(...created.filter(Boolean));
  }

  return { challenges: existing, dailyKey, weeklyKey, dailyExpiresAt, weeklyExpiresAt };
}

async function getUserLeaderboardPosition(userId, userPoints) {
  const higherCount = await ArenaStats.countDocuments({
    totalPoints: { $gt: userPoints },
  });
  const totalParticipants = await ArenaStats.countDocuments({});
  return {
    rankPosition: higherCount + 1,
    totalParticipants: Math.max(totalParticipants, 1),
  };
}

// ── GET /api/arena/challenges ─────────────────────────────
const getChallenges = async (req, res) => {
  try {
    const { challenges, dailyKey, weeklyKey, dailyExpiresAt, weeklyExpiresAt } =
      await ensureActiveChallenges();

    const challengeIds = challenges.map((c) => c._id);

    const [userAttempts, participantAgg] = await Promise.all([
      ChallengeAttempt.find({
        userId: req.userId,
        challengeId: { $in: challengeIds },
      }),
      ChallengeAttempt.aggregate([
        { $match: { challengeId: { $in: challengeIds } } },
        {
          $group: {
            _id: "$challengeId",
            count: { $sum: 1 },
            avgScore: { $avg: "$score" },
          },
        },
      ]),
    ]);

    const attemptMap = new Map(
      userAttempts.map((a) => [String(a.challengeId), a])
    );
    const statsMap = new Map(
      participantAgg.map((row) => [
        String(row._id),
        { count: row.count, avgScore: Math.round(row.avgScore || 0) },
      ])
    );

    const enriched = challenges
      .map((c) => {
        const meta = statsMap.get(String(c._id)) || { count: 0, avgScore: 0 };
        const attempt = attemptMap.get(String(c._id)) || null;
        return {
          ...c.toObject(),
          participantCount: meta.count,
          avgPeerScore: meta.avgScore,
          userAttempt: attempt
            ? {
                score: attempt.score,
                pointsEarned: attempt.pointsEarned,
                streakBonus: attempt.streakBonus,
                feedback: attempt.feedback,
                strengths: attempt.strengths,
                improvements: attempt.improvements,
                completedAt: attempt.completedAt,
              }
            : null,
        };
      })
      .sort((a, b) => {
        if (a.cadence !== b.cadence) return a.cadence === "daily" ? -1 : 1;
        return CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category);
      });

    res.json({
      challenges: enriched,
      periodInfo: { dailyKey, weeklyKey, dailyExpiresAt, weeklyExpiresAt },
      categories: CATEGORIES,
    });
  } catch (err) {
    console.error("getChallenges error:", err);
    res
      .status(500)
      .json({ message: "Failed to load arena challenges", error: err.message });
  }
};

// ── POST /api/arena/challenges/:id/submit ─────────────────
const submitChallenge = async (req, res) => {
  try {
    const { id } = req.params;
    const { answer = "" } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid challenge ID" });
    }
    if (!answer.trim() || answer.trim().length < 10) {
      return res
        .status(400)
        .json({ message: "Please write a more detailed response (at least 10 characters)." });
    }

    const challenge = await Challenge.findById(id);
    if (!challenge) {
      return res.status(404).json({ message: "Challenge not found" });
    }

    const existingAttempt = await ChallengeAttempt.findOne({
      userId: req.userId,
      challengeId: challenge._id,
    });
    if (existingAttempt) {
      return res.status(409).json({
        message: "You have already completed this challenge.",
        attempt: existingAttempt,
      });
    }

    const evaluation = await evaluateChallengeAnswer({
      challenge,
      answer: answer.trim(),
    });

    const { dailyKey } = getPeriodInfo();
    let stats = await ArenaStats.findOne({ userId: req.userId });
    if (!stats) {
      stats = new ArenaStats({ userId: req.userId });
    }

    const streakInfo = updateStreak(
      stats.currentStreak,
      stats.longestStreak,
      stats.lastCompletedDate,
      dailyKey
    );

    const basePoints = Math.round((evaluation.score / 100) * challenge.maxPoints);
    const streakBonus = Math.min(25, Math.max(0, (streakInfo.currentStreak - 1) * 5));
    const pointsEarned = basePoints + streakBonus;

    const attempt = await ChallengeAttempt.create({
      userId: req.userId,
      challengeId: challenge._id,
      periodKey: challenge.periodKey,
      cadence: challenge.cadence,
      category: challenge.category,
      answer: answer.trim(),
      score: evaluation.score,
      pointsEarned,
      streakBonus,
      feedback: evaluation.feedback,
      strengths: evaluation.strengths,
      improvements: evaluation.improvements,
    });

    // Update ArenaStats
    stats.totalPoints += pointsEarned;
    stats.challengesCompleted += 1;
    stats.totalScoreSum += evaluation.score;
    stats.averageScore = Math.round(
      stats.totalScoreSum / stats.challengesCompleted
    );
    stats.bestScore = Math.max(stats.bestScore || 0, evaluation.score);
    if (challenge.cadence === "weekly") {
      stats.weeklyCompleted = (stats.weeklyCompleted || 0) + 1;
    }
    stats.currentStreak = streakInfo.currentStreak;
    stats.longestStreak = streakInfo.longestStreak;
    stats.lastCompletedDate = streakInfo.lastCompletedDate;

    const catKey = CATEGORY_KEY_MAP[challenge.category];
    if (catKey && stats.categoryStats?.[catKey]) {
      stats.categoryStats[catKey].completed += 1;
      stats.categoryStats[catKey].totalScore += evaluation.score;
    }

    const newRankTier = getRankForPoints(stats.totalPoints);
    stats.rank = newRankTier.name;

    const newlyEarnedBadges = evaluateNewBadges(stats);
    if (newlyEarnedBadges.length > 0) {
      stats.badges.push(...newlyEarnedBadges);
    }

    stats.updatedAt = new Date();
    await stats.save();

    const { rankPosition, totalParticipants } = await getUserLeaderboardPosition(
      req.userId,
      stats.totalPoints
    );

    stats.rankHistory.push({
      rank: stats.rank,
      position: rankPosition,
      totalPoints: stats.totalPoints,
      challengeTitle: challenge.title,
      score: evaluation.score,
      recordedAt: new Date(),
    });
    if (stats.rankHistory.length > 30) {
      stats.rankHistory = stats.rankHistory.slice(-30);
    }
    await stats.save();

    res.status(201).json({
      attempt,
      stats,
      rankTier: newRankTier,
      nextRank: getNextRankInfo(stats.totalPoints),
      rankPosition,
      totalParticipants,
      newlyEarnedBadges,
    });
  } catch (err) {
    console.error("submitChallenge error:", err);
    res
      .status(500)
      .json({ message: "Failed to submit challenge", error: err.message });
  }
};

// ── GET /api/arena/leaderboard ────────────────────────────
const getLeaderboard = async (req, res) => {
  try {
    const scope = ["all", "daily", "weekly"].includes(req.query.scope)
      ? req.query.scope
      : "all";
    const category =
      req.query.category && CATEGORIES.includes(req.query.category)
        ? req.query.category
        : "All";

    const { dailyKey, weeklyKey } = getPeriodInfo();
    let rows = [];

    if (scope === "all" && category === "All") {
      const allStats = await ArenaStats.find({})
        .sort({ totalPoints: -1, averageScore: -1, currentStreak: -1 })
        .limit(50)
        .populate("userId", "name");

      rows = allStats.map((s, idx) => ({
        position: idx + 1,
        userId: String(s.userId?._id || s.userId),
        name: s.userId?.name || "Candidate",
        totalPoints: s.totalPoints,
        challengesCompleted: s.challengesCompleted,
        averageScore: s.averageScore,
        currentStreak: s.currentStreak,
        rank: s.rank,
        rankIcon: getRankForPoints(s.totalPoints).icon,
        badgesCount: s.badges?.length || 0,
        isCurrentUser: String(s.userId?._id || s.userId) === String(req.userId),
      }));
    } else {
      const match = {};
      if (scope === "daily") {
        match.cadence = "daily";
        match.periodKey = dailyKey;
      } else if (scope === "weekly") {
        match.cadence = "weekly";
        match.periodKey = weeklyKey;
      }
      if (category !== "All") {
        match.category = category;
      }

      const agg = await ChallengeAttempt.aggregate([
        { $match: match },
        {
          $group: {
            _id: "$userId",
            totalPoints: { $sum: "$pointsEarned" },
            challengesCompleted: { $sum: 1 },
            averageScore: { $avg: "$score" },
          },
        },
        { $sort: { totalPoints: -1, averageScore: -1 } },
        { $limit: 50 },
      ]);

      const userIds = agg.map((a) => a._id);
      const [users, statsDocs] = await Promise.all([
        User.find({ _id: { $in: userIds } }).select("name"),
        ArenaStats.find({ userId: { $in: userIds } }).select(
          "userId currentStreak rank badges totalPoints"
        ),
      ]);

      const userMap = new Map(users.map((u) => [String(u._id), u.name]));
      const statsMap = new Map(statsDocs.map((s) => [String(s.userId), s]));

      rows = agg.map((row, idx) => {
        const uid = String(row._id);
        const st = statsMap.get(uid);
        return {
          position: idx + 1,
          userId: uid,
          name: userMap.get(uid) || "Candidate",
          totalPoints: row.totalPoints,
          challengesCompleted: row.challengesCompleted,
          averageScore: Math.round(row.averageScore || 0),
          currentStreak: st?.currentStreak || 0,
          rank: st?.rank || "Rookie",
          rankIcon: getRankForPoints(st?.totalPoints || 0).icon,
          badgesCount: st?.badges?.length || 0,
          isCurrentUser: uid === String(req.userId),
        };
      });
    }

    const currentUserStanding =
      rows.find((r) => r.isCurrentUser) || null;

    res.json({
      leaderboard: rows,
      scope,
      category,
      currentUserStanding,
      totalPeers: rows.length,
    });
  } catch (err) {
    console.error("getLeaderboard error:", err);
    res
      .status(500)
      .json({ message: "Failed to load leaderboard", error: err.message });
  }
};

// ── GET /api/arena/stats ──────────────────────────────────
const getArenaStats = async (req, res) => {
  try {
    let stats = await ArenaStats.findOne({ userId: req.userId });
    if (!stats) {
      stats = new ArenaStats({ userId: req.userId });
    }

    const [{ rankPosition, totalParticipants }, recentAttempts] =
      await Promise.all([
        getUserLeaderboardPosition(req.userId, stats.totalPoints),
        ChallengeAttempt.find({ userId: req.userId })
          .sort({ completedAt: -1 })
          .limit(10)
          .populate("challengeId", "title category cadence difficulty maxPoints"),
      ]);

    const earnedIds = new Set((stats.badges || []).map((b) => b.id));
    const allBadges = BADGE_DEFINITIONS.map((b) => {
      const earned = (stats.badges || []).find((eb) => eb.id === b.id);
      return {
        id: b.id,
        name: b.name,
        icon: b.icon,
        description: b.description,
        unlocked: earnedIds.has(b.id),
        earnedAt: earned?.earnedAt || null,
      };
    });

    res.json({
      stats,
      rankTier: getRankForPoints(stats.totalPoints),
      nextRank: getNextRankInfo(stats.totalPoints),
      rankTiers: RANK_TIERS,
      rankPosition: stats.challengesCompleted > 0 ? rankPosition : null,
      totalParticipants,
      allBadges,
      recentAttempts,
    });
  } catch (err) {
    console.error("getArenaStats error:", err);
    res
      .status(500)
      .json({ message: "Failed to load arena stats", error: err.message });
  }
};

module.exports = {
  getChallenges,
  submitChallenge,
  getLeaderboard,
  getArenaStats,
};
