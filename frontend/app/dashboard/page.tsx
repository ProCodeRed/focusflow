"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  Check,
  Clock,
  Flame,
  NotebookPen,
  Pin,
  Sparkles,
  Target,
  Timer,
  TrendingUp,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AppShell } from "@/components/AppShell";
import { ProgressRing } from "@/components/ProgressRing";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/providers";
import { formatAIEngineLabel, type DashboardOverview } from "@/lib/types";

export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      const overview = await api.getDashboard();
      setData(overview);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load dashboard.");
    }
  }, []);

  useEffect(() => {
    if (user) load();
  }, [user, load]);

  const handleToggleHabit = async (habitId: number) => {
    setTogglingId(habitId);
    try {
      await api.toggleHabit(habitId);
      await load();
    } finally {
      setTogglingId(null);
    }
  };

  const firstName = user?.full_name.split(" ")[0] || "there";
  const todayLabel = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
  });

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider" style={{ color: "var(--muted)" }}>
              {todayLabel}
            </p>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight mt-1">
              Good to see you, {firstName}
            </h1>
          </div>
          <div className="flex items-center gap-2.5">
            <Link href="/notes" className="btn-ghost px-3.5 py-2 text-xs font-medium inline-flex items-center gap-1.5">
              <NotebookPen className="h-3.5 w-3.5" />
              New note
            </Link>
            <Link href="/focus" className="btn-primary px-4 py-2 text-xs font-medium inline-flex items-center gap-1.5">
              <Timer className="h-3.5 w-3.5" />
              Start focus
            </Link>
          </div>
        </div>

        {error && (
          <div
            className="card p-4 text-sm"
            style={{ background: "var(--rose-soft)", color: "var(--rose)", borderColor: "transparent" }}
          >
            {error}
          </div>
        )}

        {!data ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="card h-28 animate-pulse" />
            ))}
          </div>
        ) : (
          <>
            {/* KPI Strip */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="card p-5 flex items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs font-medium" style={{ color: "var(--muted)" }}>
                    Today&apos;s Focus
                  </p>
                  <p className="text-2xl font-semibold tabular-nums">
                    {data.today_focus_minutes}
                    <span className="text-sm font-normal ml-1" style={{ color: "var(--muted)" }}>
                      / {data.daily_goal_minutes}m
                    </span>
                  </p>
                  <p className="text-xs" style={{ color: "var(--emerald)" }}>
                    {data.goal_progress_pct}% of daily goal
                  </p>
                </div>
                <ProgressRing value={data.goal_progress_pct} size={62} strokeWidth={6}>
                  <span className="text-[11px] font-semibold tabular-nums">
                    {data.goal_progress_pct}%
                  </span>
                </ProgressRing>
              </div>

              <div className="card p-5 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium" style={{ color: "var(--muted)" }}>
                    Active Streak
                  </span>
                  <span className="p-1.5 rounded-lg" style={{ background: "var(--amber-soft)", color: "var(--amber)" }}>
                    <Flame className="h-4 w-4" />
                  </span>
                </div>
                <div className="mt-2">
                  <p className="text-2xl font-semibold tabular-nums">
                    {data.active_streak}{" "}
                    <span className="text-sm font-normal" style={{ color: "var(--muted)" }}>
                      days
                    </span>
                  </p>
                  <p className="text-xs mt-0.5" style={{ color: "var(--muted)" }}>
                    Longest running habit
                  </p>
                </div>
              </div>

              <div className="card p-5 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium" style={{ color: "var(--muted)" }}>
                    Weekly Sessions
                  </span>
                  <span className="p-1.5 rounded-lg" style={{ background: "var(--cyan-soft)", color: "var(--cyan)" }}>
                    <Target className="h-4 w-4" />
                  </span>
                </div>
                <div className="mt-2">
                  <p className="text-2xl font-semibold tabular-nums">{data.weekly_sessions}</p>
                  <p className="text-xs mt-0.5" style={{ color: "var(--muted)" }}>
                    {data.habit_completion_rate_pct}% habit consistency
                  </p>
                </div>
              </div>

              <div className="card p-5 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium" style={{ color: "var(--muted)" }}>
                    Productivity Score
                  </span>
                  <span className="p-1.5 rounded-lg" style={{ background: "var(--accent-soft)", color: "var(--accent-hover)" }}>
                    <TrendingUp className="h-4 w-4" />
                  </span>
                </div>
                <div className="mt-2">
                  <p className="text-2xl font-semibold tabular-nums">
                    {data.productivity_score}
                    <span className="text-sm font-normal" style={{ color: "var(--muted)" }}>
                      /100
                    </span>
                  </p>
                  <p className="text-xs mt-0.5" style={{ color: "var(--muted)" }}>
                    Live composite index
                  </p>
                </div>
              </div>
            </div>

            {/* Chart + AI Insights Row */}
            <div className="grid lg:grid-cols-12 gap-5">
              <div className="lg:col-span-7 card p-5 sm:p-6">
                <div className="flex items-center justify-between mb-5">
                  <div>
                    <h2 className="font-semibold text-sm">Focus Minutes — Last 7 Days</h2>
                    <p className="text-xs mt-0.5" style={{ color: "var(--muted)" }}>
                      Completed deep-work sessions logged to your account
                    </p>
                  </div>
                  <Link
                    href="/insights"
                    className="text-xs font-medium inline-flex items-center gap-1 hover:underline"
                    style={{ color: "var(--accent-hover)" }}
                  >
                    Full report <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.last_7_days_focus} margin={{ top: 6, right: 6, left: -22, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: "var(--muted)", fontSize: 12 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fill: "var(--muted)", fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: "var(--surface-hover)", opacity: 0.4 }}
                        contentStyle={{
                          background: "var(--surface)",
                          border: "1px solid var(--border-strong)",
                          borderRadius: 10,
                          fontSize: 12,
                          color: "var(--text)",
                        }}
                        formatter={(val) => [`${val ?? 0} min`, "Focus"]}
                      />
                      <Bar dataKey="minutes" radius={[8, 8, 2, 2]} maxBarSize={42}>
                        {data.last_7_days_focus.map((entry, idx) => (
                          <Cell
                            key={entry.date}
                            fill={
                              idx === data.last_7_days_focus.length - 1
                                ? "#6366f1"
                                : entry.minutes >= data.daily_goal_minutes
                                ? "#10b981"
                                : "#3f4b68"
                            }
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="lg:col-span-5 card p-5 sm:p-6 flex flex-col">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-indigo-400" />
                    <h2 className="font-semibold text-sm">AI Insights</h2>
                  </div>
                  <span
                    className="text-[10px] font-medium uppercase tracking-wider px-2 py-0.5 rounded-full"
                    style={{ background: "var(--accent-soft)", color: "var(--accent-hover)" }}
                  >
                    {formatAIEngineLabel(data.insights_engine)}
                  </span>
                </div>
                <div className="space-y-3 flex-1">
                  {data.top_insights.map((ins, i) => (
                    <div key={i} className="card-subtle p-3.5 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold leading-snug">{ins.title}</p>
                        <span
                          className="text-[10px] uppercase tracking-wider font-medium px-1.5 py-0.5 rounded shrink-0"
                          style={{
                            background:
                              ins.priority === "high"
                                ? "var(--rose-soft)"
                                : ins.priority === "medium"
                                ? "var(--amber-soft)"
                                : "var(--emerald-soft)",
                            color:
                              ins.priority === "high"
                                ? "var(--rose)"
                                : ins.priority === "medium"
                                ? "var(--amber)"
                                : "var(--emerald)",
                          }}
                        >
                          {ins.priority}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed" style={{ color: "var(--muted)" }}>
                        {ins.description}
                      </p>
                    </div>
                  ))}
                </div>
                <Link
                  href="/insights"
                  className="btn-ghost w-full mt-4 py-2 text-xs font-medium text-center"
                >
                  Open AI Insights Studio
                </Link>
              </div>
            </div>

            {/* Bottom Row: Today's Habits + Recent Notes & Sessions */}
            <div className="grid lg:grid-cols-12 gap-5">
              {/* Habits quick check-in */}
              <div className="lg:col-span-5 card p-5 sm:p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-semibold text-sm">Today&apos;s Habit Check-In</h2>
                  <Link
                    href="/habits"
                    className="text-xs font-medium inline-flex items-center gap-1 hover:underline"
                    style={{ color: "var(--accent-hover)" }}
                  >
                    Manage <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
                {data.habits_today.length === 0 ? (
                  <p className="text-xs py-6 text-center" style={{ color: "var(--muted)" }}>
                    No habits yet. Add your first routine on the Habit Streaks page.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {data.habits_today.map((habit) => (
                      <button
                        key={habit.id}
                        disabled={togglingId === habit.id}
                        onClick={() => handleToggleHabit(habit.id)}
                        className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border transition-colors cursor-pointer text-left"
                        style={{
                          background: habit.completed_today ? "var(--emerald-soft)" : "var(--surface-2)",
                          borderColor: habit.completed_today
                            ? "color-mix(in srgb, var(--emerald) 35%, transparent)"
                            : "var(--border)",
                        }}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className="h-5 w-5 rounded-md flex items-center justify-center shrink-0 transition-colors"
                            style={{
                              background: habit.completed_today ? "var(--emerald)" : "transparent",
                              border: habit.completed_today ? "none" : `2px solid ${habit.color}`,
                              color: "#fff",
                            }}
                          >
                            {habit.completed_today && <Check className="h-3.5 w-3.5" />}
                          </span>
                          <div className="min-w-0">
                            <p
                              className={`text-xs font-medium truncate ${
                                habit.completed_today ? "line-through opacity-80" : ""
                              }`}
                            >
                              {habit.name}
                            </p>
                            <p className="text-[11px]" style={{ color: "var(--muted)" }}>
                              {habit.completed_this_week}/{habit.target_per_week} this week
                            </p>
                          </div>
                        </div>
                        <span
                          className="inline-flex items-center gap-1 text-[11px] font-semibold tabular-nums shrink-0"
                          style={{ color: habit.current_streak > 0 ? "var(--amber)" : "var(--muted)" }}
                        >
                          <Flame className="h-3 w-3" />
                          {habit.current_streak}d
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Recent Notes */}
              <div className="lg:col-span-4 card p-5 sm:p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-semibold text-sm">Recent Notes</h2>
                  <Link
                    href="/notes"
                    className="text-xs font-medium inline-flex items-center gap-1 hover:underline"
                    style={{ color: "var(--accent-hover)" }}
                  >
                    View all <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
                <div className="space-y-2.5">
                  {data.recent_notes.length === 0 ? (
                    <p className="text-xs py-6 text-center" style={{ color: "var(--muted)" }}>
                      No notes yet.
                    </p>
                  ) : (
                    data.recent_notes.map((note) => (
                      <Link
                        key={note.id}
                        href="/notes"
                        className="block card-subtle p-3 hover:border-indigo-500/40 transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-medium truncate flex items-center gap-1.5">
                            {note.pinned && <Pin className="h-3 w-3 text-amber-400 shrink-0" />}
                            {note.title}
                          </p>
                          <span
                            className="text-[10px] px-1.5 py-0.5 rounded shrink-0"
                            style={{ background: "var(--surface-hover)", color: "var(--muted)" }}
                          >
                            {note.tag}
                          </span>
                        </div>
                        <p className="text-[11px] mt-1 line-clamp-2" style={{ color: "var(--muted)" }}>
                          {note.ai_summary || note.content || "Empty note"}
                        </p>
                      </Link>
                    ))
                  )}
                </div>
              </div>

              {/* Recent Focus Sessions */}
              <div className="lg:col-span-3 card p-5 sm:p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-semibold text-sm">Recent Sessions</h2>
                  <Link
                    href="/focus"
                    className="text-xs font-medium inline-flex items-center gap-1 hover:underline"
                    style={{ color: "var(--accent-hover)" }}
                  >
                    Timer <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
                <div className="space-y-3">
                  {data.recent_sessions.length === 0 ? (
                    <p className="text-xs py-6 text-center" style={{ color: "var(--muted)" }}>
                      Complete a focus block to see it here.
                    </p>
                  ) : (
                    data.recent_sessions.map((s) => (
                      <div key={s.id} className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-medium truncate">{s.task_label}</p>
                          <p className="text-[11px] flex items-center gap-1 mt-0.5" style={{ color: "var(--muted)" }}>
                            <Clock className="h-3 w-3" />
                            {s.category}
                          </p>
                        </div>
                        <span
                          className="text-[11px] font-semibold tabular-nums px-2 py-0.5 rounded-md shrink-0"
                          style={{ background: "var(--accent-soft)", color: "var(--accent-hover)" }}
                        >
                          {s.duration_minutes}m
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
