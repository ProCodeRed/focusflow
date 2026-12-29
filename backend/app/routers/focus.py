from datetime import date, datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from ..analytics import (
    build_category_breakdown,
    build_focus_series,
    find_peak_hour_label,
    parse_local_date,
)
from ..auth import get_current_user
from ..database import get_db
from ..models import FocusSession, User
from ..schemas import FocusSessionCreate, FocusSessionOut, FocusStatsOut

router = APIRouter(prefix="/api/focus", tags=["Focus"])


@router.get("/sessions", response_model=list[FocusSessionOut])
def list_sessions(
    limit: int = Query(30, ge=1, le=200),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return (
        db.query(FocusSession)
        .filter(FocusSession.user_id == current_user.id)
        .order_by(FocusSession.completed_at.desc())
        .limit(limit)
        .all()
    )


@router.post("/sessions", response_model=FocusSessionOut, status_code=status.HTTP_201_CREATED)
def create_session(
    payload: FocusSessionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    completed_at = datetime.now(timezone.utc)
    started_at = payload.started_at or (completed_at - timedelta(minutes=payload.duration_minutes))

    session_obj = FocusSession(
        user_id=current_user.id,
        task_label=payload.task_label.strip() or "Deep Work",
        category=payload.category.strip() or "Engineering",
        duration_minutes=payload.duration_minutes,
        mode=payload.mode,
        completed=payload.completed,
        started_at=started_at,
        completed_at=completed_at,
    )
    db.add(session_obj)
    db.commit()
    db.refresh(session_obj)
    return session_obj


@router.delete("/sessions/{session_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_session(
    session_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    session_obj = (
        db.query(FocusSession)
        .filter(FocusSession.id == session_id, FocusSession.user_id == current_user.id)
        .first()
    )
    if not session_obj:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found")
    db.delete(session_obj)
    db.commit()


@router.get("/stats", response_model=FocusStatsOut)
def get_focus_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    sessions = (
        db.query(FocusSession)
        .filter(FocusSession.user_id == current_user.id, FocusSession.mode == "focus", FocusSession.completed.is_(True))
        .all()
    )
    today = date.today()
    week_start = today - timedelta(days=6)

    today_minutes = 0
    week_minutes = 0
    week_sessions = 0
    for s in sessions:
        d = parse_local_date(s.completed_at)
        if d == today:
            today_minutes += s.duration_minutes
        if d >= week_start:
            week_minutes += s.duration_minutes
            week_sessions += 1

    avg_session = round(week_minutes / week_sessions) if week_sessions else 0
    daily_goal = current_user.daily_focus_goal_minutes
    goal_pct = min(round((today_minutes / max(daily_goal, 1)) * 100), 100)

    return FocusStatsOut(
        today_minutes=today_minutes,
        week_minutes=week_minutes,
        total_sessions_week=week_sessions,
        avg_session_minutes=avg_session,
        daily_goal_minutes=daily_goal,
        goal_progress_pct=goal_pct,
        peak_hour_label=find_peak_hour_label(sessions),
        last_7_days=build_focus_series(sessions, days=7, today=today),
        category_breakdown=build_category_breakdown(
            [s for s in sessions if parse_local_date(s.completed_at) >= today - timedelta(days=13)]
        ),
    )
