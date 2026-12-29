import json
from collections import Counter, defaultdict
from datetime import date, datetime, timedelta, timezone

from .models import FocusSession, Habit, HabitLog, Note
from .schemas import (
    CategoryBreakdownItem,
    DailyFocusPoint,
    HabitDayStatus,
    HabitOut,
    NoteOut,
)


def serialize_note(note: Note) -> NoteOut:
    try:
        actions = json.loads(note.action_items_json) if note.action_items_json else []
        if not isinstance(actions, list):
            actions = []
    except (TypeError, ValueError):
        actions = []
    return NoteOut(
        id=note.id,
        title=note.title,
        content=note.content,
        tag=note.tag,
        pinned=note.pinned,
        ai_summary=note.ai_summary,
        action_items=[str(item) for item in actions],
        created_at=note.created_at,
        updated_at=note.updated_at,
    )


def compute_habit_out(habit: Habit, logs: list[HabitLog], today: date | None = None) -> HabitOut:
    today = today or date.today()
    completed_dates = {log.log_date for log in logs if log.completed}

    # Current streak: allow today to be unchecked if yesterday was checked
    current_streak = 0
    cursor = today if today in completed_dates else today - timedelta(days=1)
    while cursor in completed_dates:
        current_streak += 1
        cursor -= timedelta(days=1)

    # Longest streak across all logs
    longest_streak = 0
    if completed_dates:
        sorted_dates = sorted(completed_dates)
        run = 1
        longest_streak = 1
        for prev, curr in zip(sorted_dates, sorted_dates[1:]):
            if (curr - prev).days == 1:
                run += 1
                longest_streak = max(longest_streak, run)
            else:
                run = 1

    # Last 14 days history (oldest -> newest)
    history_14d: list[HabitDayStatus] = []
    completed_14d_count = 0
    for offset in range(13, -1, -1):
        day = today - timedelta(days=offset)
        done = day in completed_dates
        if done:
            completed_14d_count += 1
        history_14d.append(HabitDayStatus(date=day, completed=done))

    # Completed this week (last 7 days including today)
    completed_this_week = sum(
        1 for offset in range(7) if (today - timedelta(days=offset)) in completed_dates
    )

    return HabitOut(
        id=habit.id,
        name=habit.name,
        category=habit.category,
        color=habit.color,
        target_per_week=habit.target_per_week,
        current_streak=current_streak,
        longest_streak=longest_streak,
        completed_this_week=completed_this_week,
        completed_today=today in completed_dates,
        completion_rate_14d=round((completed_14d_count / 14) * 100),
        history_14d=history_14d,
        created_at=habit.created_at,
    )


def build_focus_series(
    sessions: list[FocusSession], days: int = 7, today: date | None = None
) -> list[DailyFocusPoint]:
    today = today or date.today()
    buckets_min: dict[date, int] = defaultdict(int)
    buckets_cnt: dict[date, int] = defaultdict(int)

    for s in sessions:
        if s.mode != "focus" or not s.completed:
            continue
        dt = s.completed_at
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        d = dt.astimezone().date()
        buckets_min[d] += s.duration_minutes
        buckets_cnt[d] += 1

    points: list[DailyFocusPoint] = []
    for offset in range(days - 1, -1, -1):
        d = today - timedelta(days=offset)
        label = d.strftime("%a") if days <= 7 else d.strftime("%b %d")
        points.append(
            DailyFocusPoint(
                date=d.isoformat(),
                label=label,
                minutes=buckets_min[d],
                sessions=buckets_cnt[d],
            )
        )
    return points


def build_category_breakdown(sessions: list[FocusSession]) -> list[CategoryBreakdownItem]:
    totals: dict[str, int] = defaultdict(int)
    for s in sessions:
        if s.mode == "focus" and s.completed:
            totals[s.category or "General"] += s.duration_minutes

    grand_total = sum(totals.values())
    if grand_total == 0:
        return []

    items = [
        CategoryBreakdownItem(
            category=cat,
            minutes=mins,
            percentage=round((mins / grand_total) * 100),
        )
        for cat, mins in sorted(totals.items(), key=lambda kv: kv[1], reverse=True)
    ]
    return items


def find_peak_hour_label(sessions: list[FocusSession]) -> str:
    hour_minutes: Counter[int] = Counter()
    for s in sessions:
        if s.mode == "focus" and s.completed:
            dt = s.started_at
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=timezone.utc)
            hour_minutes[dt.astimezone().hour] += s.duration_minutes
    if not hour_minutes:
        return "09:00 – 11:00"
    peak_hour = hour_minutes.most_common(1)[0][0]
    end_hour = (peak_hour + 2) % 24
    return f"{peak_hour:02d}:00 – {end_hour:02d}:00"


def find_best_day_label(sessions: list[FocusSession]) -> str:
    day_minutes: Counter[str] = Counter()
    for s in sessions:
        if s.mode == "focus" and s.completed:
            dt = s.completed_at
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=timezone.utc)
            day_minutes[dt.astimezone().strftime("%A")] += s.duration_minutes
    if not day_minutes:
        return "Wednesday"
    return day_minutes.most_common(1)[0][0]


def compute_productivity_score(
    weekly_focus_minutes: int,
    daily_goal_minutes: int,
    habit_consistency_pct: int,
    notes_count: int,
    active_best_streak: int,
) -> int:
    weekly_goal = max(daily_goal_minutes * 5, 1)
    focus_component = min(weekly_focus_minutes / weekly_goal, 1.0) * 50
    habit_component = (min(max(habit_consistency_pct, 0), 100) / 100) * 30
    streak_component = min(active_best_streak / 10, 1.0) * 10
    notes_component = min(notes_count / 5, 1.0) * 10
    return int(round(min(focus_component + habit_component + streak_component + notes_component, 100)))


def parse_local_date(dt: datetime) -> date:
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone().date()
