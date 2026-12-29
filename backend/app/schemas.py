from datetime import date, datetime
from typing import Literal, Optional
from pydantic import BaseModel, ConfigDict, EmailStr, Field


# --- Auth & Users ---
class UserRegister(BaseModel):
    email: EmailStr
    full_name: str = Field(..., min_length=2, max_length=120)
    password: str = Field(..., min_length=6, max_length=128)


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserUpdate(BaseModel):
    full_name: Optional[str] = Field(None, min_length=2, max_length=120)
    daily_focus_goal_minutes: Optional[int] = Field(None, ge=15, le=720)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: EmailStr
    full_name: str
    daily_focus_goal_minutes: int
    created_at: datetime


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# --- Notes ---
class NoteCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    content: str = ""
    tag: str = Field("General", max_length=50)
    pinned: bool = False


class NoteUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=200)
    content: Optional[str] = None
    tag: Optional[str] = Field(None, max_length=50)
    pinned: Optional[bool] = None


class NoteOut(BaseModel):
    id: int
    title: str
    content: str
    tag: str
    pinned: bool
    ai_summary: Optional[str] = None
    action_items: list[str] = []
    created_at: datetime
    updated_at: datetime


AIEngineName = Literal["openai", "gemini", "groq", "ollama", "local-smart"]


class NoteSummaryResponse(BaseModel):
    summary: str
    action_items: list[str]
    suggested_tag: str
    reading_time_minutes: int
    engine: AIEngineName


# --- Habits ---
class HabitCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    category: str = Field("Wellness", max_length=50)
    color: str = Field("#6366f1", pattern=r"^#[0-9a-fA-F]{6}$")
    target_per_week: int = Field(5, ge=1, le=7)


class HabitUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=120)
    category: Optional[str] = Field(None, max_length=50)
    color: Optional[str] = Field(None, pattern=r"^#[0-9a-fA-F]{6}$")
    target_per_week: Optional[int] = Field(None, ge=1, le=7)


class HabitToggleRequest(BaseModel):
    log_date: Optional[date] = None


class HabitDayStatus(BaseModel):
    date: date
    completed: bool


class HabitOut(BaseModel):
    id: int
    name: str
    category: str
    color: str
    target_per_week: int
    current_streak: int
    longest_streak: int
    completed_this_week: int
    completed_today: bool
    completion_rate_14d: int
    history_14d: list[HabitDayStatus]
    created_at: datetime


# --- Focus Sessions ---
class FocusSessionCreate(BaseModel):
    task_label: str = Field("Deep Work", min_length=1, max_length=200)
    category: str = Field("Engineering", max_length=50)
    duration_minutes: int = Field(..., ge=1, le=180)
    mode: Literal["focus", "short_break", "long_break"] = "focus"
    completed: bool = True
    started_at: Optional[datetime] = None


class FocusSessionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    task_label: str
    category: str
    duration_minutes: int
    mode: str
    completed: bool
    started_at: datetime
    completed_at: datetime


class DailyFocusPoint(BaseModel):
    date: str
    label: str
    minutes: int
    sessions: int


class CategoryBreakdownItem(BaseModel):
    category: str
    minutes: int
    percentage: int


class FocusStatsOut(BaseModel):
    today_minutes: int
    week_minutes: int
    total_sessions_week: int
    avg_session_minutes: int
    daily_goal_minutes: int
    goal_progress_pct: int
    peak_hour_label: str
    last_7_days: list[DailyFocusPoint]
    category_breakdown: list[CategoryBreakdownItem]


# --- Insights & Dashboard ---
class InsightRecommendation(BaseModel):
    title: str
    description: str
    priority: Literal["high", "medium", "low"]
    category: Literal["focus", "habits", "notes", "balance"]


class InsightsReportOut(BaseModel):
    engine: AIEngineName
    productivity_score: int
    score_trend_delta: int
    headline: str
    summary: str
    peak_focus_window: str
    best_day: str
    weekly_focus_minutes: int
    prev_week_focus_minutes: int
    habit_consistency_pct: int
    active_best_streak: int
    notes_with_actions: int
    recommendations: list[InsightRecommendation]
    focus_trend_14d: list[DailyFocusPoint]
    category_breakdown: list[CategoryBreakdownItem]
    generated_at: datetime


class DashboardOverviewOut(BaseModel):
    today_focus_minutes: int
    daily_goal_minutes: int
    goal_progress_pct: int
    active_streak: int
    weekly_sessions: int
    habit_completion_rate_pct: int
    productivity_score: int
    last_7_days_focus: list[DailyFocusPoint]
    habits_today: list[HabitOut]
    recent_notes: list[NoteOut]
    recent_sessions: list[FocusSessionOut]
    top_insights: list[InsightRecommendation]
    insights_engine: AIEngineName


# --- Kanban Tasks ---
TaskStatus = Literal["todo", "in_progress", "done"]
TaskPriority = Literal["low", "medium", "high"]


class TaskCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    description: str = ""
    status: TaskStatus = "todo"
    priority: TaskPriority = "medium"
    category: str = Field("Engineering", max_length=50)
    due_date: Optional[date] = None


class TaskUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=200)
    description: Optional[str] = None
    status: Optional[TaskStatus] = None
    priority: Optional[TaskPriority] = None
    category: Optional[str] = Field(None, max_length=50)
    due_date: Optional[date] = None
    position: Optional[int] = Field(None, ge=0)


class TaskReorderItem(BaseModel):
    id: int
    status: TaskStatus
    position: int = Field(..., ge=0)


class TaskReorderRequest(BaseModel):
    items: list[TaskReorderItem]


class TaskOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    description: str
    status: TaskStatus
    priority: TaskPriority
    category: str
    due_date: Optional[date] = None
    position: int
    created_at: datetime
    updated_at: datetime


# --- AI Productivity Chat ---
class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)


class ChatMessageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    role: Literal["user", "assistant"]
    content: str
    engine: str
    created_at: datetime


class ChatContextSnapshot(BaseModel):
    today_focus_minutes: int
    daily_goal_minutes: int
    weekly_focus_minutes: int
    open_tasks_count: int
    high_priority_tasks_count: int
    active_best_streak: int
    notes_count: int
    peak_window: str


class ChatResponse(BaseModel):
    user_message: ChatMessageOut
    assistant_message: ChatMessageOut
    context: ChatContextSnapshot
