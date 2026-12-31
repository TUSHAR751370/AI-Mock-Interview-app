"use client";

import { useEffect, useState } from "react";
import axiosInstance from "@/lib/axios";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type CandidateType = "fresher" | "internship" | "experienced";
type ReadinessCategory =
  | "Placement Ready"
  | "High Potential Candidate"
  | "Needs Improvement";

interface SkillItem {
  name: string;
  proficiency: number;
}

interface ScoringRules {
  interviewWeight: number;
  resumeWeight: number;
  skillWeight: number;
  placementReadyThreshold: number;
  highPotentialThreshold: number;
}

interface Roadmap {
  summary: string;
  technologies: { name: string; priority: string; reason: string }[];
  projects: { title: string; description: string; skillsCovered: string[] }[];
  certifications: { name: string; provider: string; reason: string }[];
  interviewTopics: { topic: string; difficulty: string; reason: string }[];
}

interface ReadinessEvaluation {
  overallScore: number;
  category: ReadinessCategory;
  componentScores: {
    interviewScore: number;
    resumeScore: number;
    skillScore: number;
  };
  weakTechnicalAreas: string[];
  communicationGaps: string[];
  missingIndustrySkills: string[];
  roadmap: Roadmap;
  evaluatedAt?: string;
}

interface ReadinessSnapshot {
  overallScore: number;
  category: ReadinessCategory;
  componentScores: {
    interviewScore: number;
    resumeScore: number;
    skillScore: number;
  };
  interviewsCount: number;
  topRecommendation: string;
  recordedAt: string;
}

interface ReadinessProfile {
  candidateType: CandidateType;
  targetRole: string;
  skillsAssessment: SkillItem[];
  scoringRules: ScoringRules;
  latestEvaluation: ReadinessEvaluation;
  history: ReadinessSnapshot[];
}

const DEFAULT_SKILLS: SkillItem[] = [
  { name: "JavaScript", proficiency: 3 },
  { name: "React", proficiency: 3 },
  { name: "Node.js", proficiency: 3 },
  { name: "SQL", proficiency: 2 },
];

const categoryBadgeStyle: Record<ReadinessCategory, string> = {
  "Placement Ready":
    "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
  "High Potential Candidate":
    "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/30",
  "Needs Improvement":
    "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30",
};

const personaLabels: Record<CandidateType, { label: string; icon: string }> = {
  internship: { label: "Internship Seeker", icon: "🎓" },
  fresher: { label: "Fresher", icon: "🚀" },
  experienced: { label: "Experienced", icon: "💼" },
};

export function ReadinessPanel({
  onStartInterview,
}: {
  onStartInterview: (domain: string) => void;
}) {
  const [profile, setProfile] = useState<ReadinessProfile | null>(null);
  const [availableRoles, setAvailableRoles] = useState<string[]>([
    "Full-Stack Developer",
    "Frontend Developer",
    "Backend Developer",
    "Data Scientist",
    "DevOps Engineer",
    "General Software Engineer",
  ]);
  const [resumeAnalyzed, setResumeAnalyzed] = useState(false);
  const [interviewsCount, setInterviewsCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [evaluating, setEvaluating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Editable configuration state
  const [candidateType, setCandidateType] = useState<CandidateType>("fresher");
  const [targetRole, setTargetRole] = useState("Full-Stack Developer");
  const [skills, setSkills] = useState<SkillItem[]>(DEFAULT_SKILLS);
  const [newSkillName, setNewSkillName] = useState("");
  const [placementReadyThreshold, setPlacementReadyThreshold] = useState(78);
  const [highPotentialThreshold, setHighPotentialThreshold] = useState(58);
  const [showConfig, setShowConfig] = useState(false);

  const syncFromResponse = (data: any) => {
    const p: ReadinessProfile = data.profile;
    setProfile(p);
    setResumeAnalyzed(Boolean(data.resumeAnalyzed));
    setInterviewsCount(Number(data.interviewsCount || 0));
    if (Array.isArray(data.availableRoles) && data.availableRoles.length) {
      setAvailableRoles(data.availableRoles);
    }
    setCandidateType(p.candidateType || "fresher");
    setTargetRole(p.targetRole || "Full-Stack Developer");
    setSkills(
      p.skillsAssessment && p.skillsAssessment.length > 0
        ? p.skillsAssessment
        : DEFAULT_SKILLS
    );
    if (p.scoringRules) {
      setPlacementReadyThreshold(p.scoringRules.placementReadyThreshold ?? 78);
      setHighPotentialThreshold(p.scoringRules.highPotentialThreshold ?? 58);
    }
  };

  useEffect(() => {
    const fetchReadiness = async () => {
      try {
        setLoading(true);
        setError(null);
        const { data } = await axiosInstance.get("/api/readiness", {
          timeout: 45000,
        });
        syncFromResponse(data);
      } catch (err: any) {
        setError(
          err?.response?.data?.message ||
            "Could not load placement readiness. Please try again."
        );
      } finally {
        setLoading(false);
      }
    };
    fetchReadiness();
  }, []);

  const handleRecalculate = async () => {
    try {
      setEvaluating(true);
      setError(null);
      const { data } = await axiosInstance.post(
        "/api/readiness/evaluate",
        {
          candidateType,
          targetRole,
          skillsAssessment: skills,
          scoringRules: {
            interviewWeight: 0.45,
            resumeWeight: 0.25,
            skillWeight: 0.3,
            placementReadyThreshold,
            highPotentialThreshold,
          },
        },
        { timeout: 45000 }
      );
      syncFromResponse(data);
      setShowConfig(false);
    } catch (err: any) {
      setError(
        err?.response?.data?.message || "Failed to recalculate readiness."
      );
    } finally {
      setEvaluating(false);
    }
  };

  const addSkill = () => {
    const trimmed = newSkillName.trim();
    if (!trimmed) return;
    if (skills.some((s) => s.name.toLowerCase() === trimmed.toLowerCase())) {
      setNewSkillName("");
      return;
    }
    setSkills((prev) => [...prev, { name: trimmed, proficiency: 3 }]);
    setNewSkillName("");
  };

  const updateSkillProficiency = (name: string, proficiency: number) => {
    setSkills((prev) =>
      prev.map((s) => (s.name === name ? { ...s, proficiency } : s))
    );
  };

  const removeSkill = (name: string) => {
    setSkills((prev) => prev.filter((s) => s.name !== name));
  };

  if (loading) {
    return (
      <Card className="p-10 border border-border/50 text-center space-y-3">
        <div className="w-10 h-10 mx-auto rounded-full border-4 border-primary border-t-transparent animate-spin" />
        <p className="text-sm font-medium text-foreground">
          Calculating your AI Placement Readiness…
        </p>
        <p className="text-xs text-muted-foreground">
          Combining resume analysis, interview history, and skill benchmarks
        </p>
      </Card>
    );
  }

  const evalData = profile?.latestEvaluation;
  const history = profile?.history || [];
  const prevSnapshot =
    history.length >= 2 ? history[history.length - 2] : null;
  const scoreDelta =
    prevSnapshot && evalData
      ? evalData.overallScore - prevSnapshot.overallScore
      : null;

  return (
    <div className="space-y-6">
      {error && (
        <div className="text-xs text-destructive bg-destructive/10 border border-destructive/20 px-4 py-3 rounded-xl">
          ⚠️ {error}
        </div>
      )}

      {/* Top Readiness Summary Card */}
      {evalData && (
        <Card className="p-6 border border-border/60 bg-gradient-to-br from-primary/[0.03] to-accent/[0.03]">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={`text-xs font-bold px-3 py-1 rounded-full border ${categoryBadgeStyle[evalData.category]}`}
                >
                  {evalData.category}
                </span>
                <span className="text-xs px-2.5 py-1 rounded-full border border-border/60 bg-background text-muted-foreground font-medium">
                  {personaLabels[candidateType].icon}{" "}
                  {personaLabels[candidateType].label} · {targetRole}
                </span>
                {scoreDelta !== null && scoreDelta !== 0 && (
                  <span
                    className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                      scoreDelta > 0
                        ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                        : "bg-orange-500/10 text-orange-600 dark:text-orange-400"
                    }`}
                  >
                    {scoreDelta > 0 ? `+${scoreDelta}` : scoreDelta} pts vs last
                  </span>
                )}
              </div>

              <h3 className="text-xl font-black text-foreground">
                Placement Readiness Score: {evalData.overallScore}/100
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {evalData.roadmap?.summary}
              </p>
              <div className="flex flex-wrap gap-3 pt-1 text-xs text-muted-foreground">
                <span>
                  {resumeAnalyzed
                    ? "✅ Resume included"
                    : "⚠️ No resume analyzed yet"}
                </span>
                <span>
                  🎤 {interviewsCount} completed interview
                  {interviewsCount !== 1 ? "s" : ""}
                </span>
                <span>🛠 {skills.length} assessed skills</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row md:flex-col gap-2 flex-shrink-0">
              <Button
                onClick={handleRecalculate}
                disabled={evaluating}
                className="rounded-full bg-gradient-to-r from-primary to-accent hover:opacity-90 text-white font-semibold"
              >
                {evaluating ? "Updating…" : "🔄 Recalculate Readiness"}
              </Button>
              <Button
                variant="outline"
                onClick={() => setShowConfig((v) => !v)}
                className="rounded-full text-xs"
              >
                {showConfig
                  ? "Hide Assessment & Rules"
                  : "⚙️ Update Skills & Profile"}
              </Button>
            </div>
          </div>

          {/* Component Score Bars */}
          <div className="grid sm:grid-cols-3 gap-4 mt-6 pt-6 border-t border-border/50">
            {[
              {
                label: "Interview Performance (45%)",
                value: evalData.componentScores.interviewScore,
              },
              {
                label: "Resume Strength (25%)",
                value: evalData.componentScores.resumeScore,
              },
              {
                label: "Skill Assessment (30%)",
                value: evalData.componentScores.skillScore,
              },
            ].map((item) => (
              <div key={item.label}>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-muted-foreground font-medium">
                    {item.label}
                  </span>
                  <span className="font-bold text-foreground">
                    {item.value}%
                  </span>
                </div>
                <div className="h-2 bg-border rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-primary to-accent rounded-full transition-all duration-700"
                    style={{ width: `${item.value}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Profile, Skill Assessment & Configurable Scoring Rules */}
      {showConfig && (
        <Card className="p-6 border border-border/60 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-sm font-bold text-foreground">
                Candidate Profile, Skill Assessment & Scoring Rules
              </h4>
              <p className="text-xs text-muted-foreground">
                Customize your track, rate your skills (1–5), or tune
                classification thresholds.
              </p>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-foreground block mb-2">
                Candidate Category
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(["internship", "fresher", "experienced"] as const).map(
                  (type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setCandidateType(type)}
                      className={`px-3 py-2 rounded-xl border text-xs font-semibold transition-all ${
                        candidateType === type
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {personaLabels[type].icon} {personaLabels[type].label}
                    </button>
                  )
                )}
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground block mb-2">
                Target Role
              </label>
              <select
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                className="w-full h-9 rounded-xl border border-border bg-background px-3 text-xs text-foreground"
              >
                {availableRoles.map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Skill Assessment */}
          <div className="space-y-3">
            <label className="text-xs font-semibold text-foreground block">
              Skill Assessment (1 = Beginner, 5 = Expert)
            </label>
            <div className="flex gap-2">
              <Input
                value={newSkillName}
                onChange={(e) => setNewSkillName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addSkill()}
                placeholder="Add a skill (e.g., TypeScript, Docker, Python)"
                className="text-xs h-9"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addSkill}
              >
                + Add
              </Button>
            </div>

            <div className="grid sm:grid-cols-2 gap-2.5">
              {skills.map((skill) => (
                <div
                  key={skill.name}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-border/60 bg-muted/20"
                >
                  <span className="text-xs font-semibold text-foreground truncate">
                    {skill.name}
                  </span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => updateSkillProficiency(skill.name, lvl)}
                        className={`w-6 h-6 rounded-md text-[11px] font-bold transition-colors ${
                          skill.proficiency >= lvl
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {lvl}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => removeSkill(skill.name)}
                      className="ml-1 text-xs text-muted-foreground hover:text-destructive px-1"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Configurable Scoring Thresholds */}
          <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-border/40">
            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                Placement Ready Threshold ({placementReadyThreshold}%)
              </label>
              <input
                type="range"
                min={65}
                max={95}
                value={placementReadyThreshold}
                onChange={(e) =>
                  setPlacementReadyThreshold(Number(e.target.value))
                }
                className="w-full"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                High Potential Threshold ({highPotentialThreshold}%)
              </label>
              <input
                type="range"
                min={40}
                max={placementReadyThreshold - 5}
                value={highPotentialThreshold}
                onChange={(e) =>
                  setHighPotentialThreshold(Number(e.target.value))
                }
                className="w-full"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <Button
              onClick={handleRecalculate}
              disabled={evaluating}
              className="rounded-full bg-gradient-to-r from-primary to-accent text-white text-xs font-semibold px-6"
            >
              {evaluating ? "Saving & Evaluating…" : "Save & Evaluate"}
            </Button>
          </div>
        </Card>
      )}

      {/* Gap Analysis */}
      {evalData && (
        <div className="grid md:grid-cols-3 gap-4">
          <Card className="p-5 border border-border/50">
            <p className="text-sm font-bold text-foreground mb-3">
              🔧 Weak Technical Areas
            </p>
            {evalData.weakTechnicalAreas.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No major technical weaknesses detected yet.
              </p>
            ) : (
              <ul className="space-y-1.5 text-xs text-muted-foreground list-disc list-inside">
                {evalData.weakTechnicalAreas.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="p-5 border border-border/50">
            <p className="text-sm font-bold text-foreground mb-3">
              💬 Communication Gaps
            </p>
            {evalData.communicationGaps.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Strong communication clarity across sessions!
              </p>
            ) : (
              <ul className="space-y-1.5 text-xs text-muted-foreground list-disc list-inside">
                {evalData.communicationGaps.map((g, i) => (
                  <li key={i}>{g}</li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="p-5 border border-border/50">
            <p className="text-sm font-bold text-foreground mb-3">
              🧩 Missing Industry Skills
            </p>
            {evalData.missingIndustrySkills.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Your skills align well with {targetRole} benchmarks.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {evalData.missingIndustrySkills.map((skill) => (
                  <span
                    key={skill}
                    className="text-xs px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 font-medium"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Personalized Roadmap */}
      {evalData?.roadmap && (
        <div className="grid md:grid-cols-2 gap-4">
          <Card className="p-5 border border-border/50 space-y-3">
            <p className="text-sm font-bold text-foreground">
              🛠 Recommended Technologies
            </p>
            {evalData.roadmap.technologies.map((tech, i) => (
              <div
                key={i}
                className="p-3 rounded-xl bg-muted/30 border border-border/40"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold text-foreground">
                    {tech.name}
                  </span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                    {tech.priority} Priority
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">{tech.reason}</p>
              </div>
            ))}
          </Card>

          <Card className="p-5 border border-border/50 space-y-3">
            <p className="text-sm font-bold text-foreground">
              💻 Recommended Projects
            </p>
            {evalData.roadmap.projects.map((proj, i) => (
              <div
                key={i}
                className="p-3 rounded-xl bg-muted/30 border border-border/40"
              >
                <p className="text-xs font-bold text-foreground mb-1">
                  {proj.title}
                </p>
                <p className="text-xs text-muted-foreground mb-2">
                  {proj.description}
                </p>
                <div className="flex flex-wrap gap-1">
                  {proj.skillsCovered?.map((s) => (
                    <span
                      key={s}
                      className="text-[10px] px-2 py-0.5 rounded-full bg-background border border-border text-muted-foreground"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </Card>

          <Card className="p-5 border border-border/50 space-y-3">
            <p className="text-sm font-bold text-foreground">
              📜 Recommended Certifications
            </p>
            {evalData.roadmap.certifications.map((cert, i) => (
              <div
                key={i}
                className="p-3 rounded-xl bg-muted/30 border border-border/40"
              >
                <p className="text-xs font-bold text-foreground">
                  {cert.name}
                </p>
                <p className="text-[11px] text-primary font-medium mb-1">
                  {cert.provider}
                </p>
                <p className="text-xs text-muted-foreground">{cert.reason}</p>
              </div>
            ))}
          </Card>

          <Card className="p-5 border border-border/50 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-bold text-foreground">
                🎯 Priority Interview Topics
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onStartInterview("General")}
                className="rounded-full text-[11px] h-7"
              >
                Practice Now →
              </Button>
            </div>
            {evalData.roadmap.interviewTopics.map((topic, i) => (
              <div
                key={i}
                className="p-3 rounded-xl bg-muted/30 border border-border/40"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold text-foreground">
                    {topic.topic}
                  </span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full border border-border text-muted-foreground">
                    {topic.difficulty}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">{topic.reason}</p>
              </div>
            ))}
          </Card>
        </div>
      )}

      {/* Historical Readiness Evolution */}
      {history.length > 0 && (
        <Card className="p-5 border border-border/50 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-foreground">
                📈 Readiness History & Evolution
              </p>
              <p className="text-xs text-muted-foreground">
                Tracks how your readiness score and recommendations evolve over
                time
              </p>
            </div>
            <span className="text-xs text-muted-foreground">
              {history.length} snapshot{history.length !== 1 ? "s" : ""}
            </span>
          </div>
          <div className="space-y-2">
            {[...history]
              .reverse()
              .slice(0, 6)
              .map((snap, idx) => (
                <div
                  key={idx}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl border border-border/50 bg-muted/20 text-xs"
                >
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="font-bold text-foreground">
                      {snap.overallScore}/100
                    </span>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${categoryBadgeStyle[snap.category]}`}
                    >
                      {snap.category}
                    </span>
                    <span className="text-muted-foreground">
                      Focus: {snap.topRecommendation}
                    </span>
                  </div>
                  <div className="text-muted-foreground flex items-center gap-3">
                    <span>{snap.interviewsCount} interviews</span>
                    <span>
                      {new Date(snap.recordedAt).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                      })}
                    </span>
                  </div>
                </div>
              ))}
          </div>
        </Card>
      )}
    </div>
  );
}
