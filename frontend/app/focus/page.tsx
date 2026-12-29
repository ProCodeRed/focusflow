"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Download,
  Pause,
  Play,
  RotateCcw,
  Trash2,
  Volume2,
  VolumeX,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ProgressRing } from "@/components/ProgressRing";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/providers";
import type { FocusMode, FocusSession, FocusStats } from "@/lib/types";

const MODE_PRESETS: { mode: FocusMode; label: string; minutes: number; color: string }[] = [
  { mode: "focus", label: "Deep Focus", minutes: 25, color: "#6366f1" },
  { mode: "short_break", label: "Short Break", minutes: 5, color: "#10b981" },
  { mode: "long_break", label: "Long Break", minutes: 15, color: "#06b6d4" },
];

const CATEGORIES = ["Engineering", "Design", "Planning", "Writing", "Learning", "General"];

function playChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(523.25, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(783.99, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.6);
  } catch {
    // Ignore audio context restrictions
  }
}

export default function FocusPage() {
  const { user } = useAuth();
  const [mode, setMode] = useState<FocusMode>("focus");
  const [durationMin, setDurationMin] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [taskLabel, setTaskLabel] = useState("Ship API integration");
  const [category, setCategory] = useState("Engineering");
  const [soundOn, setSoundOn] = useState(true);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  const [sessions, setSessions] = useState<FocusSession[]>([]);
  const [stats, setStats] = useState<FocusStats | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const loadData = useCallback(async () => {
    const [sessList, focusStats] = await Promise.all([api.listSessions(25), api.getFocusStats()]);
    setSessions(sessList);
    setStats(focusStats);
  }, []);

  useEffect(() => {
    if (user) {
      loadData().catch(() => {});
    }
  }, [user, loadData]);

  const logSession = useCallback(
    async (minutesToLog: number) => {
      setSaving(true);
      try {
        await api.createSession({
          task_label: taskLabel.trim() || "Deep Work",
          category,
          duration_minutes: Math.max(1, minutesToLog),
          mode,
          completed: true,
        });
        setBanner(`Logged ${minutesToLog}m ${mode.replace("_", " ")} session.`);
        setTimeout(() => setBanner(null), 4000);
        await loadData();
      } finally {
        setSaving(false);
      }
    },
    [taskLabel, category, mode, loadData]
  );

  useEffect(() => {
    if (!running) {
      if (intervalRef.current) clearInterval(intervalRef.current);
      return;
    }

    intervalRef.current = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          if (soundOn) playChime();
          logSession(durationMin);
          return durationMin * 60;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [running, soundOn, durationMin, logSession]);

  const selectMode = (nextMode: FocusMode, mins: number) => {
    setRunning(false);
    setMode(nextMode);
    setDurationMin(mins);
    setSecondsLeft(mins * 60);
  };

  const applyCustomMinutes = (mins: number) => {
    const clamped = Math.max(1, Math.min(120, mins));
    setRunning(false);
    setDurationMin(clamped);
    setSecondsLeft(clamped * 60);
  };

  const handleDelete = async (id: number) => {
    await api.deleteSession(id);
    await loadData();
  };

  const totalSeconds = Math.max(durationMin * 60, 1);
  const progressPct = ((totalSeconds - secondsLeft) / totalSeconds) * 100;
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");
  const activeColor = MODE_PRESETS.find((p) => p.mode === mode)?.color || "#6366f1";

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">Focus Timer Studio</h1>
            <p className="text-sm mt-1" style={{ color: "var(--muted)" }}>
              Run structured deep-work intervals and automatically log progress to your analytics.
            </p>
          </div>
          <div className="flex items-center gap-2.5 self-start sm:self-auto">
            <button
              onClick={() => api.downloadExport("/api/export/focus.csv", "focusflow-sessions.csv")}
              className="btn-ghost px-3 py-2 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
            <button
              onClick={() => setSoundOn((v) => !v)}
              className="btn-ghost px-3 py-2 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              {soundOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              Chime {soundOn ? "On" : "Off"}
            </button>
          </div>
        </div>

        {banner && (
          <div
            className="card px-4 py-3 text-xs font-medium flex items-center gap-2"
            style={{ background: "var(--emerald-soft)", color: "var(--emerald)", borderColor: "transparent" }}
          >
            <CheckCircle2 className="h-4 w-4" />
            {banner}
          </div>
        )}

        <div className="grid lg:grid-cols-12 gap-6">
          {/* Timer Card */}
          <div className="lg:col-span-7 card p-6 sm:p-8 flex flex-col items-center gap-6">
            {/* Mode Tabs */}
            <div
              className="inline-flex p-1 rounded-xl gap-1"
              style={{ background: "var(--surface-2)", border: "1px solid var(--border)" }}
            >
              {MODE_PRESETS.map((preset) => {
                const active = mode === preset.mode;
                return (
                  <button
                    key={preset.mode}
                    onClick={() => selectMode(preset.mode, preset.minutes)}
                    className="px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer"
                    style={{
                      background: active ? "var(--surface)" : "transparent",
                      color: active ? "var(--text)" : "var(--muted)",
                      boxShadow: active ? "0 1px 2px rgba(0,0,0,0.2)" : "none",
                    }}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            {/* Countdown Ring */}
            <ProgressRing value={progressPct} size={252} strokeWidth={12} color={activeColor}>
              <span className="text-xs uppercase tracking-widest font-medium" style={{ color: "var(--muted)" }}>
                {mode.replace("_", " ")}
              </span>
              <span className="text-5xl sm:text-6xl font-semibold font-mono tabular-nums tracking-tight mt-1">
                {mm}:{ss}
              </span>
              <span className="text-xs mt-2" style={{ color: "var(--muted)" }}>
                {running ? "Stay locked in..." : `${durationMin} min target`}
              </span>
            </ProgressRing>

            {/* Quick Duration Chips */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              {[15, 25, 45, 60].map((m) => (
                <button
                  key={m}
                  onClick={() => applyCustomMinutes(m)}
                  className="px-3 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors"
                  style={{
                    background: durationMin === m ? "var(--accent-soft)" : "var(--surface-2)",
                    color: durationMin === m ? "var(--accent-hover)" : "var(--muted)",
                    border: "1px solid var(--border)",
                  }}
                >
                  {m}m
                </button>
              ))}
            </div>

            {/* Task Inputs */}
            <div className="w-full max-w-md grid sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={taskLabel}
                onChange={(e) => setTaskLabel(e.target.value)}
                placeholder="What are you working on?"
                className="input-field sm:col-span-2 px-3.5 py-2.5 text-sm"
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="input-field px-3 py-2.5 text-sm"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            {/* Controls */}
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                onClick={() => setRunning((r) => !r)}
                className="btn-primary px-7 py-3 text-sm inline-flex items-center gap-2 cursor-pointer"
                style={{ background: activeColor }}
              >
                {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                {running ? "Pause" : secondsLeft < durationMin * 60 ? "Resume" : "Start Timer"}
              </button>
              <button
                onClick={() => {
                  setRunning(false);
                  setSecondsLeft(durationMin * 60);
                }}
                className="btn-ghost p-3 cursor-pointer"
                title="Reset timer"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                disabled={saving}
                onClick={() => {
                  const elapsedMin = Math.max(
                    1,
                    Math.round((durationMin * 60 - secondsLeft) / 60) || durationMin
                  );
                  setRunning(false);
                  setSecondsLeft(durationMin * 60);
                  logSession(elapsedMin);
                }}
                className="btn-ghost px-4 py-3 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                Complete &amp; Log
              </button>
            </div>
          </div>

          {/* Right Panel: Stats + History */}
          <div className="lg:col-span-5 space-y-5">
            {stats && (
              <div className="grid grid-cols-2 gap-3.5">
                <div className="card p-4">
                  <p className="text-xs" style={{ color: "var(--muted)" }}>
                    Today
                  </p>
                  <p className="text-xl font-semibold tabular-nums mt-1">{stats.today_minutes}m</p>
                  <p className="text-[11px] mt-0.5" style={{ color: "var(--emerald)" }}>
                    {stats.goal_progress_pct}% of {stats.daily_goal_minutes}m goal
                  </p>
                </div>
                <div className="card p-4">
                  <p className="text-xs" style={{ color: "var(--muted)" }}>
                    Last 7 Days
                  </p>
                  <p className="text-xl font-semibold tabular-nums mt-1">{stats.week_minutes}m</p>
                  <p className="text-[11px] mt-0.5" style={{ color: "var(--muted)" }}>
                    {stats.total_sessions_week} sessions · avg {stats.avg_session_minutes}m
                  </p>
                </div>
              </div>
            )}

            <div className="card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-sm">Session History</h2>
                {stats && (
                  <span className="text-[11px]" style={{ color: "var(--muted)" }}>
                    Peak: {stats.peak_hour_label}
                  </span>
                )}
              </div>

              <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                {sessions.length === 0 ? (
                  <p className="text-xs py-8 text-center" style={{ color: "var(--muted)" }}>
                    No logged sessions yet. Complete a timer block to see your history.
                  </p>
                ) : (
                  sessions.map((s) => (
                    <div
                      key={s.id}
                      className="card-subtle px-3.5 py-2.5 flex items-center justify-between gap-3 group"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium truncate">{s.task_label}</p>
                        <p className="text-[11px] flex items-center gap-1.5 mt-0.5" style={{ color: "var(--muted)" }}>
                          <Clock className="h-3 w-3" />
                          {s.category} · {s.mode.replace("_", " ")} ·{" "}
                          {new Date(s.completed_at).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                          })}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className="text-[11px] font-semibold tabular-nums px-2 py-0.5 rounded-md"
                          style={{
                            background: s.mode === "focus" ? "var(--accent-soft)" : "var(--emerald-soft)",
                            color: s.mode === "focus" ? "var(--accent-hover)" : "var(--emerald)",
                          }}
                        >
                          {s.duration_minutes}m
                        </span>
                        <button
                          onClick={() => handleDelete(s.id)}
                          title="Delete session"
                          className="p-1 rounded opacity-0 group-hover:opacity-100 transition-opacity hover:text-rose-400 cursor-pointer"
                          style={{ color: "var(--muted)" }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
