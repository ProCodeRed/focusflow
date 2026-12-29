import type {
  ChatMessage,
  ChatResponse,
  DashboardOverview,
  FocusMode,
  FocusSession,
  FocusStats,
  Habit,
  InsightsReport,
  Note,
  NoteSummaryResponse,
  Task,
  TaskPriority,
  TaskStatus,
  TokenResponse,
  User,
} from "./types";

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/+$/, "");
const TOKEN_KEY = "focusflow_token";

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearStoredToken(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(TOKEN_KEY);
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    cache: "no-store",
  });

  if (res.status === 204) {
    return undefined as T;
  }

  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    const detail =
      data && typeof data === "object" && "detail" in data
        ? String((data as { detail: unknown }).detail)
        : `Request failed (${res.status})`;
    if (res.status === 401 && typeof window !== "undefined") {
      clearStoredToken();
    }
    throw new ApiError(detail, res.status);
  }

  return data as T;
}

export const api = {
  // Auth
  login: (email: string, password: string) =>
    request<TokenResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
  register: (email: string, full_name: string, password: string) =>
    request<TokenResponse>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, full_name, password }),
    }),
  me: () => request<User>("/api/auth/me"),
  updateMe: (payload: { full_name?: string; daily_focus_goal_minutes?: number }) =>
    request<User>("/api/auth/me", {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  // Dashboard & Insights
  getDashboard: () => request<DashboardOverview>("/api/dashboard/overview"),
  getInsights: () => request<InsightsReport>("/api/insights"),

  // Notes
  listNotes: (params?: { search?: string; tag?: string }) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set("search", params.search);
    if (params?.tag && params.tag !== "All") qs.set("tag", params.tag);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request<Note[]>(`/api/notes${suffix}`);
  },
  createNote: (payload: { title: string; content: string; tag: string; pinned?: boolean }) =>
    request<Note>("/api/notes", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateNote: (
    id: number,
    payload: { title?: string; content?: string; tag?: string; pinned?: boolean }
  ) =>
    request<Note>(`/api/notes/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deleteNote: (id: number) =>
    request<void>(`/api/notes/${id}`, { method: "DELETE" }),
  summarizeNote: (id: number) =>
    request<NoteSummaryResponse>(`/api/notes/${id}/summarize`, { method: "POST" }),

  // Habits
  listHabits: () => request<Habit[]>("/api/habits"),
  createHabit: (payload: {
    name: string;
    category: string;
    color: string;
    target_per_week: number;
  }) =>
    request<Habit>("/api/habits", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateHabit: (
    id: number,
    payload: {
      name?: string;
      category?: string;
      color?: string;
      target_per_week?: number;
    }
  ) =>
    request<Habit>(`/api/habits/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deleteHabit: (id: number) =>
    request<void>(`/api/habits/${id}`, { method: "DELETE" }),
  toggleHabit: (id: number, log_date?: string) =>
    request<Habit>(`/api/habits/${id}/toggle`, {
      method: "POST",
      body: JSON.stringify(log_date ? { log_date } : {}),
    }),

  // Focus
  listSessions: (limit = 30) =>
    request<FocusSession[]>(`/api/focus/sessions?limit=${limit}`),
  createSession: (payload: {
    task_label: string;
    category: string;
    duration_minutes: number;
    mode: FocusMode;
    completed?: boolean;
  }) =>
    request<FocusSession>("/api/focus/sessions", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  deleteSession: (id: number) =>
    request<void>(`/api/focus/sessions/${id}`, { method: "DELETE" }),
  getFocusStats: () => request<FocusStats>("/api/focus/stats"),

  // Kanban Tasks
  listTasks: () => request<Task[]>("/api/tasks"),
  createTask: (payload: {
    title: string;
    description?: string;
    status?: TaskStatus;
    priority?: TaskPriority;
    category?: string;
    due_date?: string | null;
  }) =>
    request<Task>("/api/tasks", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateTask: (
    id: number,
    payload: {
      title?: string;
      description?: string;
      status?: TaskStatus;
      priority?: TaskPriority;
      category?: string;
      due_date?: string | null;
      position?: number;
    }
  ) =>
    request<Task>(`/api/tasks/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  reorderTasks: (items: { id: number; status: TaskStatus; position: number }[]) =>
    request<Task[]>("/api/tasks/reorder", {
      method: "POST",
      body: JSON.stringify({ items }),
    }),
  deleteTask: (id: number) =>
    request<void>(`/api/tasks/${id}`, { method: "DELETE" }),

  // AI Assistant Chat
  getChatHistory: () => request<ChatMessage[]>("/api/chat/history"),
  sendChat: (message: string) =>
    request<ChatResponse>("/api/chat", {
      method: "POST",
      body: JSON.stringify({ message }),
    }),
  clearChatHistory: () =>
    request<void>("/api/chat/history", { method: "DELETE" }),

  // Authenticated CSV / Markdown downloads
  downloadExport: async (
    path: "/api/export/focus.csv" | "/api/export/tasks.csv" | "/api/export/habits.csv" | "/api/export/notes.md",
    filename: string
  ) => {
    const token = getStoredToken();
    const res = await fetch(`${API_BASE}${path}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      throw new ApiError(`Export failed (${res.status})`, res.status);
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};
