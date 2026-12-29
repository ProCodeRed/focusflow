"use client";

import { DragEvent, FormEvent, useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Download,
  GripVertical,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/providers";
import type { Task, TaskPriority, TaskStatus } from "@/lib/types";

const COLUMNS: { status: TaskStatus; title: string; dot: string }[] = [
  { status: "todo", title: "To Do", dot: "#8b95a9" },
  { status: "in_progress", title: "In Progress", dot: "#6366f1" },
  { status: "done", title: "Done", dot: "#10b981" },
];

const CATEGORIES = ["Engineering", "Design", "Planning", "Writing", "Learning", "General"];

const PRIORITY_STYLE: Record<TaskPriority, { bg: string; color: string }> = {
  high: { bg: "var(--rose-soft)", color: "var(--rose)" },
  medium: { bg: "var(--amber-soft)", color: "var(--amber)" },
  low: { bg: "var(--cyan-soft)", color: "var(--cyan)" },
};

export default function TasksPage() {
  const { user } = useAuth();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [draggingId, setDraggingId] = useState<number | null>(null);
  const [dragOverCol, setDragOverCol] = useState<TaskStatus | null>(null);
  const [exporting, setExporting] = useState(false);

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<TaskStatus>("todo");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [category, setCategory] = useState("Engineering");
  const [dueDate, setDueDate] = useState("");

  const loadTasks = useCallback(async () => {
    const list = await api.listTasks();
    setTasks(list);
  }, []);

  useEffect(() => {
    if (user) {
      loadTasks().catch(() => {});
    }
  }, [user, loadTasks]);

  const openCreate = (col: TaskStatus) => {
    setEditing(null);
    setTitle("");
    setDescription("");
    setStatus(col);
    setPriority("medium");
    setCategory("Engineering");
    setDueDate("");
    setShowModal(true);
  };

  const openEdit = (task: Task) => {
    setEditing(task);
    setTitle(task.title);
    setDescription(task.description);
    setStatus(task.status);
    setPriority(task.priority);
    setCategory(task.category);
    setDueDate(task.due_date || "");
    setShowModal(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (editing) {
      const updated = await api.updateTask(editing.id, {
        title: title.trim(),
        description: description.trim(),
        status,
        priority,
        category,
        due_date: dueDate || null,
      });
      setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    } else {
      const created = await api.createTask({
        title: title.trim(),
        description: description.trim(),
        status,
        priority,
        category,
        due_date: dueDate || null,
      });
      setTasks((prev) => [...prev, created]);
    }
    setShowModal(false);
  };

  const moveTask = async (taskId: number, targetStatus: TaskStatus) => {
    const current = tasks.find((t) => t.id === taskId);
    if (!current || current.status === targetStatus) return;

    const updated = tasks.map((t) =>
      t.id === taskId ? { ...t, status: targetStatus } : t
    );
    setTasks(updated);

    const colItems = updated
      .filter((t) => t.status === targetStatus)
      .map((t, idx) => ({ id: t.id, status: targetStatus, position: idx }));
    const saved = await api.reorderTasks(colItems);
    setTasks(saved);
  };

  const handleDelete = async (id: number) => {
    await api.deleteTask(id);
    setTasks((prev) => prev.filter((t) => t.id !== id));
    if (editing?.id === id) setShowModal(false);
  };

  const handleDragStart = (e: DragEvent<HTMLDivElement>, taskId: number) => {
    setDraggingId(taskId);
    e.dataTransfer.setData("text/plain", String(taskId));
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDrop = async (e: DragEvent<HTMLDivElement>, col: TaskStatus) => {
    e.preventDefault();
    const rawId = e.dataTransfer.getData("text/plain");
    const taskId = Number(rawId) || draggingId;
    setDragOverCol(null);
    setDraggingId(null);
    if (taskId) {
      await moveTask(taskId, col);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      await api.downloadExport("/api/export/tasks.csv", "focusflow-tasks.csv");
    } finally {
      setExporting(false);
    }
  };

  const todayIso = new Date().toISOString().slice(0, 10);

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">Tasks Board</h1>
            <p className="text-sm mt-1" style={{ color: "var(--muted)" }}>
              Drag cards between columns or use quick-move arrows to manage your sprint backlog.
            </p>
          </div>
          <div className="flex items-center gap-2.5 self-start sm:self-auto">
            <button
              onClick={handleExport}
              disabled={exporting}
              className="btn-ghost px-3.5 py-2 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              {exporting ? "Exporting..." : "Export CSV"}
            </button>
            <button
              onClick={() => openCreate("todo")}
              className="btn-primary px-4 py-2 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Add Task
            </button>
          </div>
        </div>

        {/* 3-Column Kanban Board */}
        <div className="grid lg:grid-cols-3 gap-5 items-start">
          {COLUMNS.map((col, colIdx) => {
            const colTasks = tasks.filter((t) => t.status === col.status);
            const isOver = dragOverCol === col.status;
            return (
              <div
                key={col.status}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverCol(col.status);
                }}
                onDragLeave={() => setDragOverCol((curr) => (curr === col.status ? null : curr))}
                onDrop={(e) => handleDrop(e, col.status)}
                className="card p-4 space-y-3 min-h-[420px] transition-colors"
                style={{
                  borderColor: isOver ? "var(--accent)" : "var(--border)",
                  background: isOver ? "color-mix(in srgb, var(--accent-soft) 45%, var(--surface))" : "var(--surface)",
                }}
              >
                <div className="flex items-center justify-between px-1 pb-1">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: col.dot }} />
                    <h2 className="text-sm font-semibold">{col.title}</h2>
                    <span
                      className="text-[11px] font-semibold tabular-nums px-2 py-0.5 rounded-full"
                      style={{ background: "var(--surface-2)", color: "var(--muted)" }}
                    >
                      {colTasks.length}
                    </span>
                  </div>
                  <button
                    onClick={() => openCreate(col.status)}
                    title={`Add task to ${col.title}`}
                    className="p-1 rounded-lg hover:bg-indigo-500/15 hover:text-indigo-400 cursor-pointer"
                    style={{ color: "var(--muted)" }}
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                <div className="space-y-3">
                  {colTasks.length === 0 ? (
                    <div
                      className="rounded-xl border border-dashed p-8 text-center text-xs"
                      style={{ borderColor: "var(--border-strong)", color: "var(--muted)" }}
                    >
                      Drop a task here
                    </div>
                  ) : (
                    colTasks.map((task) => {
                      const pStyle = PRIORITY_STYLE[task.priority];
                      const overdue = Boolean(task.due_date && task.due_date < todayIso && task.status !== "done");
                      return (
                        <div
                          key={task.id}
                          draggable
                          onDragStart={(e) => handleDragStart(e, task.id)}
                          onDragEnd={() => {
                            setDraggingId(null);
                            setDragOverCol(null);
                          }}
                          className="card-subtle p-3.5 space-y-2.5 cursor-grab active:cursor-grabbing hover:border-indigo-500/40 transition-all group"
                          style={{ opacity: draggingId === task.id ? 0.5 : 1 }}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-1.5 min-w-0">
                              <GripVertical
                                className="h-3.5 w-3.5 mt-0.5 shrink-0 opacity-40 group-hover:opacity-90"
                                style={{ color: "var(--muted)" }}
                              />
                              <button
                                type="button"
                                onClick={() => openEdit(task)}
                                className="text-left text-xs font-semibold leading-snug hover:underline cursor-pointer"
                              >
                                {task.title}
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDelete(task.id)}
                              title="Delete task"
                              className="p-1 rounded opacity-0 group-hover:opacity-100 hover:text-rose-400 cursor-pointer shrink-0"
                              style={{ color: "var(--muted)" }}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          {task.description && (
                            <p className="text-[11px] line-clamp-2 pl-5" style={{ color: "var(--muted)" }}>
                              {task.description}
                            </p>
                          )}

                          <div className="flex flex-wrap items-center justify-between gap-2 pl-5 pt-0.5">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span
                                className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded"
                                style={{ background: pStyle.bg, color: pStyle.color }}
                              >
                                {task.priority}
                              </span>
                              <span
                                className="text-[10px] px-1.5 py-0.5 rounded"
                                style={{ background: "var(--surface)", color: "var(--muted)" }}
                              >
                                {task.category}
                              </span>
                              {task.due_date && (
                                <span
                                  className="text-[10px] inline-flex items-center gap-1 px-1.5 py-0.5 rounded tabular-nums"
                                  style={{
                                    background: overdue ? "var(--rose-soft)" : "var(--surface)",
                                    color: overdue ? "var(--rose)" : "var(--muted)",
                                  }}
                                >
                                  <Calendar className="h-2.5 w-2.5" />
                                  {task.due_date}
                                </span>
                              )}
                            </div>

                            {/* Quick Move Controls */}
                            <div className="flex items-center gap-1">
                              {colIdx > 0 && (
                                <button
                                  type="button"
                                  onClick={() => moveTask(task.id, COLUMNS[colIdx - 1].status)}
                                  title={`Move to ${COLUMNS[colIdx - 1].title}`}
                                  className="p-1 rounded hover:bg-indigo-500/15 hover:text-indigo-400 cursor-pointer"
                                  style={{ color: "var(--muted)" }}
                                >
                                  <ArrowLeft className="h-3.5 w-3.5" />
                                </button>
                              )}
                              {colIdx < COLUMNS.length - 1 && (
                                <button
                                  type="button"
                                  onClick={() => moveTask(task.id, COLUMNS[colIdx + 1].status)}
                                  title={`Move to ${COLUMNS[colIdx + 1].title}`}
                                  className="p-1 rounded hover:bg-indigo-500/15 hover:text-indigo-400 cursor-pointer"
                                  style={{ color: "var(--muted)" }}
                                >
                                  <ArrowRight className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Create / Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="card w-full max-w-md p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-base">{editing ? "Edit Task" : "New Task"}</h2>
              <button onClick={() => setShowModal(false)} className="p-1 cursor-pointer" style={{ color: "var(--muted)" }}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                  Title
                </label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Benchmark API latency"
                  className="input-field w-full px-3.5 py-2.5 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                  Description
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional details or acceptance criteria..."
                  className="input-field w-full px-3.5 py-2 text-sm resize-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                    Column
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as TaskStatus)}
                    className="input-field w-full px-3 py-2 text-sm"
                  >
                    <option value="todo">To Do</option>
                    <option value="in_progress">In Progress</option>
                    <option value="done">Done</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                    Priority
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as TaskPriority)}
                    className="input-field w-full px-3 py-2 text-sm"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium" style={{ color: "var(--text-secondary)" }}>
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="input-field w-full px-3 py-2 text-sm"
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
                    Due Date
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="input-field w-full px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between pt-2">
                {editing ? (
                  <button
                    type="button"
                    onClick={() => handleDelete(editing.id)}
                    className="text-xs font-medium hover:underline cursor-pointer"
                    style={{ color: "var(--rose)" }}
                  >
                    Delete
                  </button>
                ) : (
                  <span />
                )}
                <div className="flex gap-2">
                  <button type="button" onClick={() => setShowModal(false)} className="btn-ghost px-4 py-2 text-xs cursor-pointer">
                    Cancel
                  </button>
                  <button type="submit" className="btn-primary px-4 py-2 text-xs cursor-pointer">
                    {editing ? "Save Changes" : "Create Task"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
