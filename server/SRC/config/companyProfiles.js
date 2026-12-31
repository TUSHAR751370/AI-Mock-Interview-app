const COMPANY_PROFILES = {
  standard: {
    id: "standard",
    name: "Standard Interview",
    shortName: "Standard",
    type: "General",
    icon: "🎯",
    tagline: "Balanced technical & communication round",
    defaultDifficulty: "Medium",
    expectedBar: 70,
    interviewStyle:
      "Conduct a balanced, supportive yet thorough technical interview covering conceptual understanding, practical experience, and clear communication.",
    questionPatterns: [
      "Core technical concepts and fundamentals",
      "Real-world application and project examples",
      "Problem-solving and edge-case reasoning",
    ],
    evaluationCriteria: [
      {
        name: "Technical Accuracy",
        weight: 40,
        metric: "technicalAccuracy",
        description: "Correctness and precision of technical explanations",
      },
      {
        name: "Problem-Solving Depth",
        weight: 30,
        metric: "problemSolvingDepth",
        description: "Ability to reason through trade-offs and edge cases",
      },
      {
        name: "Communication Clarity",
        weight: 30,
        metric: "communicationClarity",
        description: "Structured, concise, and clear answers",
      },
    ],
  },
  google: {
    id: "google",
    name: "Google",
    shortName: "Google",
    type: "Product-Based",
    icon: "🔍",
    tagline: "Deep technical rigor, algorithms & scalability",
    defaultDifficulty: "Hard",
    expectedBar: 82,
    interviewStyle:
      "Simulate a Google L4/L5 technical interviewer. Be analytical, precise, and push deeply on time/space complexity, scalability, edge cases, invariants, and architectural trade-offs. Avoid vague answers—probe the 'why' behind every design choice.",
    questionPatterns: [
      "Algorithmic complexity and optimization under constraints",
      "Large-scale distributed systems and reliability trade-offs",
      "Deep language/runtime internals and edge-case analysis",
      "Structured follow-ups probing failure modes at scale",
    ],
    evaluationCriteria: [
      {
        name: "Technical Depth & Internals",
        weight: 40,
        metric: "technicalAccuracy",
        description: "Deep mastery of core CS, complexity, and internals",
      },
      {
        name: "Scalability & System Thinking",
        weight: 40,
        metric: "problemSolvingDepth",
        description: "Structured reasoning on scale, bottlenecks, and trade-offs",
      },
      {
        name: "Precision & Thought Process",
        weight: 20,
        metric: "communicationClarity",
        description: "Clear articulation of assumptions and constraints",
      },
    ],
  },
  amazon: {
    id: "amazon",
    name: "Amazon",
    shortName: "Amazon",
    type: "Product-Based",
    icon: "📦",
    tagline: "Leadership Principles, ownership & system trade-offs",
    defaultDifficulty: "Medium",
    expectedBar: 78,
    interviewStyle:
      "Simulate an Amazon Bar Raiser interview. Blend technical problem-solving with Amazon Leadership Principles (Ownership, Customer Obsession, Dive Deep, Bias for Action, Deliver Results). Ask for concrete metrics, trade-offs, and end-to-end ownership.",
    questionPatterns: [
      "Dive Deep questions on production incidents and root causes",
      "Customer-centric technical trade-offs and latency/cost balance",
      "High-availability distributed design and operational excellence",
      "Behavioral STAR scenarios tied to ownership and measurable impact",
    ],
    evaluationCriteria: [
      {
        name: "Dive Deep & Technical Bar",
        weight: 35,
        metric: "technicalAccuracy",
        description: "Accuracy, metrics, and root-cause technical rigor",
      },
      {
        name: "Ownership & Trade-Offs",
        weight: 35,
        metric: "problemSolvingDepth",
        description: "End-to-end judgment balancing speed, cost, and scale",
      },
      {
        name: "STAR Structure & Clarity",
        weight: 30,
        metric: "communicationClarity",
        description: "Clear Situation-Task-Action-Result storytelling",
      },
    ],
  },
  microsoft: {
    id: "microsoft",
    name: "Microsoft",
    shortName: "Microsoft",
    type: "Product-Based",
    icon: "🪟",
    tagline: "Clean design, collaboration & strong fundamentals",
    defaultDifficulty: "Medium",
    expectedBar: 76,
    interviewStyle:
      "Simulate a Microsoft software engineering interviewer. Maintain a collaborative, thoughtful tone while checking for clean design principles, maintainability, testing mindset, accessibility/usability, and solid computer science fundamentals.",
    questionPatterns: [
      "Modular architecture, clean abstractions, and maintainability",
      "Debugging strategies, testing pyramids, and reliability",
      "Balanced API/system design with extensibility in mind",
      "Cross-team collaboration and design-review decision making",
    ],
    evaluationCriteria: [
      {
        name: "Core CS & Engineering Quality",
        weight: 35,
        metric: "technicalAccuracy",
        description: "Solid fundamentals, correctness, and code/design quality",
      },
      {
        name: "Design Clarity & Extensibility",
        weight: 35,
        metric: "problemSolvingDepth",
        description: "Maintainable abstractions and thoughtful trade-offs",
      },
      {
        name: "Collaborative Communication",
        weight: 30,
        metric: "communicationClarity",
        description: "Receptive, structured explanation of design decisions",
      },
    ],
  },
  meta: {
    id: "meta",
    name: "Meta",
    shortName: "Meta",
    type: "Product-Based",
    icon: "🌐",
    tagline: "Fast execution, product sense & high-scale architecture",
    defaultDifficulty: "Hard",
    expectedBar: 80,
    interviewStyle:
      "Simulate a Meta engineering interviewer. Focus on moving fast with pragmatic, high-scale architectures (feeds, real-time updates, caching, consistency). Probe product impact, latency, and rapid iteration under ambiguity.",
    questionPatterns: [
      "High-read/write social scale architecture and caching layers",
      "Pragmatic optimization for latency and user experience",
      "Ambiguous product requirements translated into technical specs",
      "Fast, decisive problem-solving with minimal hand-waving",
    ],
    evaluationCriteria: [
      {
        name: "Speed & Technical Precision",
        weight: 35,
        metric: "technicalAccuracy",
        description: "Sharp, accurate answers with practical details",
      },
      {
        name: "Scale & Product Sense",
        weight: 40,
        metric: "problemSolvingDepth",
        description: "Designing pragmatic systems for massive user bases",
      },
      {
        name: "Concise Signal",
        weight: 25,
        metric: "communicationClarity",
        description: "Direct, high-signal communication without fluff",
      },
    ],
  },
  tcs: {
    id: "tcs",
    name: "TCS",
    shortName: "TCS",
    type: "Service-Based",
    icon: "🏢",
    tagline: "Core fundamentals, SQL/OOP, SDLC & client readiness",
    defaultDifficulty: "Easy",
    expectedBar: 62,
    interviewStyle:
      "Simulate a TCS (Tata Consultancy Services) technical & HR panel interviewer. Keep the tone formal, encouraging, and focused on core programming fundamentals, OOP, DBMS/SQL, SDLC, project basics, adaptability, and polite, clear communication.",
    questionPatterns: [
      "Fundamental OOP, DBMS, SQL queries, and language basics",
      "Academic/personal project walkthrough and individual contribution",
      "SDLC, Agile basics, debugging, and testing fundamentals",
      "Adaptability, teamwork, and client communication readiness",
    ],
    evaluationCriteria: [
      {
        name: "Core Fundamentals",
        weight: 35,
        metric: "technicalAccuracy",
        description: "Clear grasp of basics in programming, OOP, and DBs",
      },
      {
        name: "Practical & Project Understanding",
        weight: 25,
        metric: "problemSolvingDepth",
        description: "Honest, practical grasp of projects and SDLC steps",
      },
      {
        name: "Communication & Professionalism",
        weight: 40,
        metric: "communicationClarity",
        description: "Polite, confident, and articulate client-ready communication",
      },
    ],
  },
  infosys: {
    id: "infosys",
    name: "Infosys",
    shortName: "Infosys",
    type: "Service-Based",
    icon: "💼",
    tagline: "Foundations, logical reasoning & learning agility",
    defaultDifficulty: "Easy",
    expectedBar: 60,
    interviewStyle:
      "Simulate an Infosys technical interviewer. Focus on strong foundational concepts, logical step-by-step problem-solving, clean explanations of past projects, database/programming basics, and willingness to learn new enterprise technologies quickly.",
    questionPatterns: [
      "Core concepts in chosen stack, OOP, and relational databases",
      "Step-by-step logical debugging and scenario-based questions",
      "Resume/project basics and challenges solved",
      "Learning agility and adaptability across enterprise stacks",
    ],
    evaluationCriteria: [
      {
        name: "Foundational Knowledge",
        weight: 35,
        metric: "technicalAccuracy",
        description: "Solid command of core CS and domain fundamentals",
      },
      {
        name: "Logical Reasoning",
        weight: 30,
        metric: "problemSolvingDepth",
        description: "Structured, step-by-step approach to scenarios",
      },
      {
        name: "Clarity & Learning Mindset",
        weight: 35,
        metric: "communicationClarity",
        description: "Clear, composed answers showing adaptability",
      },
    ],
  },
  startup: {
    id: "startup",
    name: "High-Growth Startup",
    shortName: "Startup",
    type: "Startup",
    icon: "🚀",
    tagline: "Practical shipping, debugging & project ownership",
    defaultDifficulty: "Medium",
    expectedBar: 72,
    interviewStyle:
      "Simulate a CTO / founding engineer at a fast-paced startup. Be direct, conversational, and intensely practical. Skip textbook trivia—focus on shipping real products end-to-end, debugging production issues, pragmatic MVP vs. scale trade-offs, and ownership of past projects.",
    questionPatterns: [
      "Real-world debugging scenarios and fast root-cause isolation",
      "Hands-on project architecture and decisions made under tight deadlines",
      "MVP speed vs. technical debt trade-offs",
      "Full-stack ownership from database schema to user experience",
    ],
    evaluationCriteria: [
      {
        name: "Practical Engineering",
        weight: 35,
        metric: "technicalAccuracy",
        description: "Real-world implementation knowledge over textbook theory",
      },
      {
        name: "Product Ownership & Grit",
        weight: 40,
        metric: "problemSolvingDepth",
        description: "Pragmatic trade-offs, shipping speed, and debugging instinct",
      },
      {
        name: "Directness & Collaboration",
        weight: 25,
        metric: "communicationClarity",
        description: "Clear, concise, low-ego technical discussion",
      },
    ],
  },
};

function getCompanyProfile(companyId = "standard") {
  if (!companyId || typeof companyId !== "string") {
    return COMPANY_PROFILES.standard;
  }
  const key = companyId.toLowerCase().trim();
  return COMPANY_PROFILES[key] || COMPANY_PROFILES.standard;
}

function listCompanyProfiles() {
  return Object.values(COMPANY_PROFILES).map((c) => ({
    id: c.id,
    name: c.name,
    shortName: c.shortName,
    type: c.type,
    icon: c.icon,
    tagline: c.tagline,
    defaultDifficulty: c.defaultDifficulty,
    expectedBar: c.expectedBar,
    questionPatterns: c.questionPatterns,
    evaluationCriteria: c.evaluationCriteria.map(({ name, weight }) => ({
      name,
      weight,
    })),
  }));
}

function evaluateCompanyVerdict({
  overallScore = 0,
  breakdown = {},
  companyProfile,
}) {
  const profile = companyProfile || COMPANY_PROFILES.standard;
  const expectedBar = profile.expectedBar || 70;
  const gapFromBar = overallScore - expectedBar;
  const meetsStandard = overallScore >= expectedBar;

  let verdict;
  if (overallScore >= expectedBar + 8) {
    verdict = "Exceeds Expectations (Strong Hire)";
  } else if (overallScore >= expectedBar) {
    verdict = "Meets Expectations (Hire)";
  } else if (overallScore >= expectedBar - 10) {
    verdict = "Borderline (Needs Sharpening)";
  } else {
    verdict = "Below Expectations (Not Ready Yet)";
  }

  const criteriaBreakdown = (profile.evaluationCriteria || []).map((c) => {
    const rawScore = Number(breakdown[c.metric]);
    const score = Number.isFinite(rawScore)
      ? Math.max(0, Math.min(100, Math.round(rawScore)))
      : overallScore;
    const status =
      score >= expectedBar + 5
        ? "Strong"
        : score >= expectedBar - 5
          ? "Meets"
          : "Needs Work";
    return {
      name: c.name,
      weight: c.weight,
      score,
      status,
    };
  });

  // Weighted company-adjusted score reflection (keep overallScore transparent)
  const companyFeedback = meetsStandard
    ? `Your performance (${overallScore}/100) meets ${profile.name}'s expected hiring bar (${expectedBar}/100) for a ${profile.type.toLowerCase()} interview environment.`
    : `Your performance (${overallScore}/100) is ${Math.abs(gapFromBar)} points below ${profile.name}'s expected hiring bar (${expectedBar}/100). Focus on ${
        criteriaBreakdown
          .slice()
          .sort((a, b) => a.score - b.score)[0]?.name || "core areas"
      } to close the gap.`;

  return {
    companyId: profile.id,
    companyName: profile.name,
    companyType: profile.type,
    expectedBar,
    meetsStandard,
    verdict,
    gapFromBar,
    companyFeedback,
    criteriaBreakdown,
  };
}

module.exports = {
  COMPANY_PROFILES,
  getCompanyProfile,
  listCompanyProfiles,
  evaluateCompanyVerdict,
};
