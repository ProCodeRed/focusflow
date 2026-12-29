export interface User {
  id: number;
  email: string;
  full_name: string;
  daily_focus_goal_minutes: number;
  created_at: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface Note {
  id: number;
  title: string;
  content: string;
  tag: string;
  pinned: boolean;
  ai_summary: string | null;
  action_items: string[];
  created_at: string;
  updated_at: string;
}

export type AIEngineName = "openai" | "gemini" | "groq" | "ollama" | "local-smart";

export function formatAIEngineLabel(engine: string): string {
  switch (engine) {
    case "openai":
      return "OpenAI";
    case "gemini":
      return "Google Gemini";
    case "groq":
      return "Groq LLM";
    case "ollama":
      return "Ollama Local LLM";
    default:
      return "Local Smart Engine";
  }
}

export interface NoteSummaryResponse {
  summary: string;
  action_items: string[];
  suggested_tag: string;
  reading_time_minutes: number;
  engine: AIEngineName;
}

export interface HabitDayStatus {
  date: string;
  completed: boolean;
}

export interface Habit {
  id: number;
  name: string;
  category: string;
  color: string;
  target_per_week: number;
  current_streak: number;
  longest_streak: number;
  completed_this_week: number;
  completed_today: boolean;
  completion_rate_14d: number;
  history_14d: HabitDayStatus[];
  created_at: string;
}

export type FocusMode = "focus" | "short_break" | "long_break";

export interface FocusSession {
  id: number;
  task_label: string;
  category: string;
  duration_minutes: number;
  mode: FocusMode;
  completed: boolean;
  started_at: string;
  completed_at: string;
}

export interface DailyFocusPoint {
  date: string;
  label: string;
  minutes: number;
  sessions: number;
}

export interface CategoryBreakdownItem {
  category: string;
  minutes: number;
  percentage: number;
}

export interface FocusStats {
  today_minutes: number;
  week_minutes: number;
  total_sessions_week: number;
  avg_session_minutes: number;
  daily_goal_minutes: number;
  goal_progress_pct: number;
  peak_hour_label: string;
  last_7_days: DailyFocusPoint[];
  category_breakdown: CategoryBreakdownItem[];
}

export interface InsightRecommendation {
  title: string;
  description: string;
  priority: "high" | "medium" | "low";
  category: "focus" | "habits" | "notes" | "balance";
}

export interface InsightsReport {
  engine: AIEngineName;
  productivity_score: number;
  score_trend_delta: number;
  headline: string;
  summary: string;
  peak_focus_window: string;
  best_day: string;
  weekly_focus_minutes: number;
  prev_week_focus_minutes: number;
  habit_consistency_pct: number;
  active_best_streak: number;
  notes_with_actions: number;
  recommendations: InsightRecommendation[];
  focus_trend_14d: DailyFocusPoint[];
  category_breakdown: CategoryBreakdownItem[];
  generated_at: string;
}

export interface DashboardOverview {
  today_focus_minutes: number;
  daily_goal_minutes: number;
  goal_progress_pct: number;
  active_streak: number;
  weekly_sessions: number;
  habit_completion_rate_pct: number;
  productivity_score: number;
  last_7_days_focus: DailyFocusPoint[];
  habits_today: Habit[];
  recent_notes: Note[];
  recent_sessions: FocusSession[];
  top_insights: InsightRecommendation[];
  insights_engine: AIEngineName;
}

export type TaskStatus = "todo" | "in_progress" | "done";
export type TaskPriority = "low" | "medium" | "high";

export interface Task {
  id: number;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  category: string;
  due_date: string | null;
  position: number;
  created_at: string;
  updated_at: string;
}

export interface ChatMessage {
  id: number;
  role: "user" | "assistant";
  content: string;
  engine: string;
  created_at: string;
}

export interface ChatContextSnapshot {
  today_focus_minutes: number;
  daily_goal_minutes: number;
  weekly_focus_minutes: number;
  open_tasks_count: number;
  high_priority_tasks_count: number;
  active_best_streak: number;
  notes_count: number;
  peak_window: string;
}

export interface ChatResponse {
  user_message: ChatMessage;
  assistant_message: ChatMessage;
  context: ChatContextSnapshot;
}
