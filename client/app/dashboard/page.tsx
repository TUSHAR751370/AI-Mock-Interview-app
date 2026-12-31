"use client";

import { ArenaPanel } from "@/components/ArenaPanel";
import { ReadinessPanel } from "@/components/ReadinessPanel";
import { SecurityPanel } from "@/components/SecurityPanel";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";
import axiosInstance from "@/lib/axios";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";

interface Interview {
  id: string;
  date: string;
  score: number;
  duration: number;
  topic: string;
  company?: string;
  companyName?: string;
  companyType?: string;
  peakDifficulty?: string;
  meetsStandard?: boolean | null;
  verdict?: string;
  mentorFeedbackCount?: number;
}

interface DetailedInterview {
  _id: string;
  domain: string;
  companyName?: string;
  companyType?: string;
  score: number;
  duration: number;
  createdAt: string;
  finalReport?: {
    startingDifficulty?: string;
    peakDifficulty?: string;
    endingDifficulty?: string;
    summary?: string;
    strengths?: string[];
    weaknesses?: string[];
    recommendations?: string[];
    breakdown?: {
      technicalAccuracy: number;
      communicationClarity: number;
      problemSolvingDepth: number;
    };
    companyEvaluation?: {
      companyName?: string;
      expectedBar?: number;
      meetsStandard?: boolean;
      verdict?: string;
      companyFeedback?: string;
    };
  };
  progression?: {
    questionNumber: number;
    topic: string;
    difficulty: string;
    nextDifficulty: string;
    decision: string;
    score: number;
    isSkipped?: boolean;
    isRepeated?: boolean;
  }[];
  mentorFeedback?: {
    mentorName: string;
    comment: string;
    rating: number;
    createdAt: string;
  }[];
}

interface CompanyProfileOption {
  id: string;
  name: string;
  shortName: string;
  type: string;
  icon: string;
  tagline: string;
  defaultDifficulty: string;
  expectedBar: number;
}

const DEFAULT_COMPANY_PROFILES: CompanyProfileOption[] = [
  { id: "standard", name: "Standard Interview", shortName: "Standard", type: "General", icon: "🎯", tagline: "Balanced technical & communication round", defaultDifficulty: "Medium", expectedBar: 70 },
  { id: "google", name: "Google", shortName: "Google", type: "Product-Based", icon: "🔍", tagline: "Deep technical rigor, algorithms & scalability", defaultDifficulty: "Hard", expectedBar: 82 },
  { id: "amazon", name: "Amazon", shortName: "Amazon", type: "Product-Based", icon: "📦", tagline: "Leadership Principles, ownership & trade-offs", defaultDifficulty: "Medium", expectedBar: 78 },
  { id: "microsoft", name: "Microsoft", shortName: "Microsoft", type: "Product-Based", icon: "🪟", tagline: "Clean design, collaboration & fundamentals", defaultDifficulty: "Medium", expectedBar: 76 },
  { id: "meta", name: "Meta", shortName: "Meta", type: "Product-Based", icon: "🌐", tagline: "Fast execution & high-scale architecture", defaultDifficulty: "Hard", expectedBar: 80 },
  { id: "tcs", name: "TCS", shortName: "TCS", type: "Service-Based", icon: "🏢", tagline: "Core fundamentals, SQL/OOP & client readiness", defaultDifficulty: "Easy", expectedBar: 62 },
  { id: "infosys", name: "Infosys", shortName: "Infosys", type: "Service-Based", icon: "💼", tagline: "Foundations, logical reasoning & agility", defaultDifficulty: "Easy", expectedBar: 60 },
  { id: "startup", name: "High-Growth Startup", shortName: "Startup", type: "Startup", icon: "🚀", tagline: "Practical shipping, debugging & ownership", defaultDifficulty: "Medium", expectedBar: 72 },
];

interface ResumeAnalysis {
  summary: string;
  strengths: string[];
  recommendedDomains: { label: string; reason: string; confidence: number }[];
  experienceLevel: "Junior" | "Mid" | "Senior";
  skillsDetected: string[];
}

const INTERVIEW_DOMAINS = [
  {
    label: "JavaScript/Node.js",
    icon: "🟨",
    desc: "ES6+, async, Node runtime",
  },
  { label: "React", icon: "⚛️", desc: "Hooks, state, lifecycle" },
  { label: "Python", icon: "🐍", desc: "OOP, data structures, stdlib" },
  { label: "Data Science", icon: "📊", desc: "ML, pandas, statistics" },
  { label: "DevOps", icon: "⚙️", desc: "CI/CD, Docker, Kubernetes" },
  { label: "System Design", icon: "🏗️", desc: "Scalability, architecture" },
  { label: "Database Design", icon: "🗄️", desc: "SQL, NoSQL, indexing" },
  { label: "General", icon: "🎯", desc: "Behavioural & fundamentals" },
];
function ResumePanel({
  onDomainSelect,
}: {
  onDomainSelect: (d: string) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [analysis, setAnalysis] = useState<ResumeAnalysis | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<"upload" | "analyzing" | "results">(
    "upload",
  );
  const [analyzingStep, setAnalyzingStep] = useState(0);

  const analyzingSteps = [
    "Reading your resume…",
    "Detecting skills & technologies…",
    "Mapping to interview domains…",
    "Generating recommendations…",
  ];
  const handleFile = (f: File) => {
    const allowed = [
      "application/pdf",
      "text/plain",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ];
    if (!allowed.includes(f.type)) {
      setError("Please upload a PDF, DOC, DOCX, or TXT file.");
      return;
    }
    if (f.size > 5 * 1024 * 1024) {
      setError("File must be under 5MB.");
      return;
    }
    setFile(f);
    setError(null);
    setAnalysis(null);
    setStep("upload");
  };
  const handleAnalyze = async () => {
    if (!file) return;
    setStep("analyzing");
    setError(null);
    let idx = 0;
    const interval = setInterval(() => {
      idx = (idx + 1) % analyzingSteps.length;
      setAnalyzingStep(idx);
    }, 1100);
    try {
      const formData = new FormData();
      formData.append("resume", file);
      const { data } = await axiosInstance.post(
        "/api/resume/analyze",
        formData,
        {
          timeout: 60000,
        },
      );
      setAnalysis(data.analysis);
      setStep("results");
    } catch (error: any) {
      console.warn("Resume analysis error:", error);
      const errMsg =
        error?.response?.data?.message ||
        error?.response?.data?.error ||
        error?.message ||
        "Failed to analyze resume. Please try again.";
      setError(errMsg);
      setStep("upload");
    } finally {
      clearInterval(interval);
    }
  };
  const reset = () => {
    setFile(null);
    setAnalysis(null);
    setError(null);
    setStep("upload");
  };
  const levelColor = (l: string) =>
    l === "Senior"
      ? "text-purple-500"
      : l === "Mid"
        ? "text-blue-500"
        : "text-green-500";

  return (
    <Card className="border border-border/50 overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-border/40 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary/20 to-accent/20 border border-primary/20 flex items-center justify-center text-lg">
            📄
          </div>
          <div>
            <p className="text-sm font-bold text-foreground">
              AI Resume Analysis
            </p>
            <p className="text-xs text-muted-foreground">
              Upload your resume · Get domain recommendations
            </p>
          </div>
        </div>
        {step === "results" && (
          <button
            onClick={reset}
            className="text-xs text-muted-foreground hover:text-foreground border border-border/60 px-3 py-1 rounded-full transition-colors"
          >
            Upload new ↑
          </button>
        )}
      </div>

      <div className="p-5">
        {/* Upload */}
        {step === "upload" && (
          <div className="space-y-4">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                const f = e.dataTransfer.files[0];
                if (f) handleFile(f);
              }}
              onClick={() => fileRef.current?.click()}
              className={`relative border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all duration-200 ${
                dragging
                  ? "border-primary bg-primary/5 scale-[1.01]"
                  : file
                    ? "border-primary/40 bg-primary/[0.03]"
                    : "border-border/50 hover:border-primary/40 hover:bg-muted/30"
              }`}
            >
              <input
                ref={fileRef}
                type="file"
                accept=".pdf,.doc,.docx,.txt"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFile(f);
                }}
              />

              {file ? (
                <div className="flex items-center justify-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-2xl">
                    📋
                  </div>
                  <div className="text-left">
                    <p className="text-sm font-semibold text-foreground truncate max-w-[200px]">
                      {file.name}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {(file.size / 1024).toFixed(0)} KB ·{" "}
                      {file.type.includes("pdf") ? "PDF" : "Document"}
                    </p>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      reset();
                    }}
                    className="ml-1 w-7 h-7 rounded-full bg-muted hover:bg-muted/60 flex items-center justify-center text-xs text-muted-foreground flex-shrink-0"
                  >
                    ✕
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="text-4xl mb-3">☁️</div>
                  <p className="text-sm font-semibold text-foreground">
                    Drop your resume here
                  </p>
                  <p className="text-xs text-muted-foreground">
                    or click to browse · PDF, DOC, DOCX, TXT · Max 5 MB
                  </p>
                </div>
              )}
            </div>

            {error && (
              <p className="text-xs text-destructive bg-destructive/10 border border-destructive/20 px-3 py-2.5 rounded-xl">
                ⚠️ {error}
              </p>
            )}

            {!file && (
              <div className="grid grid-cols-2 gap-2">
                {[
                  {
                    icon: "🔍",
                    label: "Skills Detection",
                    desc: "Frameworks, languages, tools",
                  },
                  {
                    icon: "📊",
                    label: "Experience Level",
                    desc: "Junior / Mid / Senior",
                  },
                  {
                    icon: "🎯",
                    label: "Domain Matching",
                    desc: "Best-fit interview areas",
                  },
                  {
                    icon: "💪",
                    label: "Strength Analysis",
                    desc: "Your competitive edge",
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="flex items-start gap-2 p-3 rounded-xl bg-muted/30 border border-border/40"
                  >
                    <span className="text-base flex-shrink-0">{item.icon}</span>
                    <div>
                      <p className="text-xs font-semibold text-foreground">
                        {item.label}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {item.desc}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <Button
              onClick={handleAnalyze}
              disabled={!file}
              className="w-full rounded-xl bg-gradient-to-r from-primary to-accent hover:opacity-90 text-white font-semibold py-5 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              🤖 Analyse Resume with AI
            </Button>
          </div>
        )}

        {/* Analyzing */}
        {step === "analyzing" && (
          <div className="py-10 flex flex-col items-center gap-6">
            <div className="relative w-16 h-16">
              <div className="absolute inset-0 rounded-full border-4 border-primary/20" />
              <div className="absolute inset-0 rounded-full border-4 border-primary border-t-transparent animate-spin" />
              <div className="absolute inset-0 flex items-center justify-center text-2xl">
                🤖
              </div>
            </div>
            <div className="text-center space-y-1.5">
              <p className="text-sm font-bold text-foreground">
                Groq AI is reading your resume…
              </p>
              <p className="text-xs text-muted-foreground transition-all duration-300">
                {analyzingSteps[analyzingStep]}
              </p>
            </div>
            <div className="w-64 bg-border/50 rounded-full h-1.5 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-primary to-accent rounded-full animate-pulse"
                style={{ width: "70%" }}
              />
            </div>
            <p className="text-[11px] text-muted-foreground">
              This usually takes 5–10 seconds
            </p>
          </div>
        )}

        {/* Results */}
        {step === "results" && analysis && (
          <div className="space-y-5">
            {/* Summary */}
            <div className="p-4 bg-gradient-to-br from-primary/5 to-accent/5 border border-primary/20 rounded-xl">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-lg">🧠</span>
                <p className="text-xs font-bold text-foreground">AI Summary</p>
                <span
                  className={`ml-auto text-xs font-bold px-2 py-0.5 rounded-full border ${
                    analysis.experienceLevel === "Senior"
                      ? "bg-purple-500/10 text-purple-500 border-purple-500/20"
                      : analysis.experienceLevel === "Mid"
                        ? "bg-blue-500/10 text-blue-500 border-blue-500/20"
                        : "bg-green-500/10 text-green-600 border-green-500/20"
                  }`}
                >
                  {analysis.experienceLevel} Level
                </span>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {analysis.summary}
              </p>
            </div>

            {/* Skills */}
            {analysis.skillsDetected.length > 0 && (
              <div>
                <p className="text-xs font-bold text-foreground mb-2">
                  🛠 Skills Detected
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {analysis.skillsDetected.map((skill) => (
                    <span
                      key={skill}
                      className="text-xs bg-primary/10 text-primary border border-primary/20 px-2.5 py-0.5 rounded-full font-medium"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Recommended domains */}
            <div>
              <p className="text-xs font-bold text-foreground mb-2.5">
                🎯 Recommended Interview Domains
              </p>
              <div className="space-y-2">
                {analysis.recommendedDomains.map((rec, i) => {
                  const meta = INTERVIEW_DOMAINS.find(
                    (d) => d.label === rec.label,
                  );
                  return (
                    <button
                      key={rec.label}
                      onClick={() => onDomainSelect(rec.label)}
                      className="w-full flex items-center gap-3 p-3.5 rounded-xl border border-border/60 hover:border-primary hover:bg-primary/5 transition-all group text-left"
                    >
                      <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-muted/50 border border-border/40 flex items-center justify-center text-xl group-hover:border-primary/30 transition-colors">
                        {meta?.icon || "🎯"}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-0.5">
                          {i === 0 && (
                            <span className="text-[10px] bg-gradient-to-r from-primary to-accent text-white font-bold px-2 py-0.5 rounded-full">
                              TOP PICK
                            </span>
                          )}
                          <p className="text-sm font-semibold text-foreground truncate">
                            {rec.label}
                          </p>
                        </div>
                        <p className="text-xs text-muted-foreground truncate">
                          {rec.reason}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1 flex-shrink-0">
                        <p className="text-xs font-bold text-primary">
                          {rec.confidence}%
                        </p>
                        <div className="w-14 h-1.5 bg-border rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-primary to-accent rounded-full"
                            style={{ width: `${rec.confidence}%` }}
                          />
                        </div>
                      </div>
                      <span className="text-primary opacity-0 group-hover:opacity-100 transition-opacity text-sm ml-1">
                        →
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Strengths */}
            {analysis.strengths.length > 0 && (
              <div className="p-4 bg-green-500/5 border border-green-500/20 rounded-xl">
                <p className="text-xs font-bold text-green-600 dark:text-green-400 mb-2.5">
                  ✅ Your Strengths
                </p>
                <ul className="space-y-1.5">
                  {analysis.strengths.map((s) => (
                    <li
                      key={s}
                      className="text-xs text-muted-foreground flex items-start gap-2"
                    >
                      <span className="text-green-500 mt-0.5 flex-shrink-0">
                        •
                      </span>
                      {s}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <p className="text-[11px] text-muted-foreground text-center">
              Click any domain above to start a tailored interview session
            </p>
          </div>
        )}
      </div>
    </Card>
  );
}
const DashboardContent = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const historyRef = useRef<HTMLElement>(null);
  const { isLoggedIn, isLoading: authLoading, user } = useAuth();
  const [interviews, setIntervies] = useState<Interview[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [ShowDomainSelector, setShowDomainSelector] = useState(false);
  const [hoveredDomain, setHoveredDomain] = useState<string | null>(null);
  const [companies, setCompanies] = useState<CompanyProfileOption[]>(
    DEFAULT_COMPANY_PROFILES,
  );
  const [selectedCompany, setSelectedCompany] = useState<string>("standard");
  const [selectedDetail, setSelectedDetail] =
    useState<DetailedInterview | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [filterDomain, setFilterDomain] = useState<String>("All");
  const [activeTab, setActiveTab] = useState<
    "history" | "resume" | "readiness" | "arena" | "security"
  >("history");

  useEffect(() => {
    const tab = searchParams.get("tab");
    if (tab === "history") {
      setActiveTab("history");
      setTimeout(() => {
        historyRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 150);
    } else if (tab === "resume") {
      setActiveTab("resume");
    } else if (tab === "readiness") {
      setActiveTab("readiness");
    } else if (tab === "arena") {
      setActiveTab("arena");
    } else if (tab === "security") {
      setActiveTab("security");
    }
    if (searchParams.get("practice") === "true") {
      setShowDomainSelector(true);
    }
  }, [searchParams]);

  useEffect(() => {
    if (!authLoading && !isLoggedIn) {
      router.push("/login");
    }
  }, [isLoggedIn, authLoading, router]);

  useEffect(() => {
    if (isLoggedIn) {
      fetchInterviews();
      fetchCompanies();
    }
  }, [isLoggedIn]);

  const fetchCompanies = async () => {
    try {
      const res = await axiosInstance.get("/api/interview/companies");
      if (Array.isArray(res.data?.companies) && res.data.companies.length) {
        setCompanies(res.data.companies);
      }
    } catch {
      // Fallback profiles already loaded
    }
  };
  const fetchInterviews = async () => {
    try {
      setDataLoading(true);
      let res;
      try {
        res = await axiosInstance.get("/api/interviews");
      } catch (err: any) {
        if (err?.response?.status === 404) {
          res = await axiosInstance.get("/api/interview");
        } else {
          throw err;
        }
      }
      setIntervies(res.data.interviews || []);
    } catch (error) {
      console.error("Failed to fetch interviews:", error);
    } finally {
      setDataLoading(false);
    }
  };
  const handleSelectDomain = (domain: string, companyId?: string) => {
    const chosenCompany = companyId || selectedCompany || "standard";
    router.push(
      `/interview?domain=${encodeURIComponent(domain)}&company=${encodeURIComponent(chosenCompany)}`,
    );
  };

  const openInterviewDetails = async (id: string) => {
    try {
      setDetailLoading(true);
      let res;
      try {
        res = await axiosInstance.get(`/api/interview/${id}`);
      } catch (err: any) {
        if (err?.response?.status === 404) {
          res = await axiosInstance.get(`/api/interviews/${id}`);
        } else {
          throw err;
        }
      }
      setSelectedDetail(res.data.interview || null);
    } catch (err) {
      console.error("Failed to fetch interview details:", err);
    } finally {
      setDetailLoading(false);
    }
  };
  if (authLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-full border-4 border-primary border-t-transparent animate-spin" />
          <p className="text-sm text-muted-foreground">Loading…</p>
        </div>
      </div>
    );
  }
  if (!isLoggedIn) return null;

  const avgScore = interviews.length
    ? Math.round(
        interviews.reduce((s, i) => s + i.score, 0) / interviews.length,
      )
    : null;
  const totalMinutes = interviews.reduce((s, i) => s + i.duration, 0);
  const bestScore = interviews.length
    ? Math.max(...interviews.map((i) => i.score))
    : null;
  const recentScores = [...interviews].slice(-6).map((i) => i.score);
  const uniqueDomains = [
    "All",
    ...Array.from(new Set(interviews.map((i) => i.topic))),
  ];
  const filtered =
    filterDomain === "All"
      ? interviews
      : interviews.filter((i) => i.topic === filterDomain);

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12 space-y-8">
        {/* ── Header ── */}
        <section className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-sm text-muted-foreground font-medium mb-1">
              👋 Welcome back{user?.name ? `, ${user.name.split(" ")[0]}` : ""}
            </p>
            <h1 className="text-3xl md:text-4xl font-black text-foreground">
              Your Dashboard
            </h1>
          </div>
          <Button
            size="lg"
            onClick={() => setShowDomainSelector(true)}
            className="bg-gradient-to-r from-primary to-accent hover:opacity-90 text-white rounded-full px-6 font-semibold shadow-md hover:shadow-lg transition-all self-start sm:self-auto"
          >
            ⚡ New Interview
          </Button>
        </section>
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              label: "Total Sessions",
              value: interviews.length.toString(),
              sub: `${interviews.length} session${interviews.length !== 1 ? "s" : ""}`,
              icon: "📋",
            },
            {
              label: "Average Score",
              value: avgScore !== null ? `${avgScore}%` : "—",
              sub:
                avgScore !== null
                  ? avgScore >= 80
                    ? "Excellent 🔥"
                    : avgScore >= 60
                      ? "Good 👍"
                      : "Keep going 💪"
                  : "No data yet",
              icon: "📊",
              accent: true,
            },
            {
              label: "Best Score",
              value: bestScore !== null ? `${bestScore}%` : "—",
              sub: bestScore !== null ? "Personal best" : "No data yet",
              icon: "🏆",
            },
            {
              label: "Practice Time",
              value:
                totalMinutes >= 60
                  ? `${Math.floor(totalMinutes / 60)}h ${totalMinutes % 60}m`
                  : `${totalMinutes}m`,
              sub: "Total invested",
              icon: "⏱",
            },
          ].map((stat, i) => (
            <Card
              key={i}
              className={`p-5 border ${
                (stat as any).accent
                  ? "border-primary/30 bg-primary/[0.03]"
                  : "border-border/50"
              } hover:border-primary/40 transition-colors`}
            >
              <div className="flex items-start justify-between mb-3">
                <p className="text-xs text-muted-foreground font-medium">
                  {stat.label}
                </p>
                <span className="text-lg">{stat.icon}</span>
              </div>
              <p
                className={`text-2xl font-black mb-0.5 ${
                  (stat as any).accent
                    ? "bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent"
                    : "text-foreground"
                }`}
              >
                {stat.value}
              </p>
              <p className="text-xs text-muted-foreground">{stat.sub}</p>
            </Card>
          ))}
        </section>
        {recentScores.length >= 2 && (
          <Card className="p-5 border border-border/50">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-foreground mb-0.5">
                  Score Trend
                </p>
                <p className="text-xs text-muted-foreground">
                  Last {recentScores.length} sessions
                </p>
              </div>
              <div className="flex items-end gap-3">
                <MiniSparkline scores={recentScores} />
                <div className="text-right">
                  <p className="text-xs text-muted-foreground">Latest</p>
                  <p className="text-sm font-bold text-primary">
                    {recentScores[recentScores.length - 1]}%
                  </p>
                </div>
              </div>
            </div>
          </Card>
        )}
        <section id="sessions-history" ref={historyRef} className="scroll-mt-24">
          <div className="flex items-center gap-1 mb-6 border-b border-border/50 overflow-x-auto">
            {(
              ["history", "resume", "readiness", "arena", "security"] as const
            ).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-4 py-2.5 text-sm font-semibold border-b-2 -mb-px transition-all whitespace-nowrap ${
                  activeTab === tab
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab === "history"
                  ? "📋 Interview History"
                  : tab === "resume"
                    ? "📄 Resume Analysis"
                    : tab === "readiness"
                      ? "🎯 Placement Readiness"
                      : tab === "arena"
                        ? "🏆 Peer Arena"
                        : "🔐 Security"}
              </button>
            ))}
          </div>
          {activeTab === "history" && (
            <div>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
                <p className="text-sm text-muted-foreground">
                  Your recent practice sessions
                </p>
                {uniqueDomains.length > 1 && (
                  <div className="flex flex-wrap gap-2">
                    {uniqueDomains.map((d) => (
                      <button
                        key={d}
                        onClick={() => setFilterDomain(d)}
                        className={`text-xs px-3 py-1.5 rounded-full border font-medium transition-all ${
                          filterDomain === d
                            ? "bg-primary text-primary-foreground border-primary"
                            : "border-border text-muted-foreground hover:border-primary/50 hover:text-foreground"
                        }`}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {dataLoading ? (
                <div>
                  {[1, 2, 3].map((i) => (
                    <Card key={i} className="p-5 border border-border/50">
                      <div className="animate-pulse flex gap-4">
                        <div className="w-10 h-10 rounded-xl bg-muted flex-shrink-0" />
                        <div className="flex-1 space-y-2">
                          <div className="h-4 bg-muted rounded w-1/3" />
                          <div className="h-3 bg-muted rounded w-1/2" />
                        </div>
                        <div className="w-16 h-8 bg-muted rounded-full" />
                      </div>
                    </Card>
                  ))}
                </div>
              ) : filtered.length === 0 && interviews.length === 0 ? (
                <Card className="p-12 text-center border-2 border-dashed border-border">
                  <div className="text-5xl mb-4">📝</div>
                  <h3 className="text-lg font-bold text-foreground mb-2">
                    No sessions yet
                  </h3>
                  <p className="text-sm text-muted-foreground mb-5 max-w-xs mx-auto">
                    Start a practice interview or upload your resume for
                    personalised domain suggestions.
                  </p>
                  <div className="flex flex-col sm:flex-row gap-2 justify-center">
                    <Button
                      onClick={() => setShowDomainSelector(true)}
                      className="bg-gradient-to-r from-primary to-accent hover:opacity-90 text-white rounded-full px-5 text-sm"
                    >
                      ⚡ Start Interview
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => setActiveTab("resume")}
                      className="rounded-full px-5 text-sm"
                    >
                      📄 Analyse Resume
                    </Button>
                  </div>
                </Card>
              ) : filtered.length === 0 ? (
                <Card className="p-8 text-center border border-border/50">
                  <p className="text-muted-foreground text-sm">
                    No sessions for "{filterDomain}"
                  </p>
                </Card>
              ) : (
                <div>
                  {[...filtered].reverse().map((interview) => {
                    const meta = INTERVIEW_DOMAINS.find(
                      (d) => d.label === interview.topic,
                    );
                    return (
                      <Card
                        key={interview.id}
                        className="p-5 border border-border/50 hover:border-primary/40 hover:shadow-sm transition-all group"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                          <div className="w-11 h-11 rounded-xl bg-muted/50 border border-border/60 flex items-center justify-center text-xl flex-shrink-0 group-hover:border-primary/30 transition-colors">
                            {meta?.icon || "🎯"}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1 flex-wrap">
                              <p className="font-semibold text-foreground text-sm truncate">
                                {interview.topic}
                              </p>
                              <ScoreBadge score={interview.score} />
                              {interview.company &&
                                interview.company !== "standard" && (
                                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                                    {interview.companyName || interview.company}
                                  </span>
                                )}
                              {interview.meetsStandard === true && (
                                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                                  Met Bar
                                </span>
                              )}
                              {interview.meetsStandard === false &&
                                interview.company &&
                                interview.company !== "standard" && (
                                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20">
                                    Below Bar
                                  </span>
                                )}
                              {(interview.mentorFeedbackCount || 0) > 0 && (
                                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                                  🧑‍🏫 {interview.mentorFeedbackCount} feedback
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-muted-foreground">
                              <span>
                                📅{" "}
                                {new Date(interview.date).toLocaleDateString(
                                  "en-IN",
                                  {
                                    day: "numeric",
                                    month: "short",
                                    year: "numeric",
                                  },
                                )}
                              </span>
                              <span>⏱ {interview.duration} min</span>
                            </div>
                          </div>
                          <div className="hidden md:flex flex-col items-end gap-1 w-28">
                            <p className="text-xs text-muted-foreground">
                              Score
                            </p>
                            <div className="w-full h-1.5 bg-border rounded-full overflow-hidden">
                              <div
                                className="h-full bg-gradient-to-r from-primary to-accent rounded-full"
                                style={{ width: `${interview.score}%` }}
                              />
                            </div>
                            <p className="text-xs font-semibold text-foreground">
                              {interview.score}%
                            </p>
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openInterviewDetails(interview.id)}
                              className="rounded-full text-xs border-border/60"
                            >
                              Details
                            </Button>
                            <Button
                              size="sm"
                              className="rounded-full text-xs bg-gradient-to-r from-primary to-accent hover:opacity-90 text-white"
                              onClick={() =>
                                handleSelectDomain(
                                  interview.topic,
                                  interview.company || "standard",
                                )
                              }
                            >
                              Retake
                            </Button>
                          </div>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              )}
            </div>
          )}
          {activeTab === "resume" && (
            <ResumePanel onDomainSelect={handleSelectDomain} />
          )}
          {activeTab === "readiness" && (
            <ReadinessPanel onStartInterview={handleSelectDomain} />
          )}
          {activeTab === "arena" && <ArenaPanel />}
          {activeTab === "security" && <SecurityPanel />}
        </section>
      </div>
      {ShowDomainSelector && (
        <div
          className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowDomainSelector(false);
          }}
        >
          <Card className="w-full max-w-2xl p-6 border border-border shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between mb-5">
              <div>
                <h2 className="text-xl font-black text-foreground mb-1">
                  Start AI Recruiter Simulator
                </h2>
                <p className="text-sm text-muted-foreground">
                  Choose a company hiring style and technical domain
                </p>
              </div>
              <button
                onClick={() => setShowDomainSelector(false)}
                className="w-8 h-8 rounded-full bg-muted hover:bg-muted/80 flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors text-sm"
              >
                ✕
              </button>
            </div>

            {/* Step 1: Company Profile */}
            <div className="mb-5">
              <div className="flex items-center justify-between mb-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  1. Company Interview Style
                </p>
                {(() => {
                  const active = companies.find((c) => c.id === selectedCompany);
                  return active ? (
                    <span className="text-[11px] font-medium text-primary">
                      {active.type} · Starts {active.defaultDifficulty} · Bar{" "}
                      {active.expectedBar}%
                    </span>
                  ) : null;
                })()}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {companies.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedCompany(c.id)}
                    className={`p-2.5 rounded-xl border text-left transition-all ${
                      selectedCompany === c.id
                        ? "border-primary bg-primary/10 shadow-sm"
                        : "border-border/60 hover:border-primary/40"
                    }`}
                  >
                    <div className="flex items-center gap-1.5 mb-0.5">
                      <span className="text-sm">{c.icon}</span>
                      <span className="text-xs font-bold text-foreground truncate">
                        {c.shortName}
                      </span>
                    </div>
                    <p className="text-[10px] text-muted-foreground truncate">
                      {c.type}
                    </p>
                  </button>
                ))}
              </div>
              {(() => {
                const active = companies.find((c) => c.id === selectedCompany);
                return active ? (
                  <p className="text-xs text-muted-foreground mt-2 px-3 py-2 rounded-lg bg-muted/40 border border-border/40">
                    {active.icon} <strong className="text-foreground">{active.name}:</strong>{" "}
                    {active.tagline}
                  </p>
                ) : null;
              })()}
            </div>

            {/* Step 2: Domain */}
            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2.5">
              2. Pick a Domain to Launch
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-5">
              {INTERVIEW_DOMAINS.map((domain) => (
                <button
                  key={domain.label}
                  onMouseEnter={() => setHoveredDomain(domain.label)}
                  onMouseLeave={() => setHoveredDomain(null)}
                  onClick={() => {
                    setShowDomainSelector(false);
                    handleSelectDomain(domain.label);
                  }}
                  className={`flex items-center gap-3 p-3.5 rounded-xl border text-left transition-all duration-150 ${
                    hoveredDomain === domain.label
                      ? "border-primary bg-primary/5 shadow-sm"
                      : "border-border/60 hover:border-primary/40"
                  }`}
                >
                  <span className="text-2xl flex-shrink-0">{domain.icon}</span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate">
                      {domain.label}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">
                      {domain.desc}
                    </p>
                  </div>
                  <span
                    className={`ml-auto text-primary transition-opacity text-xs ${hoveredDomain === domain.label ? "opacity-100" : "opacity-0"}`}
                  >
                    →
                  </span>
                </button>
              ))}
            </div>

            <Button
              variant="ghost"
              className="w-full rounded-xl text-muted-foreground hover:text-foreground text-sm"
              onClick={() => setShowDomainSelector(false)}
            >
              Cancel
            </Button>
          </Card>
        </div>
      )}
      {/* Past Interview Details & Mentor Feedback Modal */}
      {(detailLoading || selectedDetail) && (
        <div
          className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !detailLoading) {
              setSelectedDetail(null);
            }
          }}
        >
          <Card className="w-full max-w-2xl p-6 border border-border shadow-2xl max-h-[88vh] overflow-y-auto space-y-5">
            {detailLoading && !selectedDetail ? (
              <div className="py-10 text-center space-y-2">
                <div className="w-8 h-8 mx-auto rounded-full border-4 border-primary border-t-transparent animate-spin" />
                <p className="text-xs text-muted-foreground">
                  Loading interview report…
                </p>
              </div>
            ) : (
              selectedDetail && (
                <>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-xl font-black text-foreground">
                        {selectedDetail.domain} Report
                      </h2>
                      <p className="text-xs text-muted-foreground">
                        {selectedDetail.companyName || "Standard Interview"} ·{" "}
                        {new Date(selectedDetail.createdAt).toLocaleDateString(
                          "en-IN",
                          { day: "numeric", month: "short", year: "numeric" },
                        )}{" "}
                        · {selectedDetail.duration} min
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <ScoreBadge score={selectedDetail.score} />
                      <button
                        onClick={() => setSelectedDetail(null)}
                        className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-sm text-muted-foreground"
                      >
                        ✕
                      </button>
                    </div>
                  </div>

                  {selectedDetail.finalReport?.summary && (
                    <p className="text-xs text-muted-foreground leading-relaxed bg-muted/30 p-3 rounded-xl border border-border/40">
                      {selectedDetail.finalReport.summary}
                    </p>
                  )}

                  {selectedDetail.finalReport?.companyEvaluation?.verdict && (
                    <div className="p-3.5 rounded-xl border border-primary/25 bg-primary/[0.04] space-y-1">
                      <p className="text-xs font-bold text-foreground">
                        {selectedDetail.finalReport.companyEvaluation.companyName}:{" "}
                        <span className="text-primary">
                          {selectedDetail.finalReport.companyEvaluation.verdict}
                        </span>
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {
                          selectedDetail.finalReport.companyEvaluation
                            .companyFeedback
                        }
                      </p>
                    </div>
                  )}

                  {selectedDetail.finalReport?.breakdown && (
                    <div className="grid grid-cols-3 gap-2.5">
                      {[
                        {
                          label: "Technical",
                          val: selectedDetail.finalReport.breakdown
                            .technicalAccuracy,
                        },
                        {
                          label: "Communication",
                          val: selectedDetail.finalReport.breakdown
                            .communicationClarity,
                        },
                        {
                          label: "Problem Solving",
                          val: selectedDetail.finalReport.breakdown
                            .problemSolvingDepth,
                        },
                      ].map((m) => (
                        <div
                          key={m.label}
                          className="p-3 rounded-xl border border-border/50 text-center"
                        >
                          <p className="text-lg font-black text-foreground">
                            {m.val}%
                          </p>
                          <p className="text-[10px] text-muted-foreground">
                            {m.label}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {selectedDetail.progression &&
                    selectedDetail.progression.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-xs font-bold text-foreground">
                          Adaptive Difficulty Progression
                        </p>
                        {selectedDetail.progression.map((step) => (
                          <div
                            key={step.questionNumber}
                            className="flex items-center justify-between text-xs p-2.5 rounded-xl border border-border/40 bg-muted/20"
                          >
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold">
                                Q{step.questionNumber}
                              </span>
                              <span className="text-muted-foreground">
                                {step.topic}
                              </span>
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-background border border-border">
                                {step.difficulty} → {step.nextDifficulty}
                              </span>
                              {step.isSkipped && (
                                <span className="text-[10px] text-muted-foreground">
                                  (Skipped)
                                </span>
                              )}
                              {step.isRepeated && (
                                <span className="text-[10px] text-amber-600">
                                  (Repeated)
                                </span>
                              )}
                            </div>
                            <span className="font-bold text-foreground">
                              {step.score}/100
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                  <div className="space-y-2 pt-2 border-t border-border/40">
                    <p className="text-xs font-bold text-foreground">
                      🧑‍🏫 Mentor Feedback
                    </p>
                    {selectedDetail.mentorFeedback &&
                    selectedDetail.mentorFeedback.length > 0 ? (
                      selectedDetail.mentorFeedback.map((fb, idx) => (
                        <div
                          key={idx}
                          className="p-3.5 rounded-xl bg-blue-500/[0.05] border border-blue-500/25 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-foreground">
                              {fb.mentorName}
                            </span>
                            <span className="text-amber-500 font-semibold">
                              {"★".repeat(fb.rating)}
                              {"☆".repeat(5 - fb.rating)}
                            </span>
                          </div>
                          <p className="text-foreground/90">{fb.comment}</p>
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-muted-foreground">
                        No mentor feedback on this session yet.
                      </p>
                    )}
                  </div>

                  <div className="flex justify-end">
                    <Button
                      variant="outline"
                      onClick={() => setSelectedDetail(null)}
                      className="rounded-full text-xs"
                    >
                      Close
                    </Button>
                  </div>
                </>
              )
            )}
          </Card>
        </div>
      )}
    </div>
  );
};

function ScoreBadge({ score }: { score: number }) {
  const color =
    score >= 80
      ? "bg-green-500/10 text-green-600 border-green-500/20 dark:text-green-400"
      : score >= 60
        ? "bg-blue-500/10 text-blue-600 border-blue-500/20 dark:text-blue-400"
        : "bg-orange-500/10 text-orange-600 border-orange-500/20 dark:text-orange-400";
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-xs font-bold ${color}`}
    >
      {score >= 80 ? "🟢" : score >= 60 ? "🔵" : "🟠"} {score}%
    </span>
  );
}
function MiniSparkline({ scores }: { scores: number[] }) {
  if (scores.length < 2) return null;
  const max = Math.max(...scores, 100);
  const min = Math.min(...scores, 0);
  const range = max - min || 1;
  const w = 80,
    h = 28;
  const pts = scores
    .map(
      (s, i) =>
        `${(i / (scores.length - 1)) * w},${h - ((s - min) / range) * h}`,
    )
    .join(" ");
  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      className="overflow-visible"
    >
      <polyline
        points={pts}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className="text-primary"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {scores.map((s, i) => {
        const x = (i / (scores.length - 1)) * w;
        const y = h - ((s - min) / range) * h;
        return (
          <circle key={i} cx={x} cy={y} r="2.5" className="fill-primary" />
        );
      })}
    </svg>
  );
}
const page = () => {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center">
          <div className="w-8 h-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
};

export default page;
