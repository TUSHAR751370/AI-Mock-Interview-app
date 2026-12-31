"use client";
import ChatContainer, {
  AdaptationDecision,
  DifficultyLevel,
  Message,
} from "@/components/ChatContainer";
import { InputBox } from "@/components/InputBox";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";
import axiosInstance from "@/lib/axios";
import { useRouter, useSearchParams } from "next/navigation";
import React, { useEffect, useState } from "react";

interface ProgressionStep {
  questionNumber: number;
  question: string;
  answer: string;
  topic: string;
  difficulty: DifficultyLevel;
  nextDifficulty: DifficultyLevel;
  decision: AdaptationDecision;
  decisionReason: string;
  quality: string;
  score: number;
  technicalAccuracy: number;
  clarity: number;
  depth: number;
  feedback: string;
  isSkipped: boolean;
  isRepeated: boolean;
}

interface CompanyInfo {
  id: string;
  name: string;
  shortName: string;
  type: string;
  icon: string;
  expectedBar: number;
  tagline?: string;
}

interface CompanyEvaluation {
  companyId: string;
  companyName: string;
  companyType: string;
  expectedBar: number;
  meetsStandard: boolean;
  verdict: string;
  gapFromBar: number;
  companyFeedback: string;
  criteriaBreakdown: {
    name: string;
    weight: number;
    score: number;
    status: string;
  }[];
}

interface FinalReport {
  overallScore: number;
  startingDifficulty: DifficultyLevel;
  endingDifficulty: DifficultyLevel;
  peakDifficulty: DifficultyLevel;
  summary: string;
  strengths: string[];
  weaknesses: string[];
  recommendations: string[];
  breakdown: {
    technicalAccuracy: number;
    communicationClarity: number;
    problemSolvingDepth: number;
  };
  skippedCount: number;
  repeatedCount: number;
  companyEvaluation?: CompanyEvaluation;
}

const DEFAULT_TOTAL_QUESTIONS = 5;

const domainEmoji: Record<string, string> = {
  JavaScript: "🟨",
  "JavaScript/Node.js": "🟨",
  React: "⚛️",
  Python: "🐍",
  "Data Science": "📊",
  DevOps: "⚙️",
  "System Design": "🏗️",
  "Database Design": "🗄️",
  General: "🎯",
};

const difficultyBadgeClass: Record<DifficultyLevel, string> = {
  Easy: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25",
  Medium: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25",
  Hard: "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/25",
};

const decisionArrow: Record<AdaptationDecision, string> = {
  increase: "↑",
  maintain: "→",
  decrease: "↓",
};

const InterviewContent = () => {
  const router = useRouter();
  const { isLoggedIn, isLoading: authLoading } = useAuth();
  const searchParams = useSearchParams();
  const domain = searchParams.get("domain") || "General";
  const companyParam = searchParams.get("company") || "standard";

  const [messages, setMessages] = useState<Message[]>([]);
  const [companyInfo, setCompanyInfo] = useState<CompanyInfo | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [sessionId, setSessionId] = useState<string>("");
  const [interviewScore, setInterviewScore] = useState<number | null>(null);
  const [isInterviewComplete, setIsInterviewComplete] = useState(false);
  const [questionsAnswered, setQuestionsAnswered] = useState(0);
  const [totalQuestions, setTotalQuestions] = useState(DEFAULT_TOTAL_QUESTIONS);
  const [currentDifficulty, setCurrentDifficulty] =
    useState<DifficultyLevel>("Medium");
  const [progression, setProgression] = useState<ProgressionStep[]>([]);
  const [finalReport, setFinalReport] = useState<FinalReport | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [showExitConfirm, setShowExitConfirm] = useState(false);

  useEffect(() => {
    if (!authLoading && !isLoggedIn) {
      router.push("/login");
    }
  }, [isLoggedIn, authLoading, router]);

  useEffect(() => {
    if (isLoggedIn) startInterview();
  }, [isLoggedIn]);

  useEffect(() => {
    if (isInterviewComplete) return;
    const t = setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [isInterviewComplete]);

  const postInterview = async (endpoint: string, payload: unknown) => {
    try {
      return await axiosInstance.post(`/api/interview/${endpoint}`, payload);
    } catch (err: any) {
      if (err?.response?.status === 404) {
        return await axiosInstance.post(`/api/interviews/${endpoint}`, payload);
      }
      throw err;
    }
  };

  const startInterview = async () => {
    try {
      setIsLoading(true);
      setProgression([]);
      setFinalReport(null);
      const { data } = await postInterview("start", {
        domain,
        company: companyParam,
      });
      if (data) {
        const startDiff: DifficultyLevel = data.difficulty || "Medium";
        if (data.company) setCompanyInfo(data.company);
        setSessionId(data.sessionId);
        setQuestionsAnswered(0);
        setTotalQuestions(data.totalQuestions || DEFAULT_TOTAL_QUESTIONS);
        setCurrentDifficulty(startDiff);
        setMessages([
          {
            id: "1",
            content: data.question || "Tell me about yourself",
            isUser: false,
            type: "question",
            difficulty: startDiff,
            timestamp: new Date(),
          },
        ]);
      }
    } catch (error: any) {
      console.warn("startInterview warning:", error?.message || error);
      const msg =
        error?.response?.data?.message ||
        error?.response?.data?.error ||
        "Connection error. Please check your network or server status.";
      setMessages([
        {
          id: "1",
          content: msg,
          isUser: false,
          timestamp: new Date(),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const formatTime = (s: number) =>
    `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

  const submitTurn = async (userMessage: string, isSkipped = false) => {
    if (!sessionId) return;
    if (!isSkipped && !userMessage.trim()) return;

    const displayMessage = isSkipped ? "[Skipped Question]" : userMessage;
    setMessages((prev) => [
      ...prev,
      {
        id: Date.now().toString(),
        content: displayMessage,
        isUser: true,
        type: "answer",
        isSkipped,
        timestamp: new Date(),
      },
    ]);
    setIsLoading(true);

    try {
      const { data } = await postInterview("submit-answer", {
        sessionId,
        answer: isSkipped ? "" : userMessage,
        isSkipped,
        domain,
        questionsAnswered,
      });
      if (data) {
        const newCount = data.questionsAnswered ?? questionsAnswered + 1;
        const nextDiff: DifficultyLevel = data.nextDifficulty || currentDifficulty;
        setQuestionsAnswered(newCount);
        setCurrentDifficulty(nextDiff);

        setMessages((prev) => [
          ...prev,
          {
            id: (Date.now() + 1).toString(),
            content:
              data.feedback ||
              "Good answer! Your response demonstrates solid understanding.",
            isUser: false,
            type: "feedback",
            difficulty: data.difficulty || currentDifficulty,
            decision: data.decision,
            decisionReason: data.decisionReason,
            isSkipped: Boolean(data.isSkipped),
            isRepeated: Boolean(data.isRepeated),
            timestamp: new Date(),
          },
        ]);

        if (data.isComplete || newCount >= totalQuestions) {
          setInterviewScore(data.score ?? data.finalReport?.overallScore ?? 75);
          if (Array.isArray(data.progression)) {
            setProgression(data.progression);
          }
          if (data.finalReport) {
            setFinalReport(data.finalReport);
          }
          setIsInterviewComplete(true);
        } else if (data.nextQuestion) {
          setTimeout(() => {
            setMessages((prev) => [
              ...prev,
              {
                id: (Date.now() + 2).toString(),
                content: data.nextQuestion,
                isUser: false,
                type: "question",
                difficulty: nextDiff,
                timestamp: new Date(),
              },
            ]);
          }, 400);
        }
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          content: "Connection error. Please try again.",
          isUser: false,
          timestamp: new Date(),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendMessage = (userMessage: string) => submitTurn(userMessage, false);
  const handleSkipQuestion = () => submitTurn("", true);
  const handleEndInterview = () => router.push("/dashboard");

  if (authLoading) return null;
  if (!isLoggedIn) return null;

  const score = interviewScore ?? 0;
  const scoreLabel =
    score >= 80
      ? {
          text: "Excellent! You're interview-ready 🚀",
          color: "text-green-600 dark:text-green-400",
        }
      : score >= 60
        ? {
            text: "Good effort! A few more sessions will get you there 💪",
            color: "text-blue-600 dark:text-blue-400",
          }
        : {
            text: "Keep practicing! Every session makes you stronger 🌟",
            color: "text-orange-600 dark:text-orange-400",
          };

  const breakdown = finalReport?.breakdown || {
    technicalAccuracy: score,
    communicationClarity: score,
    problemSolvingDepth: score,
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Sticky Header */}
      <div className="border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-16 z-30">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-3">
          <div className="flex items-center justify-between gap-4">
            {/* Left: Domain info */}
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary/20 to-accent/20 border border-primary/20 flex items-center justify-center text-xl flex-shrink-0">
                {domainEmoji[domain] || "🎯"}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-base font-bold text-foreground truncate">
                    {domain} Interview
                  </h1>
                  {!isInterviewComplete && (
                    <>
                      <span className="flex items-center gap-1 text-xs bg-green-500/10 text-green-600 dark:text-green-400 border border-green-500/20 px-2 py-0.5 rounded-full font-medium flex-shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                        Live
                      </span>
                      <span
                        className={`text-xs border px-2 py-0.5 rounded-full font-semibold flex-shrink-0 ${difficultyBadgeClass[currentDifficulty]}`}
                      >
                        {currentDifficulty}
                      </span>
                      {companyInfo && companyInfo.id !== "standard" && (
                        <span className="text-xs border border-primary/25 bg-primary/10 text-primary px-2 py-0.5 rounded-full font-semibold flex-shrink-0">
                          {companyInfo.icon} {companyInfo.shortName}
                        </span>
                      )}
                    </>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  {companyInfo && companyInfo.id !== "standard"
                    ? `${companyInfo.name} (${companyInfo.type}) · Expected Bar ${companyInfo.expectedBar}%`
                    : "Adaptive AI Mock Interview"}
                </p>
              </div>
            </div>

            {/* Center: Progress */}
            {!isInterviewComplete && (
              <div className="hidden sm:flex flex-col items-center gap-1.5">
                <ProgressDots
                  current={questionsAnswered}
                  total={totalQuestions}
                />
                <p className="text-xs text-muted-foreground">
                  Question {Math.min(questionsAnswered + 1, totalQuestions)} of{" "}
                  {totalQuestions}
                </p>
              </div>
            )}

            <div className="flex items-center gap-2 flex-shrink-0">
              {!isInterviewComplete && (
                <div className="hidden sm:flex items-center gap-1.5 bg-muted/50 border border-border/60 px-3 py-1.5 rounded-full">
                  <span className="text-xs text-muted-foreground">⏱</span>
                  <span className="text-sm font-mono font-semibold text-foreground tabular-nums">
                    {formatTime(elapsedSeconds)}
                  </span>
                </div>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  isInterviewComplete
                    ? handleEndInterview()
                    : setShowExitConfirm(true)
                }
                className="rounded-full text-xs border-border/60 hover:border-destructive/50 hover:text-destructive hover:bg-destructive/5 transition-colors"
              >
                {isInterviewComplete ? "Go to Dashboard" : "Exit"}
              </Button>
            </div>
          </div>

          {!isInterviewComplete && (
            <div className="sm:hidden mt-3">
              <div className="flex items-center justify-between text-xs text-muted-foreground mb-1.5">
                <span>
                  Q{Math.min(questionsAnswered + 1, totalQuestions)} of{" "}
                  {totalQuestions} · {currentDifficulty}
                </span>
                <span className="font-mono">{formatTime(elapsedSeconds)}</span>
              </div>
              <div className="h-1.5 bg-border rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-primary to-accent rounded-full transition-all duration-700"
                  style={{
                    width: `${(questionsAnswered / totalQuestions) * 100}%`,
                  }}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Exit confirmation modal */}
      {showExitConfirm && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <Card className="w-full max-w-sm p-6 border border-border space-y-4">
            <h3 className="text-lg font-bold text-foreground">
              End Interview Early?
            </h3>
            <p className="text-sm text-muted-foreground">
              Your current session will not be saved as a completed interview.
            </p>
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowExitConfirm(false)}
              >
                Continue
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={handleEndInterview}
              >
                Exit to Dashboard
              </Button>
            </div>
          </Card>
        </div>
      )}

      <div className="flex-1 max-w-4xl w-full mx-auto flex flex-col">
        {isInterviewComplete ? (
          <div className="flex-1 flex items-center justify-center p-4 md:p-8">
            <div className="w-full max-w-2xl space-y-5">
              {/* Score card */}
              <Card className="p-8 border border-border/60 text-center">
                <div className="text-3xl mb-3">🎉</div>
                <h2 className="text-2xl font-black text-foreground mb-1">
                  Adaptive Interview Complete!
                </h2>
                <p className="text-sm text-muted-foreground mb-8">
                  {finalReport?.summary || "Here's how you progressed"}
                </p>

                <ScoreRing score={score} />

                <p className={`text-sm font-semibold mt-6 ${scoreLabel.color}`}>
                  {scoreLabel.text}
                </p>
              </Card>

              {/* Stats row */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: "Questions", value: questionsAnswered, icon: "❓" },
                  {
                    label: "Peak Level",
                    value: finalReport?.peakDifficulty || currentDifficulty,
                    icon: "📈",
                  },
                  {
                    label: "Ending Level",
                    value: finalReport?.endingDifficulty || currentDifficulty,
                    icon: "🏁",
                  },
                  {
                    label: "Duration",
                    value: formatTime(elapsedSeconds),
                    icon: "⏱",
                  },
                ].map((stat, i) => (
                  <Card
                    key={i}
                    className="p-4 text-center border border-border/50"
                  >
                    <div className="text-lg mb-1">{stat.icon}</div>
                    <p className="text-base font-bold text-foreground">
                      {stat.value}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {stat.label}
                    </p>
                  </Card>
                ))}
              </div>

              {/* Company Hiring Standard Evaluation */}
              {finalReport?.companyEvaluation && (
                <Card
                  className={`p-6 border ${
                    finalReport.companyEvaluation.meetsStandard
                      ? "border-emerald-500/30 bg-emerald-500/[0.03]"
                      : "border-orange-500/30 bg-orange-500/[0.03]"
                  } space-y-4`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Company Hiring Standard ·{" "}
                        {finalReport.companyEvaluation.companyType}
                      </p>
                      <h3 className="text-lg font-black text-foreground">
                        {finalReport.companyEvaluation.companyName} Assessment
                      </h3>
                    </div>
                    <span
                      className={`text-xs font-bold px-3 py-1 rounded-full border self-start sm:self-auto ${
                        finalReport.companyEvaluation.meetsStandard
                          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30"
                          : "bg-orange-500/15 text-orange-700 dark:text-orange-400 border-orange-500/30"
                      }`}
                    >
                      {finalReport.companyEvaluation.verdict}
                    </span>
                  </div>

                  {/* Bar Comparison */}
                  <div>
                    <div className="flex justify-between text-xs mb-1.5">
                      <span className="text-muted-foreground">
                        Your Score:{" "}
                        <strong className="text-foreground">{score}%</strong>
                      </span>
                      <span className="text-muted-foreground">
                        Expected Bar:{" "}
                        <strong className="text-foreground">
                          {finalReport.companyEvaluation.expectedBar}%
                        </strong>{" "}
                        (
                        {finalReport.companyEvaluation.gapFromBar >= 0
                          ? `+${finalReport.companyEvaluation.gapFromBar}`
                          : finalReport.companyEvaluation.gapFromBar}{" "}
                        pts)
                      </span>
                    </div>
                    <div className="relative h-2.5 bg-border rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-1000 ${
                          finalReport.companyEvaluation.meetsStandard
                            ? "bg-emerald-500"
                            : "bg-orange-500"
                        }`}
                        style={{ width: `${Math.min(100, score)}%` }}
                      />
                      <div
                        className="absolute top-0 bottom-0 w-0.5 bg-foreground/80"
                        style={{
                          left: `${Math.min(
                            100,
                            finalReport.companyEvaluation.expectedBar,
                          )}%`,
                        }}
                        title={`Hiring Bar: ${finalReport.companyEvaluation.expectedBar}%`}
                      />
                    </div>
                  </div>

                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {finalReport.companyEvaluation.companyFeedback}
                  </p>

                  {finalReport.companyEvaluation.criteriaBreakdown?.length >
                    0 && (
                    <div className="grid sm:grid-cols-3 gap-2.5 pt-2 border-t border-border/40">
                      {finalReport.companyEvaluation.criteriaBreakdown.map(
                        (c) => (
                          <div
                            key={c.name}
                            className="p-3 rounded-xl bg-background/80 border border-border/50"
                          >
                            <div className="flex items-center justify-between gap-1 mb-1">
                              <span className="text-[11px] font-semibold text-foreground truncate">
                                {c.name}
                              </span>
                              <span className="text-[10px] text-muted-foreground flex-shrink-0">
                                {c.weight}%
                              </span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-black text-foreground">
                                {c.score}%
                              </span>
                              <span
                                className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                                  c.status === "Strong"
                                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                                    : c.status === "Meets"
                                      ? "bg-blue-500/10 text-blue-600 dark:text-blue-400"
                                      : "bg-orange-500/10 text-orange-600 dark:text-orange-400"
                                }`}
                              >
                                {c.status}
                              </span>
                            </div>
                          </div>
                        ),
                      )}
                    </div>
                  )}
                </Card>
              )}

              {/* Adaptive Progression Timeline */}
              {progression.length > 0 && (
                <Card className="p-6 border border-border/50">
                  <div className="flex items-center justify-between mb-4">
                    <p className="text-sm font-semibold text-foreground">
                      Difficulty & Performance Progression
                    </p>
                    {finalReport &&
                      (finalReport.skippedCount > 0 ||
                        finalReport.repeatedCount > 0) && (
                        <div className="flex gap-2 text-[11px]">
                          {finalReport.skippedCount > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
                              Skipped: {finalReport.skippedCount}
                            </span>
                          )}
                          {finalReport.repeatedCount > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400">
                              Repeated: {finalReport.repeatedCount}
                            </span>
                          )}
                        </div>
                      )}
                  </div>
                  <div className="space-y-3">
                    {progression.map((step) => (
                      <div
                        key={step.questionNumber}
                        className="p-3 rounded-xl border border-border/50 bg-muted/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold text-foreground">
                              Q{step.questionNumber}
                            </span>
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${difficultyBadgeClass[step.difficulty]}`}
                            >
                              {step.difficulty}
                            </span>
                            <span className="text-xs font-medium text-muted-foreground truncate">
                              {step.topic}
                            </span>
                            {step.isSkipped && (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
                                Skipped
                              </span>
                            )}
                            {step.isRepeated && (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400">
                                Repeated
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground mt-1 line-clamp-1">
                            {step.decisionReason}
                          </p>
                        </div>
                        <div className="flex items-center gap-3 flex-shrink-0">
                          <span className="text-xs font-mono font-semibold text-foreground">
                            {step.score}/100
                          </span>
                          <span className="text-xs font-semibold text-muted-foreground">
                            {decisionArrow[step.decision]} {step.nextDifficulty}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              )}

              {/* Score breakdown */}
              <Card className="p-6 border border-border/50">
                <p className="text-sm font-semibold text-foreground mb-4">
                  Performance Breakdown
                </p>
                {[
                  {
                    label: "Technical Accuracy",
                    pct: breakdown.technicalAccuracy,
                  },
                  {
                    label: "Communication Clarity",
                    pct: breakdown.communicationClarity,
                  },
                  {
                    label: "Problem-Solving Depth",
                    pct: breakdown.problemSolvingDepth,
                  },
                ].map((bar, i) => (
                  <div key={i} className="mb-3 last:mb-0">
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-muted-foreground">{bar.label}</span>
                      <span className="font-semibold text-foreground">
                        {bar.pct}%
                      </span>
                    </div>
                    <div className="h-1.5 bg-border rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-primary to-accent rounded-full transition-all duration-1000"
                        style={{ width: `${bar.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </Card>

              {/* Strengths, Weaknesses & Recommendations */}
              {finalReport && (
                <div className="grid sm:grid-cols-2 gap-4">
                  <Card className="p-5 border border-border/50">
                    <p className="text-sm font-semibold text-foreground mb-2">
                      💪 Strengths
                    </p>
                    <ul className="space-y-1.5 text-xs text-muted-foreground list-disc list-inside">
                      {finalReport.strengths.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </Card>
                  <Card className="p-5 border border-border/50">
                    <p className="text-sm font-semibold text-foreground mb-2">
                      🎯 Focus Areas
                    </p>
                    <ul className="space-y-1.5 text-xs text-muted-foreground list-disc list-inside">
                      {[...finalReport.weaknesses, ...finalReport.recommendations]
                        .slice(0, 4)
                        .map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                    </ul>
                  </Card>
                </div>
              )}

              {/* Actions */}
              <div className="grid grid-cols-2 gap-3">
                <Button
                  variant="outline"
                  onClick={() => {
                    setIsInterviewComplete(false);
                    setInterviewScore(null);
                    setQuestionsAnswered(0);
                    setMessages([]);
                    setElapsedSeconds(0);
                    startInterview();
                  }}
                  className="rounded-full border-border/60"
                >
                  🔄 Try Again
                </Button>
                <Button
                  onClick={handleEndInterview}
                  className="rounded-full bg-gradient-to-r from-primary to-accent hover:opacity-90 text-white font-semibold"
                >
                  Dashboard →
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <>
            <ChatContainer messages={messages} isLoading={isLoading} />
            <div className="border-t border-border/50 bg-background">
              <div className="max-w-4xl mx-auto px-4 pt-2">
                <p className="text-xs text-muted-foreground text-center">
                  💡 Tip: Strong answers increase difficulty; you can also click
                  Skip if you get stuck
                </p>
              </div>
              <InputBox
                onSend={handleSendMessage}
                onSkip={handleSkipQuestion}
                disabled={isLoading}
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
};

function ScoreRing({ score }: { score: number }) {
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;
  const color = score >= 80 ? "#22c55e" : score >= 60 ? "#3b82f6" : "#f97316";

  return (
    <div className="relative w-40 h-40 mx-auto">
      <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
        <circle
          cx="60"
          cy="60"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="8"
          className="text-border"
        />
        <circle
          cx="60"
          cy="60"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{
            transition: "stroke-dashoffset 1.2s cubic-bezier(0.4,0,0.2,1)",
          }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-4xl font-black text-foreground">{score}</span>
        <span className="text-xs text-muted-foreground font-semibold uppercase tracking-widest">
          Score
        </span>
      </div>
    </div>
  );
}

function ProgressDots({ current, total }: { current: number; total: number }) {
  return (
    <div className="flex items-center gap-2">
      {Array.from({ length: total }).map((_, i) => (
        <div
          key={i}
          className={`h-2 rounded-full transition-all duration-500 ${
            i < current
              ? "bg-gradient-to-r from-primary to-accent w-6"
              : i === current
                ? "bg-primary/40 w-4 animate-pulse"
                : "bg-border w-2"
          }`}
        />
      ))}
    </div>
  );
}

export default InterviewContent;
