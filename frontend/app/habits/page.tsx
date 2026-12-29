"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { Check, Download, Flame, Plus, Trash2, Trophy, X } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/providers";
import type { Habit } from "@/lib/types";

const COLORS = ["#6366f1", "#10b981", "#f59e0b", "#06b6d4", "#ec4899", "#8b5cf6"];
const CATEGORIES = ["Focus", "Wellness", "Learning", "Health", "Personal"];

export default function HabitsPage() {
  const { user } = useAuth();
  const [habits, setHabits] = useState<Habit[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Focus");
  const [color, setColor] = useState(COLORS[0]);
  const [target, setTarget] = useState(5);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const load = useCallback(async () => {
    const list = await api.listHabits();
    setHabits(list);
  }, []);

  useEffect(() => {
    if (user) {
      load().catch(() => {});
    }
  }, [user, load]);

  const handleToggleDay = async (habitId: number, dateStr: string) => {
    const key = `${habitId}:${dateStr}`;
    setBusyKey(key);
    try {
      const updated = await api.toggleHabit(habitId, dateStr);
      setHabits((prev) => prev.map((h) => (h.id === updated.id ? updated : h)));
    } finally {
      setBusyKey(null);
    }
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const created = await api.createHabit({
      name: name.trim(),
      category,
      color,
      target_per_week: target,
    });
    setHabits((prev) => [...prev, created]);
    setName("");
    setShowModal(false);
  };

  const handleDelete = async (id: number) => {
    await api.deleteHabit(id);
    setHabits((prev) => prev.filter((h) => h.id !== id));
  };

  const bestStreak = Math.max(...habits.map((h) => h.current_streak), 0);
  const avgConsistency = habits.length
    ? Math.round(habits.reduce((acc, h) => acc + h.completion_rate_14d, 0) / habits.length)
    : 0;
  const completedToday = habits.filter((h) => h.completed_today).length;

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">Habit Streaks</h1>
            <p className="text-sm mt-1" style={{ color: "var(--muted)" }}>
              Click any tile across the 14-day matrix to log completions and build compounding streaks.
            </p>
          </div>
          <div className="flex items-center gap-2.5 self-start sm:self-auto">
            <button
              onClick={() => api.downloadExport("/api/export/habits.csv", "focusflow-habits.csv")}
              className="btn-ghost px-3.5 py-2 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
            <button
              onClick={() => setShowModal(true)}
              className="btn-primary px-4 py-2 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              New Habit
            </button>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="grid sm:grid-cols-3 gap-4">
          <div className="card p-5 flex items-center justify-between">
            <div>
              <p className="text-xs" style={{ color: "var(--muted)" }}>
                Done Today
              </p>
              <p className="text-2xl font-semibold tabular-nums mt-1">
                {completedToday} / {habits.length}
              </p>
            </div>
            <span className="p-2.5 rounded-xl" style={{ background: "var(--emerald-soft)", color: "var(--emerald)" }}>
              <Check className="h-5 w-5" />
            </span>
          </div>
          <div className="card p-5 flex items-center justify-between">
            <div>
              <p className="text-xs" style={{ color: "var(--muted)" }}>
                Best Active Streak
              </p>
              <p className="text-2xl font-semibold tabular-nums mt-1">{bestStreak} days</p>
            </div>
            <span className="p-2.5 rounded-xl" style={{ background: "var(--amber-soft)", color: "var(--amber)" }}>
              <Flame className="h-5 w-5" />
            </span>
          </div>
          <div className="card p-5 flex items-center justify-between">
            <div>
              <p className="text-xs" style={{ color: "var(--muted)" }}>
                14-Day Consistency
              </p>
              <p className="text-2xl font-semibold tabular-nums mt-1">{avgConsistency}%</p>
            </div>
            <span className="p-2.5 rounded-xl" style={{ background: "var(--accent-soft)", color: "var(--accent-hover)" }}>
              <Trophy className="h-5 w-5" />
            </span>
          </div>
        </div>

        {/* Habit Cards */}
        <div className="space-y-4">
          {habits.length === 0 ? (
            <div className="card p-12 text-center space-y-3">
              <Flame className="h-8 w-8 mx-auto text-amber-400" />
              <p className="text-sm font-medium">No habits tracked yet</p>
              <button onClick={() => setShowModal(true)} className="btn-primary px-4 py-2 text-xs cursor-pointer">
                Add your first habit
              </button>
            </div>
          ) : (
            habits.map((habit) => {
              const weeklyPct = Math.min(
                Math.round((habit.completed_this_week / Math.max(habit.target_per_week, 1)) * 100),
                100
              );
              return (
                <div key={habit.id} className="card p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="h-3.5 w-3.5 rounded-full shrink-0"
                        style={{ background: habit.color }}
                      />
                      <div className="min-w-0">
                        <h3 className="font-semibold text-sm truncate">{habit.name}</h3>
                        <p className="text-xs" style={{ color: "var(--muted)" }}>
                          {habit.category} · {habit.completed_this_week}/{habit.target_per_week} this week ·{" "}
                          {habit.completion_rate_14d}% (14d)
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span
                        className="inline-flex items-center gap-1 text-xs font-semibold tabular-nums px-2.5 py-1 rounded-full"
                        style={{ background: "var(--amber-soft)", color: "var(--amber)" }}
                      >
                        <Flame className="h-3.5 w-3.5" />
                        {habit.current_streak}d
                      </span>
                      <span className="text-xs tabular-nums" style={{ color: "var(--muted)" }}>
                        Best {habit.longest_streak}d
                      </span>
                      <button
                        onClick={() => handleDelete(habit.id)}
                        title="Delete habit"
                        className="p-1.5 rounded-lg hover:text-rose-400 cursor-pointer"
                        style={{ color: "var(--muted)" }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* 14-day interactive grid */}
                  <div className="grid grid-cols-7 sm:grid-cols-14 gap-1.5">
                    {habit.history_14d.map((day) => {
                      const dObj = new Date(`${day.date}T12:00:00`);
                      const label = dObj.toLocaleDateString("en-US", { weekday: "narrow" });
                      const dayNum = dObj.getDate();
                      const key = `${habit.id}:${day.date}`;
                      return (
                        <button
                          key={day.date}
                          disabled={busyKey === key}
                          onClick={() => handleToggleDay(habit.id, day.date)}
                          title={`${day.date} — ${day.completed ? "Completed" : "Not logged"}`}
                          className="flex flex-col items-center justify-center py-2 rounded-lg border transition-all cursor-pointer hover:scale-[1.04]"
                          style={{
                            background: day.completed ? `${habit.color}` : "var(--surface-2)",
                            borderColor: day.completed ? habit.color : "var(--border)",
                            color: day.completed ? "#ffffff" : "var(--muted)",
                          }}
                        >
                          <span className="text-[10px] leading-none opacity-85">{label}</span>
                          <span className="text-[11px] font-semibold tabular-nums mt-1 leading-none">
                            {dayNum}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Weekly progress bar */}
                  <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ background: "var(--surface-2)" }}>
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${weeklyPct}%`, background: habit.color }}
                    />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Create Habit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="card w-full max-w-md p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-base">Create New Habit</h2>
              <button onClick={() => setShowModal(false)} className="p-1 cursor-pointer" style={{ color: "var(--muted)" }}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                  Habit name
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Ship 1 meaningful PR"
                  className="input-field w-full px-3.5 py-2.5 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="input-field w-full px-3 py-2.5 text-sm"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                    Target days / week
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={7}
                    value={target}
                    onChange={(e) => setTarget(Number(e.target.value))}
                    className="input-field w-full px-3 py-2.5 text-sm tabular-nums"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                  Accent color
                </label>
                <div className="flex gap-2.5">
                  {COLORS.map((c) => (
                    <button
                      type="button"
                      key={c}
                      onClick={() => setColor(c)}
                      className="h-7 w-7 rounded-full cursor-pointer transition-transform"
                      style={{
                        background: c,
                        transform: color === c ? "scale(1.18)" : "scale(1)",
                        boxShadow: color === c ? `0 0 0 2px var(--surface), 0 0 0 4px ${c}` : "none",
                      }}
                    />
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="btn-ghost px-4 py-2 text-xs cursor-pointer">
                  Cancel
                </button>
                <button type="submit" className="btn-primary px-4 py-2 text-xs cursor-pointer">
                  Create Habit
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
