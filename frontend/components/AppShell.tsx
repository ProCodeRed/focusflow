"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bot,
  Flame,
  KanbanSquare,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  NotebookPen,
  Sparkles,
  Sun,
  Timer,
  X,
  Zap,
} from "lucide-react";
import { useAuth, useTheme } from "@/lib/providers";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/tasks", label: "Tasks Board", icon: KanbanSquare },
  { href: "/focus", label: "Focus Timer", icon: Timer },
  { href: "/notes", label: "Smart Notes", icon: NotebookPen },
  { href: "/habits", label: "Habit Streaks", icon: Flame },
  { href: "/insights", label: "AI Insights", icon: Sparkles },
  { href: "/assistant", label: "AI Assistant", icon: Bot },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [loading, user, router]);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 rounded-xl flex items-center justify-center bg-indigo-500/15 text-indigo-400 animate-pulse">
            <Zap className="h-5 w-5" />
          </div>
          <p className="text-sm" style={{ color: "var(--muted)" }}>
            Loading workspace...
          </p>
        </div>
      </div>
    );
  }

  const initials = user.full_name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const SidebarContent = (
    <div className="flex flex-col h-full p-4">
      {/* Brand */}
      <Link href="/dashboard" className="flex items-center gap-2.5 px-2 py-1.5 mb-6">
        <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-indigo-500 to-cyan-500 flex items-center justify-center text-white shadow-sm">
          <Zap className="h-4 w-4" />
        </div>
        <div className="flex flex-col leading-none">
          <span className="font-semibold tracking-tight text-sm">FocusFlow</span>
          <span className="text-[11px] mt-0.5" style={{ color: "var(--muted)" }}>
            AI Workspace
          </span>
        </div>
      </Link>

      {/* Navigation */}
      <nav className="flex-1 space-y-1">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors"
              style={{
                background: active ? "var(--accent-soft)" : "transparent",
                color: active ? "var(--accent-hover)" : "var(--text-secondary)",
              }}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Bottom Controls */}
      <div className="pt-4 mt-4 border-t space-y-2.5" style={{ borderColor: "var(--border)" }}>
        <button
          onClick={toggleTheme}
          className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer"
          style={{
            background: "var(--surface-2)",
            color: "var(--text-secondary)",
            border: "1px solid var(--border)",
          }}
        >
          <span className="flex items-center gap-2">
            {theme === "dark" ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
            {theme === "dark" ? "Dark Slate" : "Light Mode"}
          </span>
          <span
            className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded"
            style={{ background: "var(--surface-hover)", color: "var(--muted)" }}
          >
            Switch
          </span>
        </button>

        <div className="flex items-center gap-2.5 px-2 py-1.5">
          <div className="h-8 w-8 rounded-full bg-gradient-to-br from-indigo-500/80 to-emerald-500/80 flex items-center justify-center text-white text-xs font-semibold shrink-0">
            {initials || "FF"}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium truncate">{user.full_name}</p>
            <p className="text-[11px] truncate" style={{ color: "var(--muted)" }}>
              {user.email}
            </p>
          </div>
          <button
            onClick={() => {
              logout();
              router.replace("/login");
            }}
            title="Sign out"
            className="p-1.5 rounded-lg transition-colors cursor-pointer hover:bg-rose-500/15 hover:text-rose-400"
            style={{ color: "var(--muted)" }}
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex">
      {/* Desktop Sidebar */}
      <aside
        className="hidden md:block w-60 shrink-0 sticky top-0 h-screen border-r"
        style={{ background: "var(--surface)", borderColor: "var(--border)" }}
      >
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside
            className="relative w-64 max-w-[80vw] h-full border-r z-10"
            style={{ background: "var(--surface)", borderColor: "var(--border)" }}
          >
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute top-4 right-4 p-1.5 rounded-lg"
              style={{ color: "var(--muted)" }}
            >
              <X className="h-5 w-5" />
            </button>
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Top Bar */}
        <header
          className="md:hidden sticky top-0 z-30 flex items-center justify-between px-4 py-3 border-b backdrop-blur-md"
          style={{ background: "var(--surface)", borderColor: "var(--border)" }}
        >
          <button
            onClick={() => setMobileOpen(true)}
            className="p-1.5 rounded-lg"
            style={{ color: "var(--text)" }}
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="font-semibold text-sm flex items-center gap-1.5">
            <Zap className="h-4 w-4 text-indigo-400" />
            FocusFlow
          </span>
          <button
            onClick={toggleTheme}
            className="p-1.5 rounded-lg"
            style={{ color: "var(--muted)" }}
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </header>

        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
