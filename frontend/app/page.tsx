"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Flame,
  NotebookPen,
  Sparkles,
  Timer,
  Zap,
} from "lucide-react";
import { useAuth } from "@/lib/providers";

export default function LandingPage() {
  const router = useRouter();
  const { user, loading, login } = useAuth();
  const [demoLoading, setDemoLoading] = useState(false);

  useEffect(() => {
    if (!loading && user) {
      router.replace("/dashboard");
    }
  }, [loading, user, router]);

  const handleDemo = async () => {
    setDemoLoading(true);
    try {
      await login("demo@focusflow.dev", "FocusFlow123!");
      router.push("/dashboard");
    } catch {
      router.push("/login");
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <header
        className="w-full border-b sticky top-0 z-20 backdrop-blur-md"
        style={{ background: "color-mix(in srgb, var(--bg) 82%, transparent)", borderColor: "var(--border)" }}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 font-semibold tracking-tight">
            <span className="h-8 w-8 rounded-lg bg-gradient-to-br from-indigo-500 to-cyan-500 flex items-center justify-center text-white">
              <Zap className="h-4 w-4" />
            </span>
            <span>FocusFlow</span>
          </Link>
          <div className="flex items-center gap-2.5">
            <Link href="/login" className="btn-ghost px-3.5 py-1.5 text-sm">
              Sign in
            </Link>
            <Link href="/register" className="btn-primary px-3.5 py-1.5 text-sm">
              Get started
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-16 pb-20 sm:pt-24 sm:pb-24">
          <div className="grid lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div
                className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium border"
                style={{
                  background: "var(--accent-soft)",
                  borderColor: "color-mix(in srgb, var(--accent) 30%, transparent)",
                  color: "var(--accent-hover)",
                }}
              >
                <Sparkles className="h-3.5 w-3.5" />
                Full-Stack Showcase · Next.js + FastAPI
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-[3.4rem] font-semibold tracking-tight leading-[1.08]">
                Deep focus, habit streaks, and{" "}
                <span className="bg-gradient-to-r from-indigo-400 via-cyan-400 to-emerald-400 bg-clip-text text-transparent">
                  AI-powered clarity
                </span>{" "}
                in one workspace.
              </h1>

              <p className="text-base sm:text-lg max-w-xl leading-relaxed" style={{ color: "var(--muted)" }}>
                FocusFlow pairs a JWT-authenticated FastAPI backend and SQLAlchemy database with a
                modern Next.js dashboard — turning your daily focus blocks, notes, and routines
                into actionable productivity insights.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  onClick={handleDemo}
                  disabled={demoLoading}
                  className="btn-primary px-5 py-3 text-sm inline-flex items-center gap-2 cursor-pointer"
                >
                  {demoLoading ? "Launching demo..." : "Try Live Demo"}
                  <ArrowRight className="h-4 w-4" />
                </button>
                <Link href="/register" className="btn-ghost px-5 py-3 text-sm">
                  Create free account
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 text-xs" style={{ color: "var(--muted)" }}>
                {["JWT + bcrypt Auth", "SQLAlchemy ORM", "AI Note Summarizer", "Dark & Light Themes"].map(
                  (item) => (
                    <span key={item} className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                      {item}
                    </span>
                  )
                )}
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="card p-5 sm:p-6 space-y-5 relative overflow-hidden">
                <div
                  className="absolute -top-24 -right-24 h-56 w-56 rounded-full blur-3xl pointer-events-none opacity-25"
                  style={{ background: "var(--accent)" }}
                />
                <div className="flex items-center justify-between relative">
                  <div>
                    <p className="text-xs uppercase tracking-wider font-medium" style={{ color: "var(--muted)" }}>
                      Productivity Score
                    </p>
                    <p className="text-3xl font-semibold tabular-nums mt-1">83 / 100</p>
                  </div>
                  <span
                    className="px-2.5 py-1 rounded-full text-xs font-medium tabular-nums"
                    style={{ background: "var(--emerald-soft)", color: "var(--emerald)" }}
                  >
                    +12% wk/wk
                  </span>
                </div>

                <div className="grid grid-cols-7 gap-2 items-end h-24 pt-2 relative">
                  {[45, 72, 95, 68, 88, 52, 78].map((h, i) => (
                    <div key={i} className="flex flex-col items-center gap-1.5 h-full justify-end">
                      <div
                        className="w-full rounded-md transition-all"
                        style={{
                          height: `${h}%`,
                          background:
                            i === 2
                              ? "linear-gradient(180deg, #6366f1, #06b6d4)"
                              : "var(--surface-hover)",
                        }}
                      />
                      <span className="text-[10px]" style={{ color: "var(--muted)" }}>
                        {["M", "T", "W", "T", "F", "S", "S"][i]}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="space-y-2.5 relative pt-1">
                  {[
                    { label: "Peak window detected", value: "09:00 – 11:00", color: "var(--accent)" },
                    { label: "Best active habit streak", value: "7 days", color: "var(--emerald)" },
                    { label: "Notes with AI actions", value: "2 ready", color: "var(--amber)" },
                  ].map((row) => (
                    <div
                      key={row.label}
                      className="flex items-center justify-between px-3 py-2.5 rounded-xl text-xs"
                      style={{ background: "var(--surface-2)", border: "1px solid var(--border)" }}
                    >
                      <span className="flex items-center gap-2" style={{ color: "var(--text-secondary)" }}>
                        <span className="h-2 w-2 rounded-full" style={{ background: row.color }} />
                        {row.label}
                      </span>
                      <span className="font-medium tabular-nums">{row.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section
          className="border-t py-16 sm:py-20"
          style={{ borderColor: "var(--border)", background: "var(--surface)" }}
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {[
                {
                  icon: Timer,
                  title: "Focus Timer Studio",
                  desc: "Animated Pomodoro & custom deep-work timer that logs sessions directly to your database with completion chimes.",
                  color: "#6366f1",
                },
                {
                  icon: NotebookPen,
                  title: "Smart Notes + AI",
                  desc: "Searchable, taggable notes with one-click AI summarization and automatic action-item extraction.",
                  color: "#06b6d4",
                },
                {
                  icon: Flame,
                  title: "Habit Streak Matrix",
                  desc: "Interactive 14-day completion grid tracking current streaks, longest streaks, and weekly target pace.",
                  color: "#10b981",
                },
                {
                  icon: Sparkles,
                  title: "Productivity Insights",
                  desc: "Real-time scoring, peak-hour detection, category breakdowns, and prioritized recommendations from your logs.",
                  color: "#f59e0b",
                },
              ].map(({ icon: Icon, title, desc, color }) => (
                <div key={title} className="card-subtle p-5 space-y-3">
                  <div
                    className="h-9 w-9 rounded-lg flex items-center justify-center"
                    style={{ background: `${color}20`, color }}
                  >
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                  <h3 className="font-semibold text-sm">{title}</h3>
                  <p className="text-xs leading-relaxed" style={{ color: "var(--muted)" }}>
                    {desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t py-6 text-center text-xs" style={{ borderColor: "var(--border)", color: "var(--muted)" }}>
        FocusFlow AI · Built with Next.js, TypeScript, Tailwind CSS, FastAPI &amp; SQLAlchemy
      </footer>
    </div>
  );
}
