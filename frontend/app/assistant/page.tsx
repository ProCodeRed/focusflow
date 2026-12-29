"use client";

import React, { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { Bot, Send, Sparkles, Trash2, User as UserIcon } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/providers";
import { formatAIEngineLabel, type ChatContextSnapshot, type ChatMessage } from "@/lib/types";

const QUICK_PROMPTS = [
  "Plan my focus blocks for today",
  "Which tasks should I prioritize?",
  "How are my habit streaks doing?",
  "Give me a weekly progress review",
  "Summarize my notes status",
];

function renderFormattedText(text: string) {
  const lines = text.split("\n");
  return lines.map((line, i) => {
    const trimmed = line.trim();
    if (!trimmed) return <div key={i} className="h-2" />;
    const isBullet = trimmed.startsWith("- ") || trimmed.startsWith("* ");
    const content = isBullet ? trimmed.slice(2) : trimmed;

    // Parse **bold** and `code` segments safely via React nodes
    const parts = content.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((seg, idx) => {
      if (seg.startsWith("**") && seg.endsWith("**")) {
        return (
          <strong key={idx} className="font-semibold" style={{ color: "var(--text)" }}>
            {seg.slice(2, -2)}
          </strong>
        );
      }
      if (seg.startsWith("`") && seg.endsWith("`")) {
        return (
          <code
            key={idx}
            className="font-mono text-[11px] px-1 py-0.5 rounded"
            style={{ background: "var(--surface)", color: "var(--accent-hover)" }}
          >
            {seg.slice(1, -1)}
          </code>
        );
      }
      return <React.Fragment key={idx}>{seg}</React.Fragment>;
    });

    if (isBullet) {
      return (
        <div key={i} className="flex items-start gap-2 pl-1">
          <span className="h-1.5 w-1.5 rounded-full bg-indigo-400 mt-1.5 shrink-0" />
          <span>{parts}</span>
        </div>
      );
    }
    return <p key={i}>{parts}</p>;
  });
}

export default function AssistantPage() {
  const { user } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [context, setContext] = useState<ChatContextSnapshot | null>(null);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);

  const loadHistory = useCallback(async () => {
    const hist = await api.getChatHistory();
    setMessages(hist);
  }, []);

  useEffect(() => {
    if (user) {
      loadHistory().catch(() => {});
    }
  }, [user, loadHistory]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setSending(true);
    setInput("");
    try {
      const res = await api.sendChat(trimmed);
      setMessages((prev) => [...prev, res.user_message, res.assistant_message]);
      setContext(res.context);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  const handleClear = async () => {
    await api.clearChatHistory();
    setMessages([]);
  };

  return (
    <AppShell>
      <div className="flex flex-col h-[calc(100vh-8rem)] sm:h-[calc(100vh-5.5rem)] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 shrink-0">
          <div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight flex items-center gap-2.5">
              <Bot className="h-6 w-6 text-indigo-400" />
              AI Productivity Assistant
            </h1>
            <p className="text-sm mt-1" style={{ color: "var(--muted)" }}>
              Grounded in your real focus sessions, Kanban tasks, habit streaks, and smart notes.
            </p>
          </div>
          <button
            onClick={handleClear}
            disabled={messages.length === 0}
            className="btn-ghost px-3 py-2 text-xs font-medium inline-flex items-center gap-1.5 self-start cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear Chat
          </button>
        </div>

        {/* Live Context Chips */}
        {context && (
          <div className="flex flex-wrap gap-2 shrink-0 text-[11px]">
            {[
              `Today: ${context.today_focus_minutes}/${context.daily_goal_minutes}m`,
              `Open tasks: ${context.open_tasks_count}`,
              `High priority: ${context.high_priority_tasks_count}`,
              `Best streak: ${context.active_best_streak}d`,
              `Peak: ${context.peak_window}`,
            ].map((chip) => (
              <span
                key={chip}
                className="px-2.5 py-1 rounded-full tabular-nums"
                style={{
                  background: "var(--accent-soft)",
                  color: "var(--accent-hover)",
                  border: "1px solid color-mix(in srgb, var(--accent) 25%, transparent)",
                }}
              >
                {chip}
              </span>
            ))}
          </div>
        )}

        {/* Chat Container */}
        <div className="card flex-1 min-h-0 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center gap-3 py-10">
                <div className="h-12 w-12 rounded-2xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center">
                  <Sparkles className="h-6 w-6" />
                </div>
                <p className="text-sm font-medium">Ask anything about your workspace</p>
                <p className="text-xs max-w-sm" style={{ color: "var(--muted)" }}>
                  I read your live tasks, streaks, notes, and focus logs to help you plan high-leverage days.
                </p>
              </div>
            ) : (
              messages.map((msg) => {
                const isUser = msg.role === "user";
                return (
                  <div
                    key={msg.id}
                    className={`flex gap-3 ${isUser ? "justify-end" : "justify-start"}`}
                  >
                    {!isUser && (
                      <div className="h-8 w-8 rounded-xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center shrink-0 mt-0.5">
                        <Bot className="h-4 w-4" />
                      </div>
                    )}
                    <div
                      className="max-w-[82%] sm:max-w-[70%] rounded-2xl px-4 py-3 text-xs sm:text-sm leading-relaxed space-y-1.5"
                      style={{
                        background: isUser ? "var(--accent)" : "var(--surface-2)",
                        color: isUser ? "#ffffff" : "var(--text-secondary)",
                        border: isUser ? "none" : "1px solid var(--border)",
                      }}
                    >
                      {isUser ? msg.content : renderFormattedText(msg.content)}
                      {!isUser && (
                        <div className="pt-1 text-[10px] uppercase tracking-wider opacity-60">
                          {formatAIEngineLabel(msg.engine)}
                        </div>
                      )}
                    </div>
                    {isUser && (
                      <div
                        className="h-8 w-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
                        style={{ background: "var(--surface-2)", border: "1px solid var(--border)", color: "var(--muted)" }}
                      >
                        <UserIcon className="h-4 w-4" />
                      </div>
                    )}
                  </div>
                );
              })
            )}
            {sending && (
              <div className="flex gap-3 items-center">
                <div className="h-8 w-8 rounded-xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center">
                  <Bot className="h-4 w-4 animate-pulse" />
                </div>
                <span className="text-xs" style={{ color: "var(--muted)" }}>
                  Analyzing your workspace...
                </span>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Quick Prompts + Composer */}
          <div className="p-4 border-t space-y-3" style={{ borderColor: "var(--border)", background: "var(--surface)" }}>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  disabled={sending}
                  onClick={() => sendMessage(q)}
                  className="px-3 py-1.5 rounded-full text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors"
                  style={{
                    background: "var(--surface-2)",
                    color: "var(--text-secondary)",
                    border: "1px solid var(--border)",
                  }}
                >
                  {q}
                </button>
              ))}
            </div>
            <form onSubmit={handleSubmit} className="flex gap-2.5">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask FocusFlow AI to plan your day, review tasks, or check streaks..."
                className="input-field flex-1 px-4 py-2.5 text-sm"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                className="btn-primary px-4 py-2.5 text-sm inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="h-4 w-4" />
                <span className="hidden sm:inline">Send</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
