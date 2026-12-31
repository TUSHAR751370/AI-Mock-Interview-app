const Groq = require("groq-sdk");

const GROQ_MODELS = [
  "openai/gpt-oss-120b",
  "openai/gpt-oss-20b",
  "qwen/qwen3.8-27b",
  "llama-3.3-70b-versatile",
];

const CATEGORIES = ["HR", "Technical", "Aptitude", "Domain-Specific"];

const CATEGORY_KEY_MAP = {
  HR: "HR",
  Technical: "Technical",
  Aptitude: "Aptitude",
  "Domain-Specific": "DomainSpecific",
};

const RANK_TIERS = [
  { name: "Rookie", minPoints: 0, icon: "🌱" },
  { name: "Contender", minPoints: 150, icon: "⚡" },
  { name: "Challenger", minPoints: 400, icon: "🔥" },
  { name: "Pro", minPoints: 750, icon: "💎" },
  { name: "Elite", minPoints: 1200, icon: "👑" },
  { name: "Grandmaster", minPoints: 1800, icon: "🏆" },
];

const BADGE_DEFINITIONS = [
  {
    id: "first_challenge",
    name: "First Step",
    icon: "🎯",
    description: "Completed your first arena challenge",
    check: (s) => s.challengesCompleted >= 1,
  },
  {
    id: "streak_3",
    name: "3-Day Streak",
    icon: "🔥",
    description: "Completed challenges 3 days in a row",
    check: (s) => s.longestStreak >= 3,
  },
  {
    id: "streak_7",
    name: "Unstoppable",
    icon: "⚡",
    description: "Reached a 7-day challenge streak",
    check: (s) => s.longestStreak >= 7,
  },
  {
    id: "high_scorer",
    name: "Sharp Shooter",
    icon: "🌟",
    description: "Scored 90+ on a challenge",
    check: (s) => s.bestScore >= 90,
  },
  {
    id: "all_rounder",
    name: "All-Rounder",
    icon: "🧩",
    description: "Completed at least 1 challenge in every category",
    check: (s) =>
      (s.categoryStats?.HR?.completed || 0) >= 1 &&
      (s.categoryStats?.Technical?.completed || 0) >= 1 &&
      (s.categoryStats?.Aptitude?.completed || 0) >= 1 &&
      (s.categoryStats?.DomainSpecific?.completed || 0) >= 1,
  },
  {
    id: "weekly_warrior",
    name: "Weekly Warrior",
    icon: "🛡️",
    description: "Completed a weekly arena challenge",
    check: (s) => (s.weeklyCompleted || 0) >= 1,
  },
  {
    id: "veteran_5",
    name: "Arena Regular",
    icon: "🏅",
    description: "Completed 5 or more challenges",
    check: (s) => s.challengesCompleted >= 5,
  },
  {
    id: "rank_challenger",
    name: "Rising Star",
    icon: "🚀",
    description: "Unlocked the Challenger rank (400+ pts)",
    check: (s) => s.totalPoints >= 400,
  },
];

const FALLBACK_CHALLENGES = {
  HR: {
    daily: {
      title: "Conflict Resolution Under Deadlines",
      description: "Behavioral scenario testing collaboration and composure.",
      domain: "General",
      difficulty: "Medium",
      prompt:
        "Tell me about a time you strongly disagreed with a teammate or manager on an approach while facing a tight deadline. How did you handle it, and what was the outcome?",
      evaluationFocus: [
        "STAR structure (Situation, Task, Action, Result)",
        "Empathy and constructive communication",
        "Measurable outcome and takeaway",
      ],
    },
    weekly: {
      title: "Ownership Through Ambiguity",
      description: "Leadership and adaptability under unclear requirements.",
      domain: "General",
      difficulty: "Hard",
      prompt:
        "Describe a high-stakes project or task where requirements were ambiguous or changed midway. How did you prioritize, align stakeholders, and ensure successful delivery?",
      evaluationFocus: [
        "Proactive ownership and stakeholder alignment",
        "Decision-making framework under uncertainty",
        "Reflection and lessons learned",
      ],
    },
  },
  Technical: {
    daily: {
      title: "Debugging a Slow Production API",
      description: "Practical backend performance diagnosis challenge.",
      domain: "System Design",
      difficulty: "Medium",
      prompt:
        "A REST endpoint that normally responds in 120ms suddenly spikes to 4 seconds during peak traffic. Walk through your step-by-step approach to diagnose the root cause and fix it safely.",
      evaluationFocus: [
        "Systematic investigation (logs, metrics, DB queries, tracing)",
        "Identification of common bottlenecks (N+1, locks, memory, external calls)",
        "Safe rollout and prevention",
      ],
    },
    weekly: {
      title: "Design a Rate Limiter at Scale",
      description: "High-level distributed systems architecture challenge.",
      domain: "System Design",
      difficulty: "Hard",
      prompt:
        "Design a distributed rate limiter for an API gateway handling 100,000 requests per second across multiple regions. Cover algorithms, storage, race conditions, and graceful degradation.",
      evaluationFocus: [
        "Algorithm choice (Token Bucket / Sliding Window)",
        "Distributed consistency and Redis/atomic operations",
        "Failure handling and latency trade-offs",
      ],
    },
  },
  Aptitude: {
    daily: {
      title: "Log & Bottleneck Estimation",
      description: "Analytical reasoning and back-of-the-envelope math.",
      domain: "General",
      difficulty: "Easy",
      prompt:
        "An app serves 50,000 daily active users, each making an average of 20 API calls per day, and each log entry is 500 bytes. Estimate the total daily log storage needed and how much storage 30 days of logs require (assume no compression). Show your reasoning.",
      evaluationFocus: [
        "Accurate arithmetic and unit conversion",
        "Clear step-by-step breakdown",
        "Sanity checks and assumptions",
      ],
    },
    weekly: {
      title: "Probability & Load Distribution Puzzle",
      description: "Quantitative logic and problem decomposition.",
      domain: "General",
      difficulty: "Medium",
      prompt:
        "Three microservices handle requests in sequence, with individual uptime probabilities of 99%, 98%, and 95%. Calculate the overall system uptime if all three are required for a request to succeed, and explain how adding a redundant instance of the weakest service changes reliability.",
      evaluationFocus: [
        "Correct compound probability calculation",
        "Parallel redundancy formula (1 - (1 - p)^2)",
        "Clear business/engineering interpretation",
      ],
    },
  },
  "Domain-Specific": {
    daily: {
      title: "React Re-Render Optimization",
      description: "Frontend architecture and rendering performance round.",
      domain: "React",
      difficulty: "Medium",
      prompt:
        "A dashboard page with 20 widgets lags whenever a single filter dropdown changes. Explain how you would identify unnecessary re-renders in React and the specific techniques you would apply to fix it without over-optimizing.",
      evaluationFocus: [
        "Profiling tools (React DevTools Profiler)",
        "State colocation and component composition",
        "Targeted use of memo, useMemo, and useCallback",
      ],
    },
    weekly: {
      title: "Full-Stack Auth & Session Security",
      description: "End-to-end architecture for modern web security.",
      domain: "JavaScript/Node.js",
      difficulty: "Hard",
      prompt:
        "You are designing authentication for a multi-tenant web application using React and Node.js. Compare JWT in localStorage vs. HttpOnly cookies with refresh token rotation, and explain how you would defend against XSS and CSRF.",
      evaluationFocus: [
        "Clear security trade-off comparison",
        "Refresh token rotation and revocation strategy",
        "Practical XSS and CSRF mitigations",
      ],
    },
  },
};

function getGroqClient() {
  const apiKey = process.env.GROQ_API_KEY || process.env.GROK_API_KEY;
  if (!apiKey) {
    throw new Error("GROQ_API_KEY is not configured");
  }
  return new Groq({ apiKey });
}

async function callGroqWithFallback(messages, options = {}) {
  const groq = getGroqClient();
  let lastErr = null;
  for (const model of GROQ_MODELS) {
    try {
      const completion = await groq.chat.completions.create({
        model,
        messages,
        ...options,
      });
      if (completion?.choices?.[0]?.message?.content) {
        return completion;
      }
    } catch (err) {
      lastErr = err;
      console.warn(
        `Groq model ${model} failed in arenaEngine: ${err.message || err}`
      );
    }
  }
  throw lastErr || new Error("All Groq models failed");
}

function getPeriodInfo(date = new Date()) {
  const d = new Date(date);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  const dailyKey = `${year}-${month}-${day}`;

  const dailyExpiresAt = new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1, 0, 0, 0)
  );

  // ISO week calculation
  const temp = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dayNum = temp.getUTCDay() || 7;
  temp.setUTCDate(temp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(temp.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((temp - yearStart) / 86400000 + 1) / 7);
  const weeklyKey = `${temp.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;

  const weeklyExpiresAt = new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + (8 - dayNum), 0, 0, 0)
  );

  return {
    dailyKey,
    dailyExpiresAt,
    weeklyKey,
    weeklyExpiresAt,
  };
}

function getRankForPoints(points = 0) {
  let current = RANK_TIERS[0];
  for (const tier of RANK_TIERS) {
    if (points >= tier.minPoints) current = tier;
  }
  return current;
}

function getNextRankInfo(points = 0) {
  const idx = RANK_TIERS.findIndex((t) => t.minPoints > points);
  if (idx === -1) return null;
  const next = RANK_TIERS[idx];
  const prev = RANK_TIERS[Math.max(0, idx - 1)];
  const span = next.minPoints - prev.minPoints || 1;
  const progressPct = Math.max(
    0,
    Math.min(100, Math.round(((points - prev.minPoints) / span) * 100))
  );
  return {
    name: next.name,
    icon: next.icon,
    minPoints: next.minPoints,
    pointsNeeded: Math.max(0, next.minPoints - points),
    progressPct,
  };
}

function updateStreak(currentStreak, longestStreak, lastCompletedDate, todayKey) {
  if (lastCompletedDate === todayKey) {
    return {
      currentStreak: Math.max(1, currentStreak || 1),
      longestStreak: Math.max(longestStreak || 0, currentStreak || 1),
      lastCompletedDate: todayKey,
    };
  }

  let newStreak = 1;
  if (lastCompletedDate) {
    const prev = new Date(`${lastCompletedDate}T00:00:00Z`);
    const today = new Date(`${todayKey}T00:00:00Z`);
    const diffDays = Math.round((today - prev) / 86400000);
    if (diffDays === 1) {
      newStreak = (currentStreak || 0) + 1;
    }
  }

  return {
    currentStreak: newStreak,
    longestStreak: Math.max(longestStreak || 0, newStreak),
    lastCompletedDate: todayKey,
  };
}

function evaluateNewBadges(stats) {
  const existingIds = new Set((stats.badges || []).map((b) => b.id));
  const newlyEarned = [];
  for (const def of BADGE_DEFINITIONS) {
    if (!existingIds.has(def.id) && def.check(stats)) {
      newlyEarned.push({
        id: def.id,
        name: def.name,
        icon: def.icon,
        description: def.description,
        earnedAt: new Date(),
      });
    }
  }
  return newlyEarned;
}

function parseJsonObject(raw = "") {
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]);
  } catch {
    return null;
  }
}

async function generateChallengeContent({ cadence, category, periodKey }) {
  const fallback =
    FALLBACK_CHALLENGES[category]?.[cadence] ||
    FALLBACK_CHALLENGES.Technical.daily;

  const maxPoints = cadence === "weekly" ? 150 : 100;
  const difficultyHint = cadence === "weekly" ? "Hard" : "Medium";

  try {
    const completion = await callGroqWithFallback(
      [
        {
          role: "user",
          content: `Generate a fresh, realistic ${cadence} competitive interview challenge for the category "${category}" (period ${periodKey}).
Respond ONLY with valid JSON:
{
  "title": "<concise 3-6 word challenge title>",
  "description": "<1 short sentence summarizing the challenge>",
  "domain": "<e.g. React, System Design, Node.js, SQL, or General>",
  "difficulty": "Easy" | "Medium" | "Hard",
  "prompt": "<clear, specific 2-4 sentence interview question/scenario>",
  "evaluationFocus": ["<criterion 1>", "<criterion 2>", "<criterion 3>"]
}
Make sure the difficulty fits a ${cadence} challenge (prefer ${difficultyHint}).`,
        },
      ],
      { temperature: 0.8, max_tokens: 350 }
    );

    const parsed = parseJsonObject(completion?.choices?.[0]?.message?.content || "");
    if (parsed && parsed.title && parsed.prompt) {
      return {
        title: String(parsed.title).trim().slice(0, 80),
        description: String(parsed.description || fallback.description).trim(),
        domain: String(parsed.domain || fallback.domain).trim(),
        difficulty: ["Easy", "Medium", "Hard"].includes(parsed.difficulty)
          ? parsed.difficulty
          : fallback.difficulty,
        prompt: String(parsed.prompt).trim(),
        evaluationFocus:
          Array.isArray(parsed.evaluationFocus) && parsed.evaluationFocus.length
            ? parsed.evaluationFocus.slice(0, 4).map(String)
            : fallback.evaluationFocus,
        maxPoints,
      };
    }
  } catch (err) {
    console.warn("generateChallengeContent fallback:", err.message || err);
  }

  return { ...fallback, maxPoints };
}

async function evaluateChallengeAnswer({ challenge, answer }) {
  const cleanAnswer = String(answer || "").trim();
  const wordCount = cleanAnswer.split(/\s+/).filter(Boolean).length;

  const fallbackScore =
    wordCount >= 45 ? 82 : wordCount >= 22 ? 68 : wordCount >= 10 ? 52 : 32;
  const fallback = {
    score: fallbackScore,
    feedback:
      fallbackScore >= 75
        ? `Strong ${challenge.category} response with clear reasoning and solid coverage.`
        : fallbackScore >= 55
          ? `Good attempt! Adding more concrete structure, numbers, or edge cases would raise your score.`
          : `Your answer is brief. Expand your reasoning step-by-step and cover the key rubric criteria.`,
    strengths:
      fallbackScore >= 55
        ? ["Addressed the core challenge prompt directly"]
        : ["Attempted the challenge"],
    improvements: [
      `Cover these focus points explicitly: ${(challenge.evaluationFocus || []).join(", ")}`,
    ],
  };

  try {
    const completion = await callGroqWithFallback(
      [
        {
          role: "user",
          content: `You are an expert interview evaluator grading a ${challenge.cadence} ${challenge.category} Arena Challenge (${challenge.difficulty}).
Title: "${challenge.title}"
Prompt: "${challenge.prompt}"
Rubric criteria: ${JSON.stringify(challenge.evaluationFocus || [])}

Candidate answer:
"""
${cleanAnswer.slice(0, 3000)}
"""

Respond ONLY with valid JSON:
{
  "score": <integer 0-100>,
  "feedback": "<2-3 sentences of crisp, constructive feedback>",
  "strengths": ["<strength 1>", "<strength 2>"],
  "improvements": ["<improvement 1>", "<improvement 2>"]
}`,
        },
      ],
      { temperature: 0.4, max_tokens: 350 }
    );

    const parsed = parseJsonObject(completion?.choices?.[0]?.message?.content || "");
    if (parsed && typeof parsed.score === "number" && parsed.feedback) {
      return {
        score: Math.max(0, Math.min(100, Math.round(parsed.score))),
        feedback: String(parsed.feedback).trim(),
        strengths:
          Array.isArray(parsed.strengths) && parsed.strengths.length
            ? parsed.strengths.slice(0, 3).map(String)
            : fallback.strengths,
        improvements:
          Array.isArray(parsed.improvements) && parsed.improvements.length
            ? parsed.improvements.slice(0, 3).map(String)
            : fallback.improvements,
      };
    }
  } catch (err) {
    console.warn("evaluateChallengeAnswer fallback:", err.message || err);
  }

  return fallback;
}

module.exports = {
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
};
