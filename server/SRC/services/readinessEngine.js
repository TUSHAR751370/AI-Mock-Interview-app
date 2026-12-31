const Groq = require("groq-sdk");

const GROQ_MODELS = [
  "openai/gpt-oss-120b",
  "openai/gpt-oss-20b",
  "qwen/qwen3.8-27b",
  "llama-3.3-70b-versatile",
];

const DEFAULT_SCORING_RULES = {
  interviewWeight: 0.45,
  resumeWeight: 0.25,
  skillWeight: 0.3,
  placementReadyThreshold: 78,
  highPotentialThreshold: 58,
};

const ROLE_BENCHMARKS = {
  "Full-Stack Developer": [
    "JavaScript",
    "TypeScript",
    "React",
    "Node.js",
    "REST API",
    "SQL",
    "MongoDB",
    "Git",
    "Docker",
    "System Design",
  ],
  "Frontend Developer": [
    "JavaScript",
    "TypeScript",
    "React",
    "Next.js",
    "HTML",
    "CSS",
    "Tailwind",
    "Redux",
    "Git",
    "REST API",
  ],
  "Backend Developer": [
    "Node.js",
    "Express",
    "Python",
    "SQL",
    "PostgreSQL",
    "MongoDB",
    "Redis",
    "Docker",
    "REST API",
    "System Design",
  ],
  "Data Scientist": [
    "Python",
    "Pandas",
    "NumPy",
    "Machine Learning",
    "SQL",
    "Data Science",
    "TensorFlow",
    "PyTorch",
    "Git",
  ],
  "DevOps Engineer": [
    "Docker",
    "Kubernetes",
    "AWS",
    "CI/CD",
    "Linux",
    "Git",
    "Python",
    "System Design",
  ],
  "General Software Engineer": [
    "JavaScript",
    "Python",
    "SQL",
    "Git",
    "REST API",
    "System Design",
    "Docker",
  ],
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
        `Groq model ${model} failed in readinessEngine: ${err.message || err}`
      );
    }
  }
  throw lastErr || new Error("All Groq models failed");
}

function normalizeScoringRules(rules = {}) {
  const iw = Number(rules.interviewWeight ?? DEFAULT_SCORING_RULES.interviewWeight);
  const rw = Number(rules.resumeWeight ?? DEFAULT_SCORING_RULES.resumeWeight);
  const sw = Number(rules.skillWeight ?? DEFAULT_SCORING_RULES.skillWeight);
  const total = iw + rw + sw || 1;
  const placementReadyThreshold = Math.max(
    50,
    Math.min(
      95,
      Number(
        rules.placementReadyThreshold ??
          DEFAULT_SCORING_RULES.placementReadyThreshold
      )
    )
  );
  const highPotentialThreshold = Math.max(
    30,
    Math.min(
      placementReadyThreshold - 5,
      Number(
        rules.highPotentialThreshold ??
          DEFAULT_SCORING_RULES.highPotentialThreshold
      )
    )
  );

  return {
    interviewWeight: Number((iw / total).toFixed(2)),
    resumeWeight: Number((rw / total).toFixed(2)),
    skillWeight: Number((sw / total).toFixed(2)),
    placementReadyThreshold,
    highPotentialThreshold,
  };
}

function computeInterviewScore(interviews = []) {
  if (!interviews.length) return { score: 0, trend: 0 };
  const sorted = [...interviews].sort(
    (a, b) => new Date(a.createdAt) - new Date(b.createdAt)
  );
  const avg =
    sorted.reduce((sum, i) => sum + (Number(i.score) || 0), 0) / sorted.length;

  const difficultyBonus = sorted.some(
    (i) => i.finalReport?.peakDifficulty === "Hard"
  )
    ? 4
    : 0;

  let trend = 0;
  if (sorted.length >= 2) {
    const firstHalf = sorted.slice(0, Math.floor(sorted.length / 2));
    const secondHalf = sorted.slice(Math.floor(sorted.length / 2));
    const firstAvg =
      firstHalf.reduce((s, i) => s + (i.score || 0), 0) / firstHalf.length;
    const secondAvg =
      secondHalf.reduce((s, i) => s + (i.score || 0), 0) / secondHalf.length;
    trend = Math.round(secondAvg - firstAvg);
  }

  return {
    score: Math.max(0, Math.min(100, Math.round(avg + difficultyBonus))),
    trend,
  };
}

function computeResumeScore(resumeAnalysis) {
  if (!resumeAnalysis || !resumeAnalysis.analyzedAt) return 0;
  const skillsCount = Array.isArray(resumeAnalysis.skillsDetected)
    ? resumeAnalysis.skillsDetected.length
    : 0;
  const strengthsCount = Array.isArray(resumeAnalysis.strengths)
    ? resumeAnalysis.strengths.length
    : 0;
  const hasSummary = Boolean(resumeAnalysis.summary && resumeAnalysis.summary.length > 20);

  let score = 35;
  score += Math.min(35, skillsCount * 3.5);
  score += Math.min(15, strengthsCount * 5);
  if (hasSummary) score += 10;
  if (resumeAnalysis.experienceLevel === "Senior") score += 5;
  else if (resumeAnalysis.experienceLevel === "Mid") score += 3;

  return Math.max(0, Math.min(100, Math.round(score)));
}

function computeSkillScore(skillsAssessment = []) {
  if (!skillsAssessment.length) return 0;
  const avgProf =
    skillsAssessment.reduce((sum, s) => sum + (Number(s.proficiency) || 1), 0) /
    skillsAssessment.length;
  return Math.max(0, Math.min(100, Math.round((avgProf / 5) * 100)));
}

function classifyCandidate({ overallScore, interviewTrend = 0, scoringRules }) {
  const rules = normalizeScoringRules(scoringRules);
  if (overallScore >= rules.placementReadyThreshold) {
    return "Placement Ready";
  }
  if (
    overallScore >= rules.highPotentialThreshold ||
    (overallScore >= rules.highPotentialThreshold - 8 && interviewTrend >= 10)
  ) {
    return "High Potential Candidate";
  }
  return "Needs Improvement";
}

function identifyGaps({
  interviews = [],
  resumeAnalysis = null,
  skillsAssessment = [],
  targetRole = "Full-Stack Developer",
}) {
  const weakTechnicalAreas = new Set();
  const communicationGaps = new Set();

  for (const interview of interviews) {
    if ((interview.score || 0) < 65) {
      weakTechnicalAreas.add(`${interview.domain} (avg/session score ${interview.score}%)`);
    }
    const breakdown = interview.finalReport?.breakdown;
    if (breakdown) {
      if ((breakdown.technicalAccuracy || 0) < 65) {
        weakTechnicalAreas.add(`${interview.domain} technical accuracy`);
      }
      if ((breakdown.problemSolvingDepth || 0) < 65) {
        weakTechnicalAreas.add(`${interview.domain} problem-solving depth`);
      }
      if ((breakdown.communicationClarity || 0) < 68) {
        communicationGaps.add(
          `Structure and clarity in ${interview.domain} explanations`
        );
      }
    }
    if ((interview.finalReport?.skippedCount || 0) > 0) {
      communicationGaps.add(
        "Handling unfamiliar questions without skipping (think aloud & break down basics)"
      );
    }
    if ((interview.finalReport?.repeatedCount || 0) > 0) {
      communicationGaps.add(
        "Providing distinct, question-specific examples instead of repeating answers"
      );
    }
  }

  for (const skill of skillsAssessment) {
    if (skill.proficiency <= 2) {
      weakTechnicalAreas.add(`${skill.name} (self-rated ${skill.proficiency}/5)`);
    }
  }

  if (interviews.length === 0) {
    communicationGaps.add(
      "No mock interviews completed yet — complete at least 2 sessions to benchmark communication"
    );
  }

  const benchmark =
    ROLE_BENCHMARKS[targetRole] || ROLE_BENCHMARKS["Full-Stack Developer"];
  const knownSkills = new Set([
    ...(resumeAnalysis?.skillsDetected || []).map((s) => s.toLowerCase()),
    ...skillsAssessment
      .filter((s) => s.proficiency >= 3)
      .map((s) => s.name.toLowerCase()),
  ]);

  const missingIndustrySkills = benchmark.filter(
    (reqSkill) => !knownSkills.has(reqSkill.toLowerCase())
  );

  return {
    weakTechnicalAreas: Array.from(weakTechnicalAreas).slice(0, 6),
    communicationGaps: Array.from(communicationGaps).slice(0, 5),
    missingIndustrySkills: missingIndustrySkills.slice(0, 6),
  };
}

function buildFallbackRoadmap({
  candidateType = "fresher",
  targetRole = "Full-Stack Developer",
  category,
  weakTechnicalAreas = [],
  missingIndustrySkills = [],
}) {
  const missingTop = missingIndustrySkills.slice(0, 3);
  const techItems = (missingTop.length ? missingTop : ["TypeScript", "Docker", "SQL"]).map(
    (tech, idx) => ({
      name: tech,
      priority: idx === 0 ? "High" : "Medium",
      reason: `Core industry requirement for ${targetRole} roles that is currently missing or needs reinforcement.`,
    })
  );

  if (candidateType === "internship") {
    return {
      summary: `As an internship seeker (${category}), focus on strong programming fundamentals, 1–2 clean portfolio projects, and clear explanation of core concepts.`,
      technologies: techItems,
      projects: [
        {
          title: `${targetRole} Starter Portfolio App`,
          description:
            "Build a well-documented CRUD app with authentication, clean README, and live deployment.",
          skillsCovered: missingTop.length ? missingTop : ["React", "REST API", "Git"],
        },
      ],
      certifications: [
        {
          name: "Responsive Web Design / JavaScript Algorithms",
          provider: "freeCodeCamp",
          reason: "Builds verifiable fundamentals for internship screening.",
        },
      ],
      interviewTopics: [
        {
          topic: weakTechnicalAreas[0] || "Core Data Structures & OOP",
          difficulty: "Easy",
          reason: "Most internship rounds test foundational clarity and problem-solving.",
        },
        {
          topic: "Project Walkthrough & Git Workflow",
          difficulty: "Easy",
          reason: "Interviewers frequently ask how you built and debugged your projects.",
        },
      ],
    };
  }

  if (candidateType === "experienced") {
    return {
      summary: `As an experienced candidate (${category}), prioritize system design, scalability trade-offs, production reliability, and measurable impact.`,
      technologies: techItems,
      projects: [
        {
          title: "High-Throughput Distributed Service / Architecture Case Study",
          description:
            "Design and benchmark a scalable service with caching, rate limiting, and observability.",
          skillsCovered: missingTop.length
            ? missingTop
            : ["System Design", "Docker", "Redis"],
        },
      ],
      certifications: [
        {
          name: "AWS Certified Solutions Architect – Associate",
          provider: "Amazon Web Services",
          reason: "Validates cloud architecture and production deployment expertise.",
        },
      ],
      interviewTopics: [
        {
          topic: weakTechnicalAreas[0] || "System Design & Bottleneck Analysis",
          difficulty: "Hard",
          reason: "Senior/experienced loops focus heavily on architecture trade-offs.",
        },
        {
          topic: "Production Debugging & Performance Optimization",
          difficulty: "Hard",
          reason: "Demonstrates real-world ownership and depth.",
        },
      ],
    };
  }

  // Fresher
  return {
    summary: `As a fresher (${category}), bridge missing industry tools with 2 production-style projects and consistent medium-difficulty interview practice.`,
    technologies: techItems,
    projects: [
      {
        title: `End-to-End ${targetRole} Capstone`,
        description:
          "Build and deploy a full-stack application with automated tests, database persistence, and CI/CD.",
        skillsCovered: missingTop.length
          ? missingTop
          : ["TypeScript", "Node.js", "PostgreSQL"],
      },
    ],
    certifications: [
      {
        name: "AWS Certified Cloud Practitioner",
        provider: "Amazon Web Services",
        reason: "Strengthens cloud readiness for entry-level engineering roles.",
      },
    ],
    interviewTopics: [
      {
        topic: weakTechnicalAreas[0] || "REST APIs & Database Indexing",
        difficulty: "Medium",
        reason: "Frequently tested in fresher technical interviews.",
      },
      {
        topic: "Behavioral STAR Stories & Project Trade-offs",
        difficulty: "Medium",
        reason: "Closes communication gaps during HR and hiring manager rounds.",
      },
    ],
  };
}

async function generatePersonalizedRoadmap({
  candidateType,
  targetRole,
  category,
  overallScore,
  weakTechnicalAreas,
  communicationGaps,
  missingIndustrySkills,
}) {
  const fallback = buildFallbackRoadmap({
    candidateType,
    targetRole,
    category,
    weakTechnicalAreas,
    missingIndustrySkills,
  });

  const personaGuidance =
    candidateType === "internship"
      ? "Candidate is an INTERNSHIP SEEKER: emphasize fundamentals, starter projects, Git, and Easy-to-Medium interview topics."
      : candidateType === "experienced"
        ? "Candidate is an EXPERIENCED PROFESSIONAL: emphasize system design, scalability, architecture trade-offs, cloud/DevOps, and Hard interview topics."
        : "Candidate is a FRESHER (new graduate): emphasize job-ready full-stack/domain projects, industry tooling, entry-level cloud/DB certs, and Medium interview topics.";

  try {
    const completion = await callGroqWithFallback(
      [
        {
          role: "user",
          content: `You are an expert career coach and technical hiring manager.
${personaGuidance}

Target Role: ${targetRole}
Readiness Category: ${category} (${overallScore}/100)
Weak Technical Areas: ${JSON.stringify(weakTechnicalAreas)}
Communication Gaps: ${JSON.stringify(communicationGaps)}
Missing Industry Skills: ${JSON.stringify(missingIndustrySkills)}

Respond ONLY with valid JSON:
{
  "summary": "<2-sentence personalized roadmap summary tailored to ${candidateType}>",
  "technologies": [
    { "name": "<tech>", "priority": "High" | "Medium", "reason": "<1 sentence>" }
  ],
  "projects": [
    { "title": "<project title>", "description": "<1-2 sentences>", "skillsCovered": ["<skill1>", "<skill2>"] }
  ],
  "certifications": [
    { "name": "<cert name>", "provider": "<provider>", "reason": "<1 sentence>" }
  ],
  "interviewTopics": [
    { "topic": "<topic>", "difficulty": "Easy" | "Medium" | "Hard", "reason": "<1 sentence>" }
  ]
}

Keep each array to 2-3 high-impact items.`,
        },
      ],
      { temperature: 0.5, max_tokens: 650 }
    );

    const raw = completion?.choices?.[0]?.message?.content || "";
    const match = raw.match(/\{[\s\S]*\}/);
    if (match) {
      const parsed = JSON.parse(match[0]);
      if (parsed && parsed.summary && Array.isArray(parsed.technologies)) {
        return {
          summary: String(parsed.summary).trim(),
          technologies: parsed.technologies.slice(0, 4),
          projects: Array.isArray(parsed.projects) && parsed.projects.length
            ? parsed.projects.slice(0, 3)
            : fallback.projects,
          certifications:
            Array.isArray(parsed.certifications) && parsed.certifications.length
              ? parsed.certifications.slice(0, 3)
              : fallback.certifications,
          interviewTopics:
            Array.isArray(parsed.interviewTopics) && parsed.interviewTopics.length
              ? parsed.interviewTopics.slice(0, 4)
              : fallback.interviewTopics,
        };
      }
    }
  } catch (err) {
    console.warn("generatePersonalizedRoadmap fallback:", err.message || err);
  }

  return fallback;
}

async function evaluatePlacementReadiness({
  interviews = [],
  resumeAnalysis = null,
  skillsAssessment = [],
  candidateType = "fresher",
  targetRole = "Full-Stack Developer",
  scoringRules = DEFAULT_SCORING_RULES,
}) {
  const rules = normalizeScoringRules(scoringRules);
  const { score: interviewScore, trend: interviewTrend } =
    computeInterviewScore(interviews);
  const resumeScore = computeResumeScore(resumeAnalysis);
  const skillScore = computeSkillScore(skillsAssessment);

  const overallScore = Math.max(
    0,
    Math.min(
      100,
      Math.round(
        interviewScore * rules.interviewWeight +
          resumeScore * rules.resumeWeight +
          skillScore * rules.skillWeight
      )
    )
  );

  const category = classifyCandidate({
    overallScore,
    interviewTrend,
    scoringRules: rules,
  });

  const { weakTechnicalAreas, communicationGaps, missingIndustrySkills } =
    identifyGaps({
      interviews,
      resumeAnalysis,
      skillsAssessment,
      targetRole,
    });

  const roadmap = await generatePersonalizedRoadmap({
    candidateType,
    targetRole,
    category,
    overallScore,
    weakTechnicalAreas,
    communicationGaps,
    missingIndustrySkills,
  });

  return {
    overallScore,
    category,
    componentScores: {
      interviewScore,
      resumeScore,
      skillScore,
    },
    weakTechnicalAreas,
    communicationGaps,
    missingIndustrySkills,
    roadmap,
    scoringRules: rules,
    evaluatedAt: new Date(),
  };
}

module.exports = {
  DEFAULT_SCORING_RULES,
  ROLE_BENCHMARKS,
  normalizeScoringRules,
  computeInterviewScore,
  computeResumeScore,
  computeSkillScore,
  classifyCandidate,
  identifyGaps,
  evaluatePlacementReadiness,
};
