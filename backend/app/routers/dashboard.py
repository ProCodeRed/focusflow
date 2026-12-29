from collections import defaultdict
from datetime import date, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..ai_engine import current_engine_label, generate_local_recommendations, utc_now
from ..analytics import (
    build_category_breakdown,
    build_focus_series,
    compute_habit_out,
    compute_productivity_score,
    find_best_day_label,
    find_peak_hour_label,
    parse_local_date,
    serialize_note,
)
from ..auth import get_current_user
from ..database import get_db
from ..models import FocusSession, Habit, HabitLog, Note, User
from ..schemas import DashboardOverviewOut, InsightsReportOut

router = APIRouter(prefix="/api", tags=["Dashboard & Insights"])


def _gather_analytics(db: Session, user: User):
    today = date.today()
    week_start = today - timedelta(days=6)
    prev_week_start = today - timedelta(days=13)
    prev_week_end = today - timedelta(days=7)

    sessions = (
        db.query(FocusSession)
        .filter(FocusSession.user_id == user.id)
        .order_by(FocusSession.completed_at.desc())
        .all()
    )
    focus_sessions = [s for s in sessions if s.mode == "focus" and s.completed]

    today_focus_minutes = 0
    week_focus_minutes = 0
    prev_week_focus_minutes = 0
    weekly_sessions_count = 0

    for s in focus_sessions:
        d = parse_local_date(s.completed_at)
        if d == today:
            today_focus_minutes += s.duration_minutes
        if d >= week_start:
            week_focus_minutes += s.duration_minutes
            weekly_sessions_count += 1
        elif prev_week_start <= d <= prev_week_end:
            prev_week_focus_minutes += s.duration_minutes

    habits = (
        db.query(Habit)
        .filter(Habit.user_id == user.id)
        .order_by(Habit.created_at.asc())
        .all()
    )
    habit_logs = db.query(HabitLog).filter(HabitLog.user_id == user.id).all()
    logs_by_habit: dict[int, list[HabitLog]] = defaultdict(list)
    for log in habit_logs:
        logs_by_habit[log.habit_id].append(log)
    habits_out = [compute_habit_out(h, logs_by_habit[h.id], today) for h in habits]

    habit_consistency_pct = (
        round(sum(h.completion_rate_14d for h in habits_out) / len(habits_out))
        if habits_out
        else 0
    )
    active_best_streak = max((h.current_streak for h in habits_out), default=0)

    notes = (
        db.query(Note)
        .filter(Note.user_id == user.id)
        .order_by(Note.pinned.desc(), Note.updated_at.desc())
        .all()
    )
    notes_with_actions = sum(1 for n in notes if n.ai_summary)

    peak_window = find_peak_hour_label(focus_sessions)
    best_day = find_best_day_label(focus_sessions)

    score = compute_productivity_score(
        weekly_focus_minutes=week_focus_minutes,
        daily_goal_minutes=user.daily_focus_goal_minutes,
        habit_consistency_pct=habit_consistency_pct,
        notes_count=len(notes),
        active_best_streak=active_best_streak,
    )
    prev_score = compute_productivity_score(
        weekly_focus_minutes=prev_week_focus_minutes,
        daily_goal_minutes=user.daily_focus_goal_minutes,
        habit_consistency_pct=max(habit_consistency_pct - 4, 0),
        notes_count=max(len(notes) - 1, 0),
        active_best_streak=max(active_best_streak - 2, 0),
    )

    headline, summary, recs = generate_local_recommendations(
        weekly_focus_minutes=week_focus_minutes,
        prev_week_focus_minutes=prev_week_focus_minutes,
        daily_goal_minutes=user.daily_focus_goal_minutes,
        peak_window=peak_window,
        best_day=best_day,
        habits=habits_out,
        notes_with_actions=notes_with_actions,
        total_notes=len(notes),
    )

    return {
        "today": today,
        "sessions": sessions,
        "focus_sessions": focus_sessions,
        "today_focus_minutes": today_focus_minutes,
        "week_focus_minutes": week_focus_minutes,
        "prev_week_focus_minutes": prev_week_focus_minutes,
        "weekly_sessions_count": weekly_sessions_count,
        "habits_out": habits_out,
        "habit_consistency_pct": habit_consistency_pct,
        "active_best_streak": active_best_streak,
        "notes": notes,
        "notes_with_actions": notes_with_actions,
        "peak_window": peak_window,
        "best_day": best_day,
        "score": score,
        "score_delta": score - prev_score,
        "headline": headline,
        "summary": summary,
        "recs": recs,
    }


@router.get("/dashboard/overview", response_model=DashboardOverviewOut)
def get_dashboard_overview(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    data = _gather_analytics(db, current_user)
    goal = current_user.daily_focus_goal_minutes
    goal_pct = min(round((data["today_focus_minutes"] / max(goal, 1)) * 100), 100)

    return DashboardOverviewOut(
        today_focus_minutes=data["today_focus_minutes"],
        daily_goal_minutes=goal,
        goal_progress_pct=goal_pct,
        active_streak=data["active_best_streak"],
        weekly_sessions=data["weekly_sessions_count"],
        habit_completion_rate_pct=data["habit_consistency_pct"],
        productivity_score=data["score"],
        last_7_days_focus=build_focus_series(data["focus_sessions"], days=7, today=data["today"]),
        habits_today=data["habits_out"],
        recent_notes=[serialize_note(n) for n in data["notes"][:4]],
        recent_sessions=data["sessions"][:5],
        top_insights=data["recs"][:3],
        insights_engine=current_engine_label(),
    )


@router.get("/insights", response_model=InsightsReportOut)
def get_insights_report(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    data = _gather_analytics(db, current_user)
    recent_14d = [
        s for s in data["focus_sessions"]
        if parse_local_date(s.completed_at) >= data["today"] - timedelta(days=13)
    ]

    return InsightsReportOut(
        engine=current_engine_label(),
        productivity_score=data["score"],
        score_trend_delta=data["score_delta"],
        headline=data["headline"],
        summary=data["summary"],
        peak_focus_window=data["peak_window"],
        best_day=data["best_day"],
        weekly_focus_minutes=data["week_focus_minutes"],
        prev_week_focus_minutes=data["prev_week_focus_minutes"],
        habit_consistency_pct=data["habit_consistency_pct"],
        active_best_streak=data["active_best_streak"],
        notes_with_actions=data["notes_with_actions"],
        recommendations=data["recs"],
        focus_trend_14d=build_focus_series(data["focus_sessions"], days=14, today=data["today"]),
        category_breakdown=build_category_breakdown(recent_14d),
        generated_at=utc_now(),
    )
