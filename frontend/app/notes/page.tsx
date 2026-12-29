"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckSquare,
  Download,
  Pin,
  Plus,
  Save,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/providers";
import { formatAIEngineLabel, type Note, type NoteSummaryResponse } from "@/lib/types";

const TAGS = ["All", "Engineering", "Strategy", "Meeting", "Learning", "Personal", "General"];

export default function NotesPage() {
  const { user } = useAuth();
  const [notes, setNotes] = useState<Note[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [tagFilter, setTagFilter] = useState("All");

  // Editor state
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [tag, setTag] = useState("General");
  const [pinned, setPinned] = useState(false);

  const [saving, setSaving] = useState(false);
  const [summarizing, setSummarizing] = useState(false);
  const [summaryResult, setSummaryResult] = useState<NoteSummaryResponse | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const selectNote = useCallback((note: Note | null) => {
    setSelectedId(note ? note.id : null);
    setTitle(note?.title || "");
    setContent(note?.content || "");
    setTag(note?.tag || "General");
    setPinned(note?.pinned || false);
    setSummaryResult(
      note?.ai_summary
        ? {
            summary: note.ai_summary,
            action_items: note.action_items || [],
            suggested_tag: note.tag,
            reading_time_minutes: Math.max(1, Math.ceil((note.content || "").split(/\s+/).length / 200)),
            engine: "local-smart",
          }
        : null
    );
  }, []);

  const loadNotes = useCallback(async () => {
    const list = await api.listNotes({ search: search || undefined, tag: tagFilter });
    setNotes(list);
    setSelectedId((curr) => {
      if (curr && list.some((n) => n.id === curr)) return curr;
      const first = list[0] || null;
      if (first) {
        setTitle(first.title);
        setContent(first.content);
        setTag(first.tag);
        setPinned(first.pinned);
        setSummaryResult(
          first.ai_summary
            ? {
                summary: first.ai_summary,
                action_items: first.action_items || [],
                suggested_tag: first.tag,
                reading_time_minutes: Math.max(
                  1,
                  Math.ceil((first.content || "").split(/\s+/).length / 200)
                ),
                engine: "local-smart",
              }
            : null
        );
        return first.id;
      }
      return null;
    });
  }, [search, tagFilter]);

  useEffect(() => {
    if (!user) return;
    const t = setTimeout(() => {
      loadNotes().catch(() => {});
    }, 180);
    return () => clearTimeout(t);
  }, [user, loadNotes]);

  const flash = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 2800);
  };

  const handleCreate = async () => {
    const created = await api.createNote({
      title: "Untitled Note",
      content: "- [ ] Add your first action item here\n",
      tag: tagFilter !== "All" ? tagFilter : "General",
      pinned: false,
    });
    const list = await api.listNotes({ tag: tagFilter });
    setNotes(list);
    selectNote(created);
    flash("Created new note");
  };

  const handleSave = async () => {
    if (!selectedId || !title.trim()) return;
    setSaving(true);
    try {
      const updated = await api.updateNote(selectedId, {
        title: title.trim(),
        content,
        tag,
        pinned,
      });
      setNotes((prev) =>
        prev
          .map((n) => (n.id === updated.id ? updated : n))
          .sort((a, b) => Number(b.pinned) - Number(a.pinned))
      );
      flash("Saved changes");
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePin = async () => {
    if (!selectedId) return;
    const nextPinned = !pinned;
    setPinned(nextPinned);
    const updated = await api.updateNote(selectedId, { pinned: nextPinned });
    setNotes((prev) =>
      prev
        .map((n) => (n.id === updated.id ? updated : n))
        .sort((a, b) => Number(b.pinned) - Number(a.pinned))
    );
  };

  const handleDelete = async () => {
    if (!selectedId) return;
    await api.deleteNote(selectedId);
    const remaining = notes.filter((n) => n.id !== selectedId);
    setNotes(remaining);
    selectNote(remaining[0] || null);
    flash("Note deleted");
  };

  const handleSummarize = async () => {
    if (!selectedId) return;
    setSummarizing(true);
    try {
      // Save latest editor content first so AI sees current edits
      await api.updateNote(selectedId, { title: title.trim() || "Untitled", content, tag, pinned });
      const res = await api.summarizeNote(selectedId);
      setSummaryResult(res);
      setNotes((prev) =>
        prev.map((n) =>
          n.id === selectedId
            ? { ...n, ai_summary: res.summary, action_items: res.action_items }
            : n
        )
      );
      flash("AI summary generated");
    } finally {
      setSummarizing(false);
    }
  };

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">Smart Notes</h1>
            <p className="text-sm mt-1" style={{ color: "var(--muted)" }}>
              Capture ideas, meeting notes, and specs — extract summaries and action items in one click.
            </p>
          </div>
          <div className="flex items-center gap-2.5 self-start sm:self-auto">
            <button
              onClick={() => api.downloadExport("/api/export/notes.md", "focusflow-notes.md")}
              className="btn-ghost px-3.5 py-2 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Export Markdown
            </button>
            <button
              onClick={handleCreate}
              className="btn-primary px-4 py-2 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              New Note
            </button>
          </div>
        </div>

        <div className="grid lg:grid-cols-12 gap-5 min-h-[600px]">
          {/* Note List Sidebar */}
          <div className="lg:col-span-4 card p-4 flex flex-col gap-3">
            <div className="relative">
              <Search
                className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2"
                style={{ color: "var(--muted)" }}
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search notes..."
                className="input-field w-full pl-9 pr-3 py-2 text-xs"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {TAGS.map((t) => {
                const active = tagFilter === t;
                return (
                  <button
                    key={t}
                    onClick={() => setTagFilter(t)}
                    className="px-2.5 py-1 rounded-full text-[11px] font-medium cursor-pointer transition-colors"
                    style={{
                      background: active ? "var(--accent-soft)" : "var(--surface-2)",
                      color: active ? "var(--accent-hover)" : "var(--muted)",
                      border: "1px solid var(--border)",
                    }}
                  >
                    {t}
                  </button>
                );
              })}
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1 mt-1">
              {notes.length === 0 ? (
                <p className="text-xs text-center py-10" style={{ color: "var(--muted)" }}>
                  No notes match your filter.
                </p>
              ) : (
                notes.map((n) => {
                  const active = n.id === selectedId;
                  return (
                    <button
                      key={n.id}
                      onClick={() => selectNote(n)}
                      className="w-full text-left p-3 rounded-xl border transition-colors cursor-pointer"
                      style={{
                        background: active ? "var(--accent-soft)" : "var(--surface-2)",
                        borderColor: active
                          ? "color-mix(in srgb, var(--accent) 45%, transparent)"
                          : "var(--border)",
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold truncate flex items-center gap-1.5">
                          {n.pinned && <Pin className="h-3 w-3 text-amber-400 shrink-0" />}
                          {n.title}
                        </span>
                        <span
                          className="text-[10px] px-1.5 py-0.5 rounded shrink-0"
                          style={{ background: "var(--surface)", color: "var(--muted)" }}
                        >
                          {n.tag}
                        </span>
                      </div>
                      <p className="text-[11px] mt-1 line-clamp-2" style={{ color: "var(--muted)" }}>
                        {n.ai_summary || n.content || "Empty note"}
                      </p>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Editor Pane */}
          <div className="lg:col-span-8 card p-5 sm:p-6 flex flex-col gap-4">
            {!selectedId ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center gap-3 py-16">
                <Sparkles className="h-8 w-8 text-indigo-400" />
                <p className="text-sm font-medium">Select a note or create a new one</p>
                <button onClick={handleCreate} className="btn-primary px-4 py-2 text-xs cursor-pointer">
                  Create your first note
                </button>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b" style={{ borderColor: "var(--border)" }}>
                  <div className="flex items-center gap-2">
                    <select
                      value={tag}
                      onChange={(e) => setTag(e.target.value)}
                      className="input-field px-2.5 py-1.5 text-xs"
                    >
                      {TAGS.filter((t) => t !== "All").map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={handleTogglePin}
                      className="btn-ghost p-1.5 cursor-pointer"
                      title={pinned ? "Unpin note" : "Pin note"}
                      style={{ color: pinned ? "var(--amber)" : "var(--muted)" }}
                    >
                      <Pin className="h-4 w-4" />
                    </button>
                    {statusMsg && (
                      <span className="text-xs" style={{ color: "var(--emerald)" }}>
                        {statusMsg}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleSummarize}
                      disabled={summarizing}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      style={{
                        background: "var(--accent-soft)",
                        color: "var(--accent-hover)",
                        border: "1px solid color-mix(in srgb, var(--accent) 30%, transparent)",
                      }}
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {summarizing ? "Analyzing..." : "AI Summarize"}
                    </button>
                    <button
                      onClick={handleSave}
                      disabled={saving}
                      className="btn-primary px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Save className="h-3.5 w-3.5" />
                      {saving ? "Saving..." : "Save"}
                    </button>
                    <button
                      onClick={handleDelete}
                      title="Delete note"
                      className="btn-ghost p-1.5 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Note title..."
                  className="bg-transparent text-xl font-semibold outline-none w-full"
                />

                <textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Write your thoughts, meeting takeaways, or TODO checklists (- [ ] task)..."
                  className="flex-1 min-h-[240px] bg-transparent text-sm leading-relaxed outline-none resize-none font-sans"
                  style={{ color: "var(--text-secondary)" }}
                />

                {/* AI Summary Panel */}
                {summaryResult && (
                  <div
                    className="rounded-xl p-4 space-y-3 border"
                    style={{
                      background: "var(--accent-soft)",
                      borderColor: "color-mix(in srgb, var(--accent) 28%, transparent)",
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold flex items-center gap-1.5" style={{ color: "var(--accent-hover)" }}>
                        <Sparkles className="h-3.5 w-3.5" />
                        AI Summary &amp; Extracted Actions
                      </span>
                      <span className="text-[10px] uppercase tracking-wider" style={{ color: "var(--muted)" }}>
                        {formatAIEngineLabel(summaryResult.engine)} · {summaryResult.reading_time_minutes} min read
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed" style={{ color: "var(--text)" }}>
                      {summaryResult.summary}
                    </p>
                    {summaryResult.action_items.length > 0 && (
                      <ul className="space-y-1.5 pt-1">
                        {summaryResult.action_items.map((item, i) => (
                          <li key={i} className="text-xs flex items-start gap-2" style={{ color: "var(--text-secondary)" }}>
                            <CheckSquare className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-0.5" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
