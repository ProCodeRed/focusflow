"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Calendar,
  Clock,
  Flame,
  RefreshCw,
  Settings2,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AppShell } from "@/components/AppShell";
import { ProgressRing } from "@/components/ProgressRing";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/providers";
import type { InsightsReport } from "@/lib/types";

const PIE_COLORS = ["#6366f1", "#10b981", "#06b6d4", "#f59e0b", "#ec4899", "#8b5cf6"];

export default function InsightsPage() {
  const { user, refreshUser } = useAuth();
  const [report, setReport] = useState<InsightsReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [goalInput, setGoalInput] = useState<number>(user?.daily_focus_goal_minutes || 120);
  const [savedGoal, setSavedGoal] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.getInsights();
      setReport(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      setGoalInput(user.daily_focus_goal_minutes);
      load().catch(() => {});
    }
  }, [user, load]);

  const handleSaveGoal = async () => {
    const clamped = Math.max(15, Math.min(720, Number(goalInput) || 120));
    await api.updateMe({ daily_focus_goal_minutes: clamped });
    await refreshUser();
    setSavedGoal(true);
    setTimeout(() => setSavedGoal(false), 2500);
    await load();
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight flex items-center gap-2.5">
              <Sparkles className="h-6 w-6 text-indigo-400" />
              AI Productivity Insights
            </h1>
            <p className="text-sm mt-1" style={{ color: "var(--muted)" }}>
              Data-driven analysis synthesized from your focus logs, habit streaks, and smart notes.
            </p>
          </div>
          <button
            onClick={load}
            disabled={loading}
            className="btn-ghost px-3.5 py-2 text-xs font-medium inline-flex items-center gap-1.5 self-start cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh Insights
          </button>
        </div>

        {!report ? (
          <div className="grid lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="card h-44 animate-pulse" />
            ))}
          </div>
        ) : (
          <>
            {/* Hero Summary Banner */}
            <div className="card p-6 sm:p-7 grid lg:grid-cols-12 gap-6 items-center relative overflow-hidden">
              <div
                className="absolute -left-20 -bottom-24 h-60 w-60 rounded-full blur-3xl opacity-20 pointer-events-none"
                style={{ background: "var(--accent)" }}
              />
              <div className="lg:col-span-3 flex flex-col items-center lg:items-start relative">
                <ProgressRing value={report.productivity_score} size={132} strokeWidth={11} color="#6366f1">
                  <span className="text-3xl font-semibold tabular-nums">
                    {report.productivity_score}
                  </span>
                  <span className="text-[11px]" style={{ color: "var(--muted)" }}>
                    Score
                  </span>
                </ProgressRing>
              </div>
              <div className="lg:col-span-9 space-y-3 relative">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="text-[10px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full"
                    style={{ background: "var(--accent-soft)", color: "var(--accent-hover)" }}
                  >
                    {report.engine === "openai" ? "Powered by OpenAI" : "Local Smart Analytics Engine"}
                  </span>
                  <span
                    className="text-[11px] font-medium tabular-nums px-2.5 py-1 rounded-full inline-flex items-center gap-1"
                    style={{
                      background: report.score_trend_delta >= 0 ? "var(--emerald-soft)" : "var(--amber-soft)",
                      color: report.score_trend_delta >= 0 ? "var(--emerald)" : "var(--amber)",
                    }}
                  >
                    <TrendingUp className="h-3 w-3" />
                    {report.score_trend_delta >= 0 ? "+" : ""}
                    {report.score_trend_delta} pts vs. prior week
                  </span>
                </div>
                <h2 className="text-xl sm:text-2xl font-semibold tracking-tight">{report.headline}</h2>
                <p className="text-sm leading-relaxed max-w-3xl" style={{ color: "var(--text-secondary)" }}>
                  {report.summary}
                </p>

                <div className="grid sm:grid-cols-3 gap-3 pt-2">
                  <div className="card-subtle p-3 flex items-center gap-3">
                    <Clock className="h-4 w-4 text-indigo-400 shrink-0" />
                    <div>
                      <p className="text-[11px]" style={{ color: "var(--muted)" }}>
                        Peak Window
                      </p>
                      <p className="text-xs font-semibold tabular-nums">{report.peak_focus_window}</p>
                    </div>
                  </div>
                  <div className="card-subtle p-3 flex items-center gap-3">
                    <Calendar className="h-4 w-4 text-cyan-400 shrink-0" />
                    <div>
                      <p className="text-[11px]" style={{ color: "var(--muted)" }}>
                        Strongest Day
                      </p>
                      <p className="text-xs font-semibold">{report.best_day}</p>
                    </div>
                  </div>
                  <div className="card-subtle p-3 flex items-center gap-3">
                    <Flame className="h-4 w-4 text-amber-400 shrink-0" />
                    <div>
                      <p className="text-[11px]" style={{ color: "var(--muted)" }}>
                        Habit Consistency
                      </p>
                      <p className="text-xs font-semibold tabular-nums">
                        {report.habit_consistency_pct}% · {report.active_best_streak}d streak
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Charts Row */}
            <div className="grid lg:grid-cols-12 gap-5">
              <div className="lg:col-span-8 card p-5 sm:p-6">
                <h3 className="font-semibold text-sm">14-Day Focus Trajectory</h3>
                <p className="text-xs mt-0.5 mb-5" style={{ color: "var(--muted)" }}>
                  {report.weekly_focus_minutes}m this week vs. {report.prev_week_focus_minutes}m last week
                </p>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={report.focus_trend_14d} margin={{ top: 6, right: 8, left: -20, bottom: 0 }}>
                      <defs>
                        <linearGradient id="focusAreaGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#6366f1" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: "var(--muted)", fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fill: "var(--muted)", fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        contentStyle={{
                          background: "var(--surface)",
                          border: "1px solid var(--border-strong)",
                          borderRadius: 10,
                          fontSize: 12,
                          color: "var(--text)",
                        }}
                        formatter={(val) => [`${val ?? 0} min`, "Focus"]}
                      />
                      <Area
                        type="monotone"
                        dataKey="minutes"
                        stroke="#6366f1"
                        strokeWidth={2.5}
                        fill="url(#focusAreaGrad)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="lg:col-span-4 card p-5 sm:p-6 flex flex-col">
                <h3 className="font-semibold text-sm">Focus by Category</h3>
                <p className="text-xs mt-0.5 mb-2" style={{ color: "var(--muted)" }}>
                  Last 14 days share of deep work
                </p>
                {report.category_breakdown.length === 0 ? (
                  <p className="text-xs py-12 text-center" style={{ color: "var(--muted)" }}>
                    Log focus sessions to unlock category breakdown.
                  </p>
                ) : (
                  <>
                    <div className="h-44 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={report.category_breakdown}
                            dataKey="minutes"
                            nameKey="category"
                            innerRadius={48}
                            outerRadius={72}
                            paddingAngle={3}
                          >
                            {report.category_breakdown.map((entry, idx) => (
                              <Cell key={entry.category} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip
                            contentStyle={{
                              background: "var(--surface)",
                              border: "1px solid var(--border-strong)",
                              borderRadius: 10,
                              fontSize: 12,
                              color: "var(--text)",
                            }}
                            formatter={(val) => [`${val ?? 0} min`, "Time"]}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="space-y-2 mt-2">
                      {report.category_breakdown.map((item, idx) => (
                        <div key={item.category} className="flex items-center justify-between text-xs">
                          <span className="flex items-center gap-2" style={{ color: "var(--text-secondary)" }}>
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ background: PIE_COLORS[idx % PIE_COLORS.length] }}
                            />
                            {item.category}
                          </span>
                          <span className="font-medium tabular-nums">
                            {item.minutes}m ({item.percentage}%)
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Recommendations + Target Settings */}
            <div className="grid lg:grid-cols-12 gap-5">
              <div className="lg:col-span-8 card p-5 sm:p-6 space-y-4">
                <h3 className="font-semibold text-sm">Prioritized Recommendations</h3>
                <div className="grid sm:grid-cols-2 gap-3.5">
                  {report.recommendations.map((rec, i) => (
                    <div key={i} className="card-subtle p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="text-[10px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded"
                          style={{ background: "var(--surface)", color: "var(--muted)" }}
                        >
                          {rec.category}
                        </span>
                        <span
                          className="text-[10px] uppercase tracking-wider font-semibold px-2 py-0.5 rounded"
                          style={{
                            background:
                              rec.priority === "high"
                                ? "var(--rose-soft)"
                                : rec.priority === "medium"
                                ? "var(--amber-soft)"
                                : "var(--emerald-soft)",
                            color:
                              rec.priority === "high"
                                ? "var(--rose)"
                                : rec.priority === "medium"
                                ? "var(--amber)"
                                : "var(--emerald)",
                          }}
                        >
                          {rec.priority}
                        </span>
                      </div>
                      <p className="text-sm font-semibold leading-snug">{rec.title}</p>
                      <p className="text-xs leading-relaxed" style={{ color: "var(--muted)" }}>
                        {rec.description}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-4 card p-5 sm:p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <Settings2 className="h-4 w-4 text-indigo-400" />
                  <h3 className="font-semibold text-sm">Daily Focus Goal</h3>
                </div>
                <p className="text-xs leading-relaxed" style={{ color: "var(--muted)" }}>
                  Your Productivity Score and dashboard ring scale directly against this daily deep-work target.
                </p>
                <div className="flex items-center gap-2.5">
                  <input
                    type="number"
                    min={15}
                    max={720}
                    step={15}
                    value={goalInput}
                    onChange={(e) => setGoalInput(Number(e.target.value))}
                    className="input-field w-full px-3.5 py-2 text-sm tabular-nums"
                  />
                  <span className="text-xs shrink-0" style={{ color: "var(--muted)" }}>
                    min/day
                  </span>
                </div>
                <button
                  onClick={handleSaveGoal}
                  className="btn-primary w-full py-2 text-xs font-medium cursor-pointer"
                >
                  {savedGoal ? "Goal Updated ✓" : "Save Target"}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
