const Groq = require("groq-sdk");
const {
  getCompanyProfile,
  evaluateCompanyVerdict,
} = require("../config/companyProfiles.js");

function getGroqClient() {
  const apiKey = process.env.GROQ_API_KEY || process.env.GROK_API_KEY;
  if (!apiKey) {
    throw new Error("GROQ_API_KEY is not configured");
  }
  return new Groq({ apiKey });
}

const GROQ_MODELS = [
  "openai/gpt-oss-120b",
  "openai/gpt-oss-20b",
  "qwen/qwen3.8-27b",
  "llama-3.3-70b-versatile",
];

const DIFFICULTY_LEVELS = ["Easy", "Medium", "Hard"];
const DIFFICULTY_RANK = { Easy: 1, Medium: 2, Hard: 3 };

const SKIP_PHRASES = new Set([
  "skip",
  "pass",
  "idk",
  "i don't know",
  "i dont know",
  "dont know",
  "don't know",
  "no idea",
  "not sure",
  "next",
  "next question",
  "skip question",
]);

const FALLBACK_BANK = {
  React: {
    Easy: [
      "What is the difference between props and state in React?",
      "What are React Hooks, and why were they introduced?",
      "How does the virtual DOM help React update the UI efficiently?",
    ],
    Medium: [
      "How does useEffect handle cleanup, and what happens if its dependency array is wrong?",
      "When would you use useMemo or useCallback, and when can they hurt performance?",
      "How do you design a custom Hook to share stateful logic across components?",
    ],
    Hard: [
      "How would you diagnose and fix unnecessary re-renders in a large React tree with deep context?",
      "Explain React's concurrent rendering and how useTransition improves responsiveness.",
      "How would you architect state management and caching for a real-time collaborative React app?",
    ],
  },
  "JavaScript/Node.js": {
    Easy: [
      "What is the difference between var, let, and const in JavaScript?",
      "Explain what a closure is in JavaScript with a simple example.",
      "What is the difference between synchronous and asynchronous code in Node.js?",
    ],
    Medium: [
      "How does the Node.js event loop order microtasks, timers, and I/O callbacks?",
      "How do Promises and async/await differ in error handling and control flow?",
      "What are Node.js streams, and when should you use them over buffering in memory?",
    ],
    Hard: [
      "How would you detect and fix a memory leak in a long-running Node.js production service?",
      "Explain backpressure in Node.js streams and how pipeline() handles it.",
      "How would you scale a CPU-bound workload in Node.js without blocking the event loop?",
    ],
  },
  Python: {
    Easy: [
      "What is the difference between a list and a tuple in Python?",
      "How do Python dictionaries work under the hood?",
      "What are *args and **kwargs used for in Python functions?",
    ],
    Medium: [
      "Explain Python generators and how yield saves memory compared to returning a list.",
      "How do decorators work in Python, and what does functools.wraps do?",
      "What is the Global Interpreter Lock (GIL), and when does it affect performance?",
    ],
    Hard: [
      "How would you choose between asyncio, threading, and multiprocessing for a Python service?",
      "Explain Python descriptors and how they power @property and ORM fields.",
      "How would you profile and optimize a slow Python data-processing pipeline?",
    ],
  },
  "Data Science": {
    Easy: [
      "What is the difference between supervised and unsupervised learning?",
      "Explain overfitting and how you can detect it.",
      "What is the difference between precision and recall?",
    ],
    Medium: [
      "How do you handle severe class imbalance when training a classification model?",
      "Explain the bias-variance tradeoff and how regularization affects both.",
      "How does gradient boosting differ from random forests?",
    ],
    Hard: [
      "How would you design an A/B testing and model-monitoring pipeline to detect data drift?",
      "Explain how attention mechanisms scale with sequence length and how modern architectures mitigate it.",
      "How would you debug a model that performs well offline but degrades in production?",
    ],
  },
  DevOps: {
    Easy: [
      "What is the difference between a Docker container and a virtual machine?",
      "What is CI/CD, and why is it important in software delivery?",
      "What does a reverse proxy like Nginx do in front of an application server?",
    ],
    Medium: [
      "How do Kubernetes readiness and liveness probes differ, and what happens when each fails?",
      "How do you design a zero-downtime deployment strategy for a stateful service?",
      "How do multi-stage Docker builds reduce image size and improve security?",
    ],
    Hard: [
      "How would you design a multi-region failover and observability architecture for high availability?",
      "How do you debug intermittent pod evictions and OOMKilled errors in Kubernetes?",
      "How would you implement secrets rotation and least-privilege IAM across CI/CD pipelines?",
    ],
  },
  "System Design": {
    Easy: [
      "What is the difference between vertical scaling and horizontal scaling?",
      "Why do we use caching, and what is a cache miss?",
      "What role does a load balancer play in a web architecture?",
    ],
    Medium: [
      "How would you design a rate limiter for an API gateway?",
      "Compare SQL and NoSQL databases for a high-write social feed system.",
      "How do message queues help decouple microservices and handle traffic spikes?",
    ],
    Hard: [
      "How would you design a globally distributed URL shortener with low-latency redirects and analytics?",
      "Explain consistent hashing and how it minimizes key movement during node scaling.",
      "How would you prevent double-charging in a distributed payment processing system?",
    ],
  },
  "Database Design": {
    Easy: [
      "What is a primary key vs. a foreign key in a relational database?",
      "What is database normalization, and why is it useful?",
      "What is the difference between SQL JOIN types like INNER JOIN and LEFT JOIN?",
    ],
    Medium: [
      "How do B-tree indexes speed up queries, and what is the cost of adding too many indexes?",
      "Explain ACID properties and when you might relax isolation levels.",
      "How would you model a many-to-many relationship with extra metadata?",
    ],
    Hard: [
      "How would you partition or shard a multi-billion-row table without breaking common queries?",
      "Explain MVCC (Multi-Version Concurrency Control) and how it prevents read-write blocking.",
      "How would you diagnose and fix a slow query caused by lock contention or N+1 queries?",
    ],
  },
  General: {
    Easy: [
      "Can you walk me through a technical project you built and your specific role in it?",
      "What is the difference between REST APIs and WebSockets?",
      "How do you approach debugging a bug you cannot immediately reproduce?",
    ],
    Medium: [
      "Tell me about a time you had to make a technical tradeoff between speed and code quality.",
      "How do you design automated tests for a feature that depends on external services?",
      "Describe a challenging bug you fixed and what root-cause process you used.",
    ],
    Hard: [
      "How would you lead a refactoring effort on a legacy system that has minimal test coverage?",
      "Describe a production outage or high-severity issue you handled and how you prevented recurrence.",
      "How do you evaluate whether to adopt a new technology or stick with a proven stack?",
    ],
  },
};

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
        `Groq model ${model} failed in adaptiveEngine: ${err.message || err}`
      );
    }
  }
  throw lastErr || new Error("All Groq models failed");
}

function normalizeText(text = "") {
  return text
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function jaccardSimilarity(a, b) {
  const tokensA = new Set(normalizeText(a).split(" ").filter(Boolean));
  const tokensB = new Set(normalizeText(b).split(" ").filter(Boolean));
  if (tokensA.size === 0 || tokensB.size === 0) return 0;
  let intersection = 0;
  for (const t of tokensA) {
    if (tokensB.has(t)) intersection++;
  }
  const union = tokensA.size + tokensB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function adjustDifficulty(current = "Medium", decision = "maintain") {
  const idx = DIFFICULTY_LEVELS.indexOf(current);
  const safeIdx = idx === -1 ? 1 : idx;
  if (decision === "increase") {
    return DIFFICULTY_LEVELS[Math.min(DIFFICULTY_LEVELS.length - 1, safeIdx + 1)];
  }
  if (decision === "decrease") {
    return DIFFICULTY_LEVELS[Math.max(0, safeIdx - 1)];
  }
  return DIFFICULTY_LEVELS[safeIdx];
}

function isSkipResponse(answer = "", isSkippedFlag = false) {
  if (isSkippedFlag) return true;
  const norm = normalizeText(answer);
  if (!norm) return true;
  return SKIP_PHRASES.has(norm);
}

function detectRepeatedAnswer(answer = "", previousAnswers = []) {
  const norm = normalizeText(answer);
  if (!norm) return false;
  for (const prev of previousAnswers) {
    const prevNorm = normalizeText(prev);
    if (!prevNorm) continue;
    if (norm === prevNorm) return true;
    if (norm.split(" ").length >= 4 && jaccardSimilarity(norm, prevNorm) >= 0.85) {
      return true;
    }
  }
  return false;
}

function isDuplicateQuestion(candidate = "", askedQuestions = []) {
  const norm = normalizeText(candidate);
  if (!norm) return true;
  for (const asked of askedQuestions) {
    const askedNorm = normalizeText(asked);
    if (!askedNorm) continue;
    if (norm === askedNorm) return true;
    if (jaccardSimilarity(norm, askedNorm) >= 0.7) return true;
  }
  return false;
}

function getFallbackQuestion(domain = "General", difficulty = "Medium", askedQuestions = []) {
  const domainBank = FALLBACK_BANK[domain] || FALLBACK_BANK.General;
  const candidates = [
    ...(domainBank[difficulty] || []),
    ...(domainBank.Medium || []),
    ...(domainBank.Easy || []),
    ...(domainBank.Hard || []),
    ...FALLBACK_BANK.General[difficulty],
  ];
  for (const q of candidates) {
    if (!isDuplicateQuestion(q, askedQuestions)) {
      return q;
    }
  }
  return `Can you explain a core trade-off you have encountered while working with ${domain} at a ${difficulty.toLowerCase()} level?`;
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

async function generateInitialQuestion({
  domain = "General",
  difficulty = "Medium",
  companyProfile = null,
}) {
  const company = companyProfile || getCompanyProfile("standard");
  const fallback = getFallbackQuestion(domain, difficulty, []);
  const patterns = (company.questionPatterns || []).join("; ");
  try {
    const completion = await callGroqWithFallback(
      [
        {
          role: "system",
          content: `You are a senior technical interviewer at ${company.name} (${company.type}) conducting an adaptive mock interview for a ${domain} role.
Interview style: ${company.interviewStyle}
Typical question patterns: ${patterns}
Start at ${difficulty} difficulty. Ask ONE clear, specific technical question tailored to ${company.name}'s hiring process.
Return ONLY the question text, with no greeting or preamble.`,
        },
        {
          role: "user",
          content: `Ask the opening ${difficulty}-level ${domain} question in the style of ${company.name}.`,
        },
      ],
      { temperature: 0.7, max_tokens: 160 }
    );
    const content = completion?.choices?.[0]?.message?.content?.trim();
    return content || fallback;
  } catch (err) {
    console.warn("generateInitialQuestion fallback:", err.message || err);
    return fallback;
  }
}

function heuristicEvaluate(answer = "", currentDifficulty = "Medium") {
  const words = normalizeText(answer).split(" ").filter(Boolean);
  const len = words.length;
  if (len >= 30) {
    return {
      quality: "strong",
      score: 82,
      technicalAccuracy: 84,
      clarity: 82,
      depth: 80,
      topic: "Core Concepts",
      feedback:
        "Solid, detailed explanation covering the key points clearly. Let's push deeper into a more advanced aspect.",
      decision: "increase",
      decisionReason: "Strong depth and clarity; increasing difficulty.",
      followUpFocus: "advanced edge cases and optimization",
    };
  }
  if (len >= 12) {
    return {
      quality: "average",
      score: 65,
      technicalAccuracy: 66,
      clarity: 68,
      depth: 60,
      topic: "Core Concepts",
      feedback:
        "Decent foundation, though adding concrete examples or edge-case details would strengthen your answer.",
      decision: "maintain",
      decisionReason: `Maintaining ${currentDifficulty} difficulty to probe further.`,
      followUpFocus: "practical application and trade-offs",
    };
  }
  return {
    quality: "weak",
    score: 38,
    technicalAccuracy: 40,
    clarity: 45,
    depth: 30,
    topic: "Fundamentals",
    feedback:
      "Your answer is quite brief and misses key technical details. Let's step back to reinforce the foundational concepts.",
    decision: "decrease",
    decisionReason: "Brief or incomplete answer; stepping down to fundamentals.",
    followUpFocus: "foundational concepts",
  };
}

async function evaluateAnswer({
  domain,
  question,
  answer,
  difficulty,
  conversationHistory = [],
  companyProfile = null,
}) {
  const company = companyProfile || getCompanyProfile("standard");
  const criteriaText = (company.evaluationCriteria || [])
    .map((c) => `- ${c.name} (${c.weight}%): ${c.description}`)
    .join("\n");

  const prompt = `You are a senior ${domain} technical interviewer at ${company.name} (${company.type}) evaluating a candidate's answer at ${difficulty} difficulty.
Interview style: ${company.interviewStyle}
Company evaluation criteria:
${criteriaText}
Expected hiring bar score: ${company.expectedBar}/100.

Analyze the answer strictly against ${company.name}'s hiring standards and respond ONLY with a valid JSON object (no markdown, no extra text).

Question asked (${difficulty}): "${question}"
Candidate's answer: "${answer}"

JSON schema:
{
  "quality": "strong" | "average" | "weak",
  "score": <integer 0-100>,
  "technicalAccuracy": <integer 0-100>,
  "clarity": <integer 0-100>,
  "depth": <integer 0-100>,
  "topic": "<short 2-4 word topic label, e.g. React Hooks>",
  "feedback": "<2-3 sentences of constructive, ${company.name}-specific feedback referencing their expected bar>",
  "decision": "increase" | "maintain" | "decrease",
  "decisionReason": "<1 short sentence explaining why difficulty should increase, stay the same, or decrease>",
  "followUpFocus": "<short phrase describing what the next question should probe>"
}

Decision rules:
- "strong" (score >= 78): decision MUST be "increase" (unless already Hard, where "maintain" or "increase" keeps it Hard).
- "average" (score 50-77): decision MUST be "maintain".
- "weak" (score < 50, vague, or incorrect): decision MUST be "decrease" (unless already Easy, where "decrease" keeps it Easy).`;

  try {
    const recentHistory = conversationHistory.slice(-6).map((m) => ({
      role: m.role === "ai" ? "assistant" : "user",
      content: m.content,
    }));

    const completion = await callGroqWithFallback(
      [...recentHistory, { role: "user", content: prompt }],
      { temperature: 0.4, max_tokens: 350 }
    );

    const parsed = parseJsonObject(completion?.choices?.[0]?.message?.content || "");
    if (parsed && typeof parsed.score === "number" && parsed.feedback) {
      const score = Math.max(0, Math.min(100, Math.round(parsed.score)));
      let quality = ["strong", "average", "weak"].includes(parsed.quality)
        ? parsed.quality
        : score >= 78
          ? "strong"
          : score >= 50
            ? "average"
            : "weak";
      let decision = ["increase", "maintain", "decrease"].includes(parsed.decision)
        ? parsed.decision
        : quality === "strong"
          ? "increase"
          : quality === "weak"
            ? "decrease"
            : "maintain";

      return {
        quality,
        score,
        technicalAccuracy: Math.max(
          0,
          Math.min(100, Math.round(parsed.technicalAccuracy ?? score))
        ),
        clarity: Math.max(0, Math.min(100, Math.round(parsed.clarity ?? score))),
        depth: Math.max(0, Math.min(100, Math.round(parsed.depth ?? score))),
        topic: String(parsed.topic || domain).slice(0, 40),
        feedback: String(parsed.feedback).trim(),
        decision,
        decisionReason: String(
          parsed.decisionReason || `Adapted based on ${quality} performance.`
        ).trim(),
        followUpFocus: String(parsed.followUpFocus || domain).trim(),
      };
    }
  } catch (err) {
    console.warn("evaluateAnswer fallback:", err.message || err);
  }

  return heuristicEvaluate(answer, difficulty);
}

async function generateAdaptiveNextQuestion({
  domain,
  targetDifficulty,
  decision,
  lastQuestion,
  lastAnswer,
  followUpFocus,
  askedQuestions = [],
  conversationHistory = [],
  isSkipped = false,
  isRepeated = false,
  companyProfile = null,
}) {
  const company = companyProfile || getCompanyProfile("standard");
  const patterns = (company.questionPatterns || []).join("; ");
  const exclusionList = askedQuestions
    .map((q, i) => `${i + 1}. ${q}`)
    .join("\n");

  let adaptationDirective = "";
  if (isSkipped) {
    adaptationDirective = `The candidate skipped the previous question ("${lastQuestion}"). Switch to an easier, foundational ${targetDifficulty}-level question on a fresh angle of ${domain} to rebuild momentum.`;
  } else if (isRepeated) {
    adaptationDirective = `The candidate repeated a previous answer. Ask a completely different ${targetDifficulty}-level question in ${domain} that tests a distinct concept.`;
  } else if (decision === "increase") {
    adaptationDirective = `The candidate answered strongly! Increase depth to ${targetDifficulty} difficulty and ask a natural follow-up question exploring "${followUpFocus}" (e.g., advanced patterns, edge cases, optimization, or architecture).`;
  } else if (decision === "decrease") {
    adaptationDirective = `The candidate struggled with the previous question. Lower difficulty to ${targetDifficulty} and ask a clearer, foundational question about "${followUpFocus}" or core ${domain} principles.`;
  } else {
    adaptationDirective = `Maintain ${targetDifficulty} difficulty and ask a follow-up or related ${domain} question focusing on "${followUpFocus}".`;
  }

  const prompt = `You are a senior ${domain} technical interviewer at ${company.name} (${company.type}).
Company interview style: ${company.interviewStyle}
Question patterns to reflect: ${patterns}
${adaptationDirective}

CRITICAL RULES:
- Target difficulty: ${targetDifficulty}
- Do NOT repeat, paraphrase, or ask anything substantially similar to these already-asked questions:
${exclusionList || "(none)"}
- Return ONLY the single new question, nothing else.`;

  const recentHistory = conversationHistory.slice(-6).map((m) => ({
    role: m.role === "ai" ? "assistant" : "user",
    content: m.content,
  }));

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const completion = await callGroqWithFallback(
        [
          ...recentHistory,
          {
            role: "user",
            content:
              attempt === 0
                ? prompt
                : `${prompt}\n\nYour previous draft was too similar to an earlier question. Pick a completely different topic within ${domain}.`,
          },
        ],
        { temperature: attempt === 0 ? 0.7 : 0.85, max_tokens: 160 }
      );
      const candidate = completion?.choices?.[0]?.message?.content?.trim();
      if (candidate && !isDuplicateQuestion(candidate, askedQuestions)) {
        return candidate;
      }
    } catch (err) {
      console.warn(
        `generateAdaptiveNextQuestion attempt ${attempt + 1} failed:`,
        err.message || err
      );
    }
  }

  return getFallbackQuestion(domain, targetDifficulty, askedQuestions);
}

async function generateFinalReport({
  domain,
  progression = [],
  companyProfile = null,
}) {
  const company = companyProfile || getCompanyProfile("standard");
  const total = progression.length || 1;
  const skippedCount = progression.filter((p) => p.isSkipped).length;
  const repeatedCount = progression.filter((p) => p.isRepeated).length;

  const avg = (key) =>
    Math.round(
      progression.reduce((sum, p) => sum + (Number(p[key]) || 0), 0) / total
    );

  const overallScore = Math.max(0, Math.min(100, avg("score")));
  const technicalAccuracy = Math.max(0, Math.min(100, avg("technicalAccuracy")));
  const communicationClarity = Math.max(0, Math.min(100, avg("clarity")));
  const problemSolvingDepth = Math.max(0, Math.min(100, avg("depth")));

  const startingDifficulty = progression[0]?.difficulty || "Medium";
  const endingDifficulty =
    progression[progression.length - 1]?.nextDifficulty ||
    progression[progression.length - 1]?.difficulty ||
    "Medium";

  let peakDifficulty = startingDifficulty;
  for (const step of progression) {
    if (DIFFICULTY_RANK[step.difficulty] > DIFFICULTY_RANK[peakDifficulty]) {
      peakDifficulty = step.difficulty;
    }
    if (DIFFICULTY_RANK[step.nextDifficulty] > DIFFICULTY_RANK[peakDifficulty]) {
      peakDifficulty = step.nextDifficulty;
    }
  }

  const companyEvaluation = evaluateCompanyVerdict({
    overallScore,
    breakdown: {
      technicalAccuracy,
      communicationClarity,
      problemSolvingDepth,
    },
    companyProfile: company,
  });

  const fallbackReport = {
    overallScore,
    startingDifficulty,
    endingDifficulty,
    peakDifficulty,
    summary: `You completed ${total} adaptive ${domain} questions in ${company.name} simulation mode, starting at ${startingDifficulty}, peaking at ${peakDifficulty}, and finishing at ${endingDifficulty} with ${overallScore}% (${companyEvaluation.verdict}).`,
    strengths:
      overallScore >= 70
        ? [
            `Solid grasp of ${domain} concepts under ${company.name}-style questioning`,
            "Maintained clear technical explanations",
          ]
        : [`Attempted ${domain} questions across varying difficulty levels`],
    weaknesses: [
      ...(skippedCount > 0
        ? [`Skipped ${skippedCount} question(s) during the session`]
        : []),
      ...(repeatedCount > 0
        ? [`Repeated ${repeatedCount} answer(s) instead of providing fresh details`]
        : []),
      ...(!companyEvaluation.meetsStandard
        ? [
            `Score is ${Math.abs(companyEvaluation.gapFromBar)} points below ${company.name}'s expected bar (${company.expectedBar}%)`,
          ]
        : []),
      ...(overallScore < 75
        ? ["Needs deeper examples and edge-case coverage"]
        : []),
    ],
    recommendations: [
      `Target ${company.name}'s evaluation focus: ${company.evaluationCriteria.map((c) => c.name).join(", ")}.`,
      "Use concrete project examples to back up theoretical answers.",
    ],
    breakdown: {
      technicalAccuracy,
      communicationClarity,
      problemSolvingDepth,
    },
    skippedCount,
    repeatedCount,
    companyEvaluation,
  };

  try {
    const compactProgression = progression.map((p) => ({
      q: p.questionNumber,
      topic: p.topic,
      difficulty: p.difficulty,
      decision: p.decision,
      score: p.score,
      skipped: p.isSkipped,
      repeated: p.isRepeated,
    }));

    const completion = await callGroqWithFallback(
      [
        {
          role: "user",
          content: `You are a hiring committee reviewer at ${company.name} (${company.type}) summarizing a ${domain} adaptive mock interview.
Company evaluation criteria: ${company.evaluationCriteria.map((c) => `${c.name} (${c.weight}%)`).join(", ")}.
Expected hiring bar: ${company.expectedBar}/100. Actual verdict: ${companyEvaluation.verdict}.
Progression data: ${JSON.stringify(compactProgression)}
Overall score: ${overallScore}/100. Starting difficulty: ${startingDifficulty}, Peak: ${peakDifficulty}, Ending: ${endingDifficulty}.

Respond ONLY with valid JSON:
{
  "summary": "<2-3 sentences describing how the candidate progressed across difficulty levels>",
  "companyFeedback": "<2-3 sentences explicitly assessing whether the candidate meets ${company.name}'s hiring standards and why>",
  "strengths": ["<strength 1>", "<strength 2>"],
  "weaknesses": ["<weakness 1>", "<weakness 2>"],
  "recommendations": ["<actionable recommendation 1>", "<actionable recommendation 2>"]
}`,
        },
      ],
      { temperature: 0.5, max_tokens: 420 }
    );

    const parsed = parseJsonObject(completion?.choices?.[0]?.message?.content || "");
    if (parsed && parsed.summary) {
      return {
        ...fallbackReport,
        summary: String(parsed.summary).trim(),
        companyEvaluation: {
          ...companyEvaluation,
          companyFeedback: parsed.companyFeedback
            ? String(parsed.companyFeedback).trim()
            : companyEvaluation.companyFeedback,
        },
        strengths: Array.isArray(parsed.strengths) && parsed.strengths.length
          ? parsed.strengths.slice(0, 4)
          : fallbackReport.strengths,
        weaknesses: Array.isArray(parsed.weaknesses) && parsed.weaknesses.length
          ? parsed.weaknesses.slice(0, 4)
          : fallbackReport.weaknesses,
        recommendations:
          Array.isArray(parsed.recommendations) && parsed.recommendations.length
            ? parsed.recommendations.slice(0, 4)
            : fallbackReport.recommendations,
      };
    }
  } catch (err) {
    console.warn("generateFinalReport fallback:", err.message || err);
  }

  return fallbackReport;
}

module.exports = {
  DIFFICULTY_LEVELS,
  adjustDifficulty,
  isSkipResponse,
  detectRepeatedAnswer,
  isDuplicateQuestion,
  generateInitialQuestion,
  evaluateAnswer,
  generateAdaptiveNextQuestion,
  generateFinalReport,
};
