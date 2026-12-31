"use client";

import { useEffect, useState } from "react";
import axiosInstance from "@/lib/axios";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

type ChallengeCategory = "HR" | "Technical" | "Aptitude" | "Domain-Specific";
type Cadence = "daily" | "weekly";
type ArenaView = "challenges" | "leaderboard" | "badges" | "history";

interface UserAttempt {
  score: number;
  pointsEarned: number;
  streakBonus: number;
  feedback: string;
  strengths: string[];
  improvements: string[];
  completedAt: string;
}

interface ArenaChallenge {
  _id: string;
  title: string;
  description: string;
  cadence: Cadence;
  periodKey: string;
  category: ChallengeCategory;
  domain: string;
  difficulty: "Easy" | "Medium" | "Hard";
  prompt: string;
  evaluationFocus: string[];
  maxPoints: number;
  expiresAt: string;
  participantCount: number;
  avgPeerScore: number;
  userAttempt: UserAttempt | null;
}

interface LeaderboardRow {
  position: number;
  userId: string;
  name: string;
  totalPoints: number;
  challengesCompleted: number;
  averageScore: number;
  currentStreak: number;
  rank: string;
  rankIcon: string;
  badgesCount: number;
  isCurrentUser: boolean;
}

interface BadgeInfo {
  id: string;
  name: string;
  icon: string;
  description: string;
  unlocked?: boolean;
  earnedAt?: string | null;
}

interface RankTier {
  name: string;
  minPoints: number;
  icon: string;
}

interface NextRankInfo {
  name: string;
  icon: string;
  minPoints: number;
  pointsNeeded: number;
  progressPct: number;
}

interface RankHistoryEntry {
  rank: string;
  position: number;
  totalPoints: number;
  challengeTitle: string;
  score: number;
  recordedAt: string;
}

interface ArenaStatsData {
  stats: {
    totalPoints: number;
    challengesCompleted: number;
    averageScore: number;
    bestScore: number;
    currentStreak: number;
    longestStreak: number;
    rank: string;
    categoryStats: {
      HR: { completed: number; totalScore: number };
      Technical: { completed: number; totalScore: number };
      Aptitude: { completed: number; totalScore: number };
      DomainSpecific: { completed: number; totalScore: number };
    };
    rankHistory: RankHistoryEntry[];
  };
  rankTier: RankTier;
  nextRank: NextRankInfo | null;
  rankTiers: RankTier[];
  rankPosition: number | null;
  totalParticipants: number;
  allBadges: BadgeInfo[];
  recentAttempts: {
    _id: string;
    score: number;
    pointsEarned: number;
    category: ChallengeCategory;
    cadence: Cadence;
    completedAt: string;
    challengeId?: { title: string; difficulty: string };
  }[];
}

const categoryIcon: Record<ChallengeCategory, string> = {
  HR: "💬",
  Technical: "⚙️",
  Aptitude: "🧮",
  "Domain-Specific": "🎯",
};

const difficultyStyle: Record<string, string> = {
  Easy: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25",
  Medium: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25",
  Hard: "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/25",
};

export function ArenaPanel() {
  const [view, setView] = useState<ArenaView>("challenges");
  const [challenges, setChallenges] = useState<ArenaChallenge[]>([]);
  const [periodInfo, setPeriodInfo] = useState<{
    dailyKey: string;
    weeklyKey: string;
  } | null>(null);
  const [statsData, setStatsData] = useState<ArenaStatsData | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardRow[]>([]);
  const [cadenceFilter, setCadenceFilter] = useState<Cadence>("daily");
  const [categoryFilter, setCategoryFilter] = useState<"All" | ChallengeCategory>("All");
  const [lbScope, setLbScope] = useState<"all" | "daily" | "weekly">("all");
  const [lbCategory, setLbCategory] = useState<"All" | ChallengeCategory>("All");

  const [loading, setLoading] = useState(true);
  const [lbLoading, setLbLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [activeChallenge, setActiveChallenge] = useState<ArenaChallenge | null>(null);
  const [answerText, setAnswerText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [newlyUnlocked, setNewlyUnlocked] = useState<BadgeInfo[]>([]);

  const loadArena = async () => {
    try {
      setLoading(true);
      setError(null);
      const [chRes, stRes, lbRes] = await Promise.all([
        axiosInstance.get("/api/arena/challenges", { timeout: 60000 }),
        axiosInstance.get("/api/arena/stats"),
        axiosInstance.get("/api/arena/leaderboard?scope=all&category=All"),
      ]);
      setChallenges(chRes.data.challenges || []);
      setPeriodInfo(chRes.data.periodInfo || null);
      setStatsData(stRes.data || null);
      setLeaderboard(lbRes.data.leaderboard || []);
    } catch (err: any) {
      setError(
        err?.response?.data?.message ||
          "Could not load Peer Challenge Arena. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadArena();
  }, []);

  const loadLeaderboard = async (
    scope: "all" | "daily" | "weekly",
    cat: "All" | ChallengeCategory
  ) => {
    try {
      setLbLoading(true);
      const res = await axiosInstance.get(
        `/api/arena/leaderboard?scope=${scope}&category=${encodeURIComponent(cat)}`
      );
      setLeaderboard(res.data.leaderboard || []);
    } catch {
      // keep previous list
    } finally {
      setLbLoading(false);
    }
  };

  useEffect(() => {
    if (!loading) {
      loadLeaderboard(lbScope, lbCategory);
    }
  }, [lbScope, lbCategory]);

  const handleSubmitChallenge = async () => {
    if (!activeChallenge || answerText.trim().length < 10) return;
    try {
      setSubmitting(true);
      setError(null);
      const { data } = await axiosInstance.post(
        `/api/arena/challenges/${activeChallenge._id}/submit`,
        { answer: answerText.trim() },
        { timeout: 45000 }
      );

      if (Array.isArray(data.newlyEarnedBadges) && data.newlyEarnedBadges.length) {
        setNewlyUnlocked(data.newlyEarnedBadges);
      }

      // Refresh arena state cleanly
      await loadArena();
      setActiveChallenge((prev) =>
        prev
          ? {
              ...prev,
              participantCount: prev.participantCount + 1,
              userAttempt: {
                score: data.attempt.score,
                pointsEarned: data.attempt.pointsEarned,
                streakBonus: data.attempt.streakBonus,
                feedback: data.attempt.feedback,
                strengths: data.attempt.strengths || [],
                improvements: data.attempt.improvements || [],
                completedAt: data.attempt.completedAt,
              },
            }
          : null
      );
      setAnswerText("");
    } catch (err: any) {
      setError(
        err?.response?.data?.message || "Failed to submit your challenge response."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <Card className="p-10 border border-border/50 text-center space-y-3">
        <div className="w-10 h-10 mx-auto rounded-full border-4 border-primary border-t-transparent animate-spin" />
        <p className="text-sm font-medium text-foreground">
          Preparing today&apos;s AI Peer Challenges…
        </p>
        <p className="text-xs text-muted-foreground">
          Loading daily & weekly rounds, leaderboard, and ranks
        </p>
      </Card>
    );
  }

  const st = statsData?.stats;
  const filteredChallenges = challenges.filter(
    (c) =>
      c.cadence === cadenceFilter &&
      (categoryFilter === "All" || c.category === categoryFilter)
  );

  return (
    <div className="space-y-6">
      {error && (
        <div className="text-xs text-destructive bg-destructive/10 border border-destructive/20 px-4 py-3 rounded-xl">
          ⚠️ {error}
        </div>
      )}

      {newlyUnlocked.length > 0 && (
        <Card className="p-4 border border-emerald-500/30 bg-emerald-500/[0.06] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-xl">🎉</span>
            <p className="text-xs font-bold text-foreground">
              Badge{newlyUnlocked.length > 1 ? "s" : ""} Unlocked:
            </p>
            {newlyUnlocked.map((b) => (
              <span
                key={b.id}
                className="text-xs font-semibold px-2.5 py-1 rounded-full bg-background border border-emerald-500/30 text-foreground"
              >
                {b.icon} {b.name}
              </span>
            ))}
          </div>
          <button
            onClick={() => setNewlyUnlocked([])}
            className="text-xs text-muted-foreground hover:text-foreground"
          >
            ✕
          </button>
        </Card>
      )}

      {/* Arena Summary Header */}
      {statsData && st && (
        <Card className="p-6 border border-border/60 bg-gradient-to-br from-primary/[0.04] to-accent/[0.04] space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="col-span-2 lg:col-span-1 p-3.5 rounded-xl bg-background/80 border border-border/50">
              <p className="text-[11px] text-muted-foreground font-medium">
                Current Rank
              </p>
              <p className="text-lg font-black text-foreground flex items-center gap-1.5 mt-0.5">
                <span>{statsData.rankTier.icon}</span>
                {statsData.rankTier.name}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-background/80 border border-border/50">
              <p className="text-[11px] text-muted-foreground font-medium">
                Arena Points
              </p>
              <p className="text-lg font-black text-primary mt-0.5">
                {st.totalPoints}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-background/80 border border-border/50">
              <p className="text-[11px] text-muted-foreground font-medium">
                Peer Standing
              </p>
              <p className="text-lg font-black text-foreground mt-0.5">
                {statsData.rankPosition
                  ? `#${statsData.rankPosition} / ${statsData.totalParticipants}`
                  : "Unranked"}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-background/80 border border-border/50">
              <p className="text-[11px] text-muted-foreground font-medium">
                Streak
              </p>
              <p className="text-lg font-black text-foreground mt-0.5">
                🔥 {st.currentStreak}d{" "}
                <span className="text-[10px] font-medium text-muted-foreground">
                  (Best {st.longestStreak}d)
                </span>
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-background/80 border border-border/50">
              <p className="text-[11px] text-muted-foreground font-medium">
                Completed
              </p>
              <p className="text-lg font-black text-foreground mt-0.5">
                {st.challengesCompleted}{" "}
                <span className="text-[10px] font-medium text-muted-foreground">
                  (Avg {st.averageScore}%)
                </span>
              </p>
            </div>
          </div>

          {statsData.nextRank && (
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-muted-foreground">
                  Progress to{" "}
                  <strong className="text-foreground">
                    {statsData.nextRank.icon} {statsData.nextRank.name}
                  </strong>
                </span>
                <span className="font-semibold text-foreground">
                  {statsData.nextRank.pointsNeeded} pts to unlock
                </span>
              </div>
              <div className="h-2 bg-border rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-primary to-accent rounded-full transition-all duration-700"
                  style={{ width: `${statsData.nextRank.progressPct}%` }}
                />
              </div>
            </div>
          )}
        </Card>
      )}

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: "challenges", label: "⚔️ Challenges" },
            { id: "leaderboard", label: "🏆 Leaderboard" },
            { id: "badges", label: "🎖️ Ranks & Badges" },
            { id: "history", label: "📈 Ranking History" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            onClick={() => setView(tab.id)}
            className={`px-4 py-2 rounded-full text-xs font-semibold border transition-all ${
              view === tab.id
                ? "bg-primary text-primary-foreground border-primary"
                : "border-border/60 text-muted-foreground hover:text-foreground hover:border-primary/40"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ── VIEW 1: CHALLENGES ── */}
      {view === "challenges" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {(["daily", "weekly"] as const).map((cad) => (
                <button
                  key={cad}
                  onClick={() => setCadenceFilter(cad)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all capitalize ${
                    cadenceFilter === cad
                      ? "bg-primary/10 border-primary text-primary"
                      : "border-border text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {cad === "daily" ? "⚡ Daily Rounds" : "📅 Weekly Rounds"}
                </button>
              ))}
              {periodInfo && (
                <span className="text-[11px] text-muted-foreground ml-1">
                  {cadenceFilter === "daily"
                    ? periodInfo.dailyKey
                    : periodInfo.weeklyKey}
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                ["All", "HR", "Technical", "Aptitude", "Domain-Specific"] as const
              ).map((cat) => (
                <button
                  key={cat}
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-all ${
                    categoryFilter === cat
                      ? "bg-foreground text-background border-foreground"
                      : "border-border/60 text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            {filteredChallenges.map((ch) => (
              <Card
                key={ch._id}
                className={`p-5 border transition-all flex flex-col justify-between gap-4 ${
                  ch.userAttempt
                    ? "border-emerald-500/30 bg-emerald-500/[0.02]"
                    : "border-border/60 hover:border-primary/40"
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-muted text-foreground">
                        {categoryIcon[ch.category]} {ch.category}
                      </span>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${difficultyStyle[ch.difficulty]}`}
                      >
                        {ch.difficulty}
                      </span>
                    </div>
                    <span className="text-xs font-bold text-primary">
                      {ch.maxPoints} pts
                    </span>
                  </div>

                  <div>
                    <h4 className="text-sm font-bold text-foreground">
                      {ch.title}
                    </h4>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {ch.description}
                    </p>
                  </div>

                  <p className="text-xs text-foreground/85 bg-muted/30 p-3 rounded-xl border border-border/40 line-clamp-3">
                    {ch.prompt}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/40">
                  <div className="text-[11px] text-muted-foreground flex items-center gap-3">
                    <span>👥 {ch.participantCount}</span>
                    {ch.participantCount > 0 && (
                      <span>Avg {ch.avgPeerScore}%</span>
                    )}
                  </div>

                  {ch.userAttempt ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setActiveChallenge(ch);
                        setAnswerText("");
                      }}
                      className="rounded-full text-xs border-emerald-500/40 text-emerald-600 dark:text-emerald-400"
                    >
                      ✅ {ch.userAttempt.score}% · View Feedback
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      onClick={() => {
                        setActiveChallenge(ch);
                        setAnswerText("");
                      }}
                      className="rounded-full text-xs bg-gradient-to-r from-primary to-accent text-white font-semibold"
                    >
                      Attempt Challenge →
                    </Button>
                  )}
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* ── VIEW 2: LEADERBOARD ── */}
      {view === "leaderboard" && (
        <Card className="p-5 border border-border/60 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex gap-1.5">
              {(
                [
                  { id: "all", label: "All-Time" },
                  { id: "daily", label: "Today" },
                  { id: "weekly", label: "This Week" },
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  onClick={() => setLbScope(s.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                    lbScope === s.id
                      ? "bg-primary/10 border-primary text-primary"
                      : "border-border text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                ["All", "HR", "Technical", "Aptitude", "Domain-Specific"] as const
              ).map((cat) => (
                <button
                  key={cat}
                  onClick={() => setLbCategory(cat)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-all ${
                    lbCategory === cat
                      ? "bg-foreground text-background border-foreground"
                      : "border-border/60 text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {lbLoading ? (
            <p className="text-xs text-muted-foreground text-center py-6">
              Updating leaderboard…
            </p>
          ) : leaderboard.length === 0 ? (
            <div className="text-center py-8 space-y-2">
              <p className="text-2xl">🏁</p>
              <p className="text-sm font-semibold text-foreground">
                No entries yet for this filter
              </p>
              <p className="text-xs text-muted-foreground">
                Complete a challenge to claim the #1 spot on the leaderboard!
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-muted-foreground border-b border-border/50 text-left">
                    <th className="py-2 pr-3">#</th>
                    <th className="py-2 pr-3">Candidate</th>
                    <th className="py-2 pr-3">Rank</th>
                    <th className="py-2 pr-3">Completed</th>
                    <th className="py-2 pr-3">Avg Score</th>
                    <th className="py-2 pr-3">Streak</th>
                    <th className="py-2 text-right">Points</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40">
                  {leaderboard.map((row) => (
                    <tr
                      key={row.userId}
                      className={
                        row.isCurrentUser ? "bg-primary/[0.06] font-semibold" : ""
                      }
                    >
                      <td className="py-2.5 pr-3 font-bold">
                        {row.position === 1
                          ? "🥇"
                          : row.position === 2
                            ? "🥈"
                            : row.position === 3
                              ? "🥉"
                              : `#${row.position}`}
                      </td>
                      <td className="py-2.5 pr-3 text-foreground">
                        {row.name}{" "}
                        {row.isCurrentUser && (
                          <span className="ml-1 text-[10px] px-1.5 py-0.5 rounded-full bg-primary/15 text-primary">
                            You
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 pr-3 text-muted-foreground">
                        {row.rankIcon} {row.rank}
                      </td>
                      <td className="py-2.5 pr-3 text-muted-foreground">
                        {row.challengesCompleted}
                      </td>
                      <td className="py-2.5 pr-3 text-foreground">
                        {row.averageScore}%
                      </td>
                      <td className="py-2.5 pr-3 text-muted-foreground">
                        🔥 {row.currentStreak}d
                      </td>
                      <td className="py-2.5 text-right font-bold text-primary">
                        {row.totalPoints}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* ── VIEW 3: RANKS & BADGES ── */}
      {view === "badges" && statsData && st && (
        <div className="space-y-5">
          {/* Rank Ladder */}
          <Card className="p-5 border border-border/60 space-y-3">
            <p className="text-sm font-bold text-foreground">Rank Tiers</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              {statsData.rankTiers.map((tier) => {
                const unlocked = st.totalPoints >= tier.minPoints;
                return (
                  <div
                    key={tier.name}
                    className={`p-3 rounded-xl border text-center ${
                      unlocked
                        ? "border-primary/40 bg-primary/[0.06]"
                        : "border-border/50 bg-muted/20 opacity-60"
                    }`}
                  >
                    <p className="text-xl mb-1">{tier.icon}</p>
                    <p className="text-xs font-bold text-foreground">
                      {tier.name}
                    </p>
                    <p className="text-[10px] text-muted-foreground">
                      {tier.minPoints}+ pts
                    </p>
                  </div>
                );
              })}
            </div>
          </Card>

          {/* Achievement Badges */}
          <Card className="p-5 border border-border/60 space-y-3">
            <p className="text-sm font-bold text-foreground">
              Achievement Badges
            </p>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {statsData.allBadges.map((b) => (
                <div
                  key={b.id}
                  className={`p-3.5 rounded-xl border transition-all ${
                    b.unlocked
                      ? "border-emerald-500/30 bg-emerald-500/[0.04]"
                      : "border-border/50 bg-muted/20 opacity-60"
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-lg">{b.icon}</span>
                    <p className="text-xs font-bold text-foreground">{b.name}</p>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    {b.description}
                  </p>
                  {b.unlocked && b.earnedAt && (
                    <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold mt-1.5">
                      Unlocked{" "}
                      {new Date(b.earnedAt).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                      })}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </Card>

          {/* Category Breakdown */}
          <Card className="p-5 border border-border/60 space-y-3">
            <p className="text-sm font-bold text-foreground">
              Category Completion Stats
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {(
                [
                  { label: "HR", key: "HR", icon: "💬" },
                  { label: "Technical", key: "Technical", icon: "⚙️" },
                  { label: "Aptitude", key: "Aptitude", icon: "🧮" },
                  {
                    label: "Domain-Specific",
                    key: "DomainSpecific",
                    icon: "🎯",
                  },
                ] as const
              ).map((c) => {
                const info = st.categoryStats?.[c.key] || {
                  completed: 0,
                  totalScore: 0,
                };
                const avg = info.completed
                  ? Math.round(info.totalScore / info.completed)
                  : 0;
                return (
                  <div
                    key={c.key}
                    className="p-3.5 rounded-xl border border-border/50 bg-muted/20"
                  >
                    <p className="text-xs font-bold text-foreground mb-1">
                      {c.icon} {c.label}
                    </p>
                    <p className="text-lg font-black text-foreground">
                      {info.completed}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {info.completed > 0 ? `Avg ${avg}%` : "Not attempted"}
                    </p>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      )}

      {/* ── VIEW 4: RANKING HISTORY ── */}
      {view === "history" && statsData && st && (
        <div className="grid md:grid-cols-2 gap-4">
          <Card className="p-5 border border-border/60 space-y-3">
            <p className="text-sm font-bold text-foreground">
              📈 Ranking & Standing History
            </p>
            {st.rankHistory.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4">
                Complete your first challenge to start tracking your ranking
                history.
              </p>
            ) : (
              <div className="space-y-2">
                {[...st.rankHistory]
                  .reverse()
                  .slice(0, 10)
                  .map((entry, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-3 rounded-xl border border-border/50 bg-muted/20 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-foreground truncate">
                          #{entry.position} · {entry.rank}
                        </p>
                        <p className="text-[11px] text-muted-foreground truncate">
                          {entry.challengeTitle} ({entry.score}%)
                        </p>
                      </div>
                      <div className="text-right flex-shrink-0 ml-3">
                        <p className="font-bold text-primary">
                          {entry.totalPoints} pts
                        </p>
                        <p className="text-[10px] text-muted-foreground">
                          {new Date(entry.recordedAt).toLocaleDateString(
                            "en-IN",
                            { day: "numeric", month: "short" }
                          )}
                        </p>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </Card>

          <Card className="p-5 border border-border/60 space-y-3">
            <p className="text-sm font-bold text-foreground">
              📝 Recent Submissions
            </p>
            {statsData.recentAttempts.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4">
                No completed challenges yet.
              </p>
            ) : (
              <div className="space-y-2">
                {statsData.recentAttempts.map((a) => (
                  <div
                    key={a._id}
                    className="flex items-center justify-between p-3 rounded-xl border border-border/50 bg-muted/20 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-foreground truncate">
                        {a.challengeId?.title || `${a.category} Challenge`}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {categoryIcon[a.category]} {a.category} · {a.cadence}
                      </p>
                    </div>
                    <div className="text-right flex-shrink-0 ml-3">
                      <p className="font-bold text-foreground">{a.score}%</p>
                      <p className="text-[10px] text-primary font-semibold">
                        +{a.pointsEarned} pts
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Challenge Attempt / Result Modal */}
      {activeChallenge && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !submitting) {
              setActiveChallenge(null);
            }
          }}
        >
          <Card className="w-full max-w-2xl p-6 border border-border shadow-2xl max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-muted text-foreground">
                    {categoryIcon[activeChallenge.category]}{" "}
                    {activeChallenge.category}
                  </span>
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${difficultyStyle[activeChallenge.difficulty]}`}
                  >
                    {activeChallenge.difficulty}
                  </span>
                  <span className="text-xs text-primary font-bold">
                    Up to {activeChallenge.maxPoints} pts
                  </span>
                </div>
                <h3 className="text-lg font-black text-foreground">
                  {activeChallenge.title}
                </h3>
              </div>
              <button
                onClick={() => !submitting && setActiveChallenge(null)}
                className="w-8 h-8 rounded-full bg-muted hover:bg-muted/80 flex items-center justify-center text-sm text-muted-foreground"
              >
                ✕
              </button>
            </div>

            <div className="p-4 rounded-xl bg-muted/30 border border-border/50 space-y-2">
              <p className="text-sm text-foreground leading-relaxed">
                {activeChallenge.prompt}
              </p>
              {activeChallenge.evaluationFocus?.length > 0 && (
                <div className="pt-2 border-t border-border/40">
                  <p className="text-[11px] font-semibold text-muted-foreground mb-1">
                    Evaluation Focus:
                  </p>
                  <ul className="text-xs text-muted-foreground list-disc list-inside space-y-0.5">
                    {activeChallenge.evaluationFocus.map((f, i) => (
                      <li key={i}>{f}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {activeChallenge.userAttempt ? (
              <div className="space-y-3">
                <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/[0.05] flex items-center justify-between">
                  <div>
                    <p className="text-xs text-muted-foreground">Your Score</p>
                    <p className="text-2xl font-black text-foreground">
                      {activeChallenge.userAttempt.score}/100
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-primary">
                      +{activeChallenge.userAttempt.pointsEarned} pts
                    </p>
                    {activeChallenge.userAttempt.streakBonus > 0 && (
                      <p className="text-[11px] text-emerald-600 dark:text-emerald-400">
                        Includes +{activeChallenge.userAttempt.streakBonus}{" "}
                        streak bonus
                      </p>
                    )}
                  </div>
                </div>
                <p className="text-xs text-foreground leading-relaxed">
                  {activeChallenge.userAttempt.feedback}
                </p>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-muted/30 border border-border/40">
                    <p className="text-xs font-semibold text-foreground mb-1">
                      💪 Strengths
                    </p>
                    <ul className="text-xs text-muted-foreground list-disc list-inside space-y-0.5">
                      {activeChallenge.userAttempt.strengths.map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="p-3 rounded-xl bg-muted/30 border border-border/40">
                    <p className="text-xs font-semibold text-foreground mb-1">
                      🎯 Improvements
                    </p>
                    <ul className="text-xs text-muted-foreground list-disc list-inside space-y-0.5">
                      {activeChallenge.userAttempt.improvements.map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  </div>
                </div>
                <div className="flex justify-end">
                  <Button
                    variant="outline"
                    onClick={() => setActiveChallenge(null)}
                    className="rounded-full text-xs"
                  >
                    Close
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <textarea
                  value={answerText}
                  onChange={(e) => setAnswerText(e.target.value)}
                  disabled={submitting}
                  rows={6}
                  placeholder="Write your structured answer here..."
                  className="w-full rounded-xl border border-border bg-background p-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 resize-y"
                />
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-muted-foreground">
                    Tip: Maintaining a daily streak adds bonus points!
                  </span>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      onClick={() => setActiveChallenge(null)}
                      disabled={submitting}
                      className="rounded-full text-xs"
                    >
                      Cancel
                    </Button>
                    <Button
                      onClick={handleSubmitChallenge}
                      disabled={submitting || answerText.trim().length < 10}
                      className="rounded-full text-xs bg-gradient-to-r from-primary to-accent text-white font-semibold px-5"
                    >
                      {submitting ? "Grading with AI…" : "Submit Answer"}
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
