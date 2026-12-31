"use client";

import { useEffect, useState } from "react";
import axiosInstance from "@/lib/axios";
import { RoleGuard } from "@/components/RoleGuard";
import { useAuth } from "@/hooks/useAuth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

interface StudentSummary {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  interviewsCount: number;
  averageScore: number | null;
  readinessScore: number | null;
  readinessCategory: string;
  targetRole: string;
  candidateType: string;
  arenaRank: string;
  arenaPoints: number;
  skillsCount: number;
}

interface MentorFeedbackItem {
  mentorName: string;
  comment: string;
  rating: number;
  createdAt: string;
}

interface StudentInterview {
  _id: string;
  domain: string;
  companyName?: string;
  score: number;
  duration: number;
  createdAt: string;
  finalReport?: {
    peakDifficulty?: string;
    summary?: string;
    companyEvaluation?: { verdict?: string; expectedBar?: number };
  };
  mentorFeedback?: MentorFeedbackItem[];
}

interface StudentDetail {
  student: {
    id: string;
    name: string;
    email: string;
    resumeAnalysis?: {
      experienceLevel?: string;
      skillsDetected?: string[];
      summary?: string;
    } | null;
  };
  interviews: StudentInterview[];
  readiness: {
    latestEvaluation?: {
      overallScore: number;
      category: string;
      weakTechnicalAreas: string[];
      communicationGaps: string[];
    };
  } | null;
  arena: {
    rank: string;
    totalPoints: number;
    currentStreak: number;
    challengesCompleted: number;
  } | null;
}

function MentorPortalContent() {
  const { hasPermission } = useAuth();
  const canGiveFeedback = hasPermission("mentor:give_feedback");

  const [students, setStudents] = useState<StudentSummary[]>([]);
  const [selected, setSelected] = useState<StudentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [feedbackDraft, setFeedbackDraft] = useState<Record<string, string>>({});
  const [ratingDraft, setRatingDraft] = useState<Record<string, number>>({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  useEffect(() => {
    axiosInstance
      .get("/api/mentor/students")
      .then((res) => setStudents(res.data.students || []))
      .catch((err) =>
        setError(err?.response?.data?.message || "Failed to load students.")
      )
      .finally(() => setLoading(false));
  }, []);

  const openStudent = async (id: string) => {
    try {
      setDetailLoading(true);
      setError("");
      setNotice("");
      const res = await axiosInstance.get(`/api/mentor/students/${id}`);
      setSelected(res.data);
    } catch (err: any) {
      setError(err?.response?.data?.message || "Could not load student details.");
    } finally {
      setDetailLoading(false);
    }
  };

  const submitFeedback = async (interviewId: string) => {
    const comment = (feedbackDraft[interviewId] || "").trim();
    const rating = ratingDraft[interviewId] || 4;
    if (comment.length < 5) {
      setError("Feedback must be at least 5 characters.");
      return;
    }
    try {
      setSubmittingId(interviewId);
      setError("");
      setNotice("");
      const res = await axiosInstance.post(
        `/api/mentor/interviews/${interviewId}/feedback`,
        { comment, rating }
      );
      setSelected((prev) =>
        prev
          ? {
              ...prev,
              interviews: prev.interviews.map((i) =>
                i._id === interviewId
                  ? { ...i, mentorFeedback: res.data.mentorFeedback }
                  : i
              ),
            }
          : prev
      );
      setFeedbackDraft((prev) => ({ ...prev, [interviewId]: "" }));
      setNotice("Feedback submitted successfully.");
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to submit feedback.");
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-primary mb-1">
          Mentor Portal
        </p>
        <h1 className="text-3xl font-black text-foreground">
          Student Performance & Feedback
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Review student interview progress, readiness gaps, and provide
          actionable coaching feedback.
        </p>
      </div>

      {error && (
        <div className="text-xs text-destructive bg-destructive/10 border border-destructive/20 px-4 py-3 rounded-xl">
          ⚠️ {error}
        </div>
      )}
      {notice && (
        <div className="text-xs text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-4 py-3 rounded-xl">
          ✅ {notice}
        </div>
      )}

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Student List */}
        <Card className="p-4 border border-border/60 space-y-3 lg:col-span-1">
          <p className="text-sm font-bold text-foreground">
            Students ({students.length})
          </p>
          {loading ? (
            <p className="text-xs text-muted-foreground py-4">Loading…</p>
          ) : students.length === 0 ? (
            <p className="text-xs text-muted-foreground py-4">
              No student accounts found yet.
            </p>
          ) : (
            <div className="space-y-2 max-h-[65vh] overflow-y-auto pr-1">
              {students.map((s) => (
                <button
                  key={s.id}
                  onClick={() => openStudent(s.id)}
                  className={`w-full text-left p-3 rounded-xl border transition-all ${
                    selected?.student.id === s.id
                      ? "border-primary bg-primary/5"
                      : "border-border/50 hover:border-primary/40"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-foreground truncate">
                      {s.name}
                    </p>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
                      {s.averageScore !== null ? `${s.averageScore}%` : "No scores"}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground truncate">
                    {s.email}
                  </p>
                  <div className="flex flex-wrap gap-2 mt-2 text-[10px] text-muted-foreground">
                    <span>🎤 {s.interviewsCount} interviews</span>
                    <span>🏆 {s.arenaRank}</span>
                    {s.readinessScore !== null && (
                      <span>🎯 {s.readinessScore}/100</span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </Card>

        {/* Student Detail & Feedback */}
        <div className="lg:col-span-2 space-y-4">
          {detailLoading ? (
            <Card className="p-10 text-center border border-border/50">
              <div className="w-8 h-8 mx-auto rounded-full border-4 border-primary border-t-transparent animate-spin" />
            </Card>
          ) : !selected ? (
            <Card className="p-10 text-center border border-dashed border-border">
              <p className="text-3xl mb-2">🧑‍🏫</p>
              <p className="text-sm font-semibold text-foreground">
                Select a student to inspect their performance
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                You can review completed interviews, readiness gaps, and leave
                structured mentor feedback.
              </p>
            </Card>
          ) : (
            <>
              <Card className="p-5 border border-border/60 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h2 className="text-xl font-black text-foreground">
                      {selected.student.name}
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      {selected.student.email}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs">
                    {selected.readiness?.latestEvaluation && (
                      <span className="px-3 py-1 rounded-full border border-primary/30 bg-primary/10 text-primary font-semibold">
                        {selected.readiness.latestEvaluation.category} (
                        {selected.readiness.latestEvaluation.overallScore}/100)
                      </span>
                    )}
                    {selected.arena && (
                      <span className="px-3 py-1 rounded-full border border-border bg-muted/40 text-foreground font-semibold">
                        {selected.arena.rank} · {selected.arena.totalPoints} pts
                      </span>
                    )}
                  </div>
                </div>
                {selected.student.resumeAnalysis?.skillsDetected?.length ? (
                  <div className="flex flex-wrap gap-1.5 pt-2 border-t border-border/40">
                    {selected.student.resumeAnalysis.skillsDetected
                      .slice(0, 10)
                      .map((skill) => (
                        <span
                          key={skill}
                          className="text-[11px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground"
                        >
                          {skill}
                        </span>
                      ))}
                  </div>
                ) : null}
              </Card>

              <div className="space-y-3">
                <p className="text-sm font-bold text-foreground">
                  Completed Interviews ({selected.interviews.length})
                </p>
                {selected.interviews.length === 0 ? (
                  <Card className="p-6 text-xs text-muted-foreground border border-border/50">
                    This student has not completed any mock interviews yet.
                  </Card>
                ) : (
                  selected.interviews.map((intv) => (
                    <Card
                      key={intv._id}
                      className="p-5 border border-border/60 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-foreground">
                            {intv.domain}{" "}
                            {intv.companyName && intv.companyName !== "Standard Interview"
                              ? `· ${intv.companyName}`
                              : ""}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {new Date(intv.createdAt).toLocaleDateString("en-IN", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })}{" "}
                            · {intv.duration} min · Peak{" "}
                            {intv.finalReport?.peakDifficulty || "Medium"}
                          </p>
                        </div>
                        <span className="text-sm font-black text-primary">
                          {intv.score}%
                        </span>
                      </div>

                      {intv.finalReport?.summary && (
                        <p className="text-xs text-muted-foreground">
                          {intv.finalReport.summary}
                        </p>
                      )}

                      {intv.mentorFeedback && intv.mentorFeedback.length > 0 && (
                        <div className="space-y-2 pt-2 border-t border-border/40">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                            Previous Mentor Feedback
                          </p>
                          {intv.mentorFeedback.map((fb, idx) => (
                            <div
                              key={idx}
                              className="p-3 rounded-xl bg-primary/[0.04] border border-primary/20 text-xs"
                            >
                              <div className="flex justify-between mb-1">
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
                          ))}
                        </div>
                      )}

                      {canGiveFeedback && (
                        <div className="pt-2 border-t border-border/40 space-y-2">
                          <textarea
                            rows={2}
                            value={feedbackDraft[intv._id] || ""}
                            onChange={(e) =>
                              setFeedbackDraft((prev) => ({
                                ...prev,
                                [intv._id]: e.target.value,
                              }))
                            }
                            placeholder="Write coaching feedback for this interview..."
                            className="w-full rounded-xl border border-border bg-background p-2.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                          />
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1 text-xs">
                              <span className="text-muted-foreground mr-1">
                                Rating:
                              </span>
                              {[1, 2, 3, 4, 5].map((r) => (
                                <button
                                  key={r}
                                  type="button"
                                  onClick={() =>
                                    setRatingDraft((prev) => ({
                                      ...prev,
                                      [intv._id]: r,
                                    }))
                                  }
                                  className={`text-sm ${
                                    (ratingDraft[intv._id] || 4) >= r
                                      ? "text-amber-500"
                                      : "text-muted-foreground/40"
                                  }`}
                                >
                                  ★
                                </button>
                              ))}
                            </div>
                            <Button
                              size="sm"
                              disabled={submittingId === intv._id}
                              onClick={() => submitFeedback(intv._id)}
                              className="rounded-full text-xs bg-gradient-to-r from-primary to-accent text-white font-semibold"
                            >
                              {submittingId === intv._id
                                ? "Saving…"
                                : "Submit Feedback"}
                            </Button>
                          </div>
                        </div>
                      )}
                    </Card>
                  ))
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function MentorPage() {
  return (
    <RoleGuard requiredPermission="mentor:view_students">
      <MentorPortalContent />
    </RoleGuard>
  );
}
