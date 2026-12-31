const Groq = require("groq-sdk");
const pdfjslib = require("pdfjs-dist/legacy/build/pdf.js");
const User = require("../models/user.js");

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY || process.env.GROK_API_KEY,
});

const GROQ_MODELS = [
  "openai/gpt-oss-120b",
  "openai/gpt-oss-20b",
  "qwen/qwen3.8-27b",
  "llama-3.3-70b-versatile",
];

async function callGroqWithFallback(messages, options = {}) {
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
      console.warn(`Groq model ${model} failed in resume: ${err.message || err}. Trying next model...`);
    }
  }
  throw lastErr || new Error("All Groq models failed");
}

const SKILL_KEYWORDS = [
  "JavaScript", "TypeScript", "React", "Next.js", "Node.js", "Express",
  "Python", "Django", "Flask", "FastAPI", "Java", "Spring", "C++", "C#",
  "HTML", "CSS", "Tailwind", "Redux", "GraphQL", "REST API",
  "SQL", "PostgreSQL", "MySQL", "MongoDB", "Redis", "Prisma", "Mongoose",
  "Docker", "Kubernetes", "AWS", "Azure", "GCP", "CI/CD", "Git", "Linux",
  "Machine Learning", "Data Science", "Pandas", "NumPy", "TensorFlow", "PyTorch",
  "System Design", "Microservices", "Agile", "Scrum"
];

async function extractTextFromPDF(buffer) {
  try {
    const uint8Array = new Uint8Array(buffer);
    const loadingTask = pdfjslib.getDocument({
      data: uint8Array,
      useWorkerFetch: false,
      isEvalSupported: false,
      useSystemFonts: true,
    });
    const pdf = await loadingTask.promise;
    let textContent = "";
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      const strings = content.items.map((item) => item.str || "");
      textContent += strings.join(" ") + "\n";
    }
    if (textContent.trim().length >= 30) {
      return textContent;
    }
  } catch (err) {
    console.warn("pdfjs-dist extraction warning:", err.message);
  }

  // Fallback for plain ASCII text streams inside PDF
  try {
    const raw = buffer.toString("binary");
    const matches = raw.match(/\(([^)]+)\)\s*Tj|\[([^\]]+)\]\s*TJ/g);
    if (matches && matches.length > 5) {
      return matches.map((m) => m.replace(/[()\[\]]|Tj|TJ/g, "")).join(" ");
    }
  } catch (_) {}

  return "";
}

function generateFallbackAnalysis(resumeText) {
  const lower = resumeText.toLowerCase();
  const detectedSkills = SKILL_KEYWORDS.filter((skill) =>
    lower.includes(skill.toLowerCase())
  );

  let experienceLevel = "Mid";
  if (lower.includes("senior") || lower.includes("lead") || lower.includes("architect") || lower.includes("5+ years") || lower.includes("7+ years")) {
    experienceLevel = "Senior";
  } else if (lower.includes("intern") || lower.includes("junior") || lower.includes("freshman") || lower.includes("student") || lower.includes("graduate")) {
    experienceLevel = "Junior";
  }

  const recommendations = [];

  if (detectedSkills.some((s) => ["JavaScript", "TypeScript", "Node.js", "Express", "Next.js"].includes(s))) {
    recommendations.push({
      label: "JavaScript/Node.js",
      reason: "Demonstrated strong background in full-stack JavaScript and server-side development.",
      confidence: 90,
    });
  }

  if (detectedSkills.some((s) => ["React", "HTML", "CSS", "Tailwind", "Redux"].includes(s))) {
    recommendations.push({
      label: "React",
      reason: "Extensive frontend experience with modern component architectures and state management.",
      confidence: 88,
    });
  }

  if (detectedSkills.some((s) => ["Python", "Django", "FastAPI", "Data Science", "Pandas", "Machine Learning"].includes(s))) {
    recommendations.push({
      label: detectedSkills.some((s) => ["Data Science", "Pandas", "Machine Learning"].includes(s)) ? "Data Science" : "Python",
      reason: "Solid programming and problem-solving experience with Python frameworks and libraries.",
      confidence: 85,
    });
  }

  if (detectedSkills.some((s) => ["SQL", "PostgreSQL", "MySQL", "MongoDB", "Redis"].includes(s))) {
    recommendations.push({
      label: "Database Design",
      reason: "Experience in data persistence, relational/NoSQL modeling, and querying.",
      confidence: 82,
    });
  }

  if (detectedSkills.some((s) => ["Docker", "Kubernetes", "AWS", "CI/CD", "Linux"].includes(s))) {
    recommendations.push({
      label: "DevOps",
      reason: "Familiarity with containerization, cloud infrastructure, and deployment pipelines.",
      confidence: 80,
    });
  }

  if (recommendations.length < 3) {
    recommendations.push({
      label: "General",
      reason: "Well-rounded software engineering foundation suitable for general problem-solving sessions.",
      confidence: 75,
    });
  }

  return {
    summary: "Driven technical professional with hands-on software development experience across multiple tools and frameworks.",
    experienceLevel,
    skillsDetected: detectedSkills.slice(0, 12),
    strengths: [
      "Technical Problem Solving",
      "Full-Stack Development Capabilities",
      "Adaptability to Modern Tools and Frameworks",
    ],
    recommendedDomains: recommendations.slice(0, 3),
  };
}

const analyzeResume = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "No file uploaded", error: "No file uploaded" });
    }

    let resumeText = "";
    if (req.file.mimetype === "application/pdf") {
      resumeText = await extractTextFromPDF(req.file.buffer);
    } else {
      resumeText = req.file.buffer.toString("utf-8");
    }

    if (!resumeText || resumeText.trim().length < 20) {
      return res.status(400).json({
        message: "Failed to extract text from resume. Please ensure the file has selectable text (not an image scan).",
        error: "Failed to extract text from resume",
      });
    }

    const truncated = resumeText.slice(0, 6000);
    const prompt = `
You are an expert technical recruiter and career coach.
Analyze the following resume and respond ONLY with a valid JSON object. No text outside JSON.

Available interview domains: ${DOMAINS.join(", ")}

Resume text:
"""
${truncated}
"""

Respond with this exact JSON structure:
{
  "summary": "2-3 sentence professional summary of the candidate",
  "experienceLevel": "Junior" | "Mid" | "Senior",
  "skillsDetected": ["skill1", "skill2", "skill3"],
  "strengths": ["strength1", "strength2", "strength3"],
  "recommendedDomains": [
    {
      "label": "exact domain name from the available list",
      "reason": "one sentence why this domain fits them",
      "confidence": 85
    }
  ]
}

Rules:
- experienceLevel must be exactly "Junior", "Mid", or "Senior"
- skillsDetected: list up to 12 actual skills found in the resume
- strengths: list 3 specific professional strengths
- recommendedDomains: recommend 3 domains ordered by best fit, confidence is 0-100
- domain label must exactly match one from the available domains list
- confidence scores should be realistic and different for each domain
`.trim();

    let analysis = null;

    try {
      const response = await callGroqWithFallback(
        [{ role: "user", content: prompt }],
        { temperature: 0.7 }
      );

      const raw = response.choices?.[0]?.message?.content || "{}";
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        analysis = JSON.parse(jsonMatch[0]);
      }
    } catch (groqErr) {
      console.warn("Groq AI Error in analyzeResume (using fallback analysis):", groqErr.message || groqErr);
    }

    // Fallback if AI call failed or returned empty JSON
    if (!analysis || !analysis.recommendedDomains || analysis.recommendedDomains.length === 0) {
      analysis = generateFallbackAnalysis(resumeText);
    }

    // Ensure domains match available list
    if (analysis && analysis.recommendedDomains) {
      analysis.recommendedDomains = analysis.recommendedDomains.filter((d) =>
        DOMAINS.includes(d.label)
      );
      if (analysis.recommendedDomains.length === 0) {
        analysis.recommendedDomains = [
          {
            label: "General",
            reason: "Suitable for general software engineering interviews.",
            confidence: 80,
          },
        ];
      }
    }

    if (req.userId) {
      await User.findByIdAndUpdate(req.userId, {
        latestResumeAnalysis: {
          summary: analysis.summary || "",
          experienceLevel: analysis.experienceLevel || "Mid",
          skillsDetected: analysis.skillsDetected || [],
          strengths: analysis.strengths || [],
          recommendedDomains: analysis.recommendedDomains || [],
          analyzedAt: new Date(),
        },
      }).catch((saveErr) =>
        console.warn("Could not persist resume analysis:", saveErr.message)
      );
    }

    res.json({ analysis });
  } catch (error) {
    console.error("Error analyzing resume:", error);
    res.status(500).json({
      message: error.message || "Failed to analyze resume",
      error: error.message || "Internal server error",
    });
  }
};

module.exports = {
  analyzeResume,
};
