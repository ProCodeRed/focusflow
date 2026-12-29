import csv
import io
import json
from collections import defaultdict
from datetime import date

from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from ..analytics import compute_habit_out
from ..auth import get_current_user
from ..database import get_db
from ..models import FocusSession, Habit, HabitLog, Note, Task, User

router = APIRouter(prefix="/api/export", tags=["Export"])


def _csv_response(filename: str, rows: list[list[object]]) -> StreamingResponse:
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerows(rows)
    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/focus.csv")
def export_focus_csv(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    sessions = (
        db.query(FocusSession)
        .filter(FocusSession.user_id == current_user.id)
        .order_by(FocusSession.completed_at.desc())
        .all()
    )
    rows: list[list[object]] = [
        ["id", "task_label", "category", "mode", "duration_minutes", "completed", "started_at", "completed_at"]
    ]
    for s in sessions:
        rows.append([
            s.id,
            s.task_label,
            s.category,
            s.mode,
            s.duration_minutes,
            s.completed,
            s.started_at.isoformat(),
            s.completed_at.isoformat(),
        ])
    return _csv_response("focusflow-sessions.csv", rows)


@router.get("/tasks.csv")
def export_tasks_csv(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    tasks = (
        db.query(Task)
        .filter(Task.user_id == current_user.id)
        .order_by(Task.status.asc(), Task.position.asc())
        .all()
    )
    rows: list[list[object]] = [
        ["id", "title", "status", "priority", "category", "due_date", "description", "updated_at"]
    ]
    for t in tasks:
        rows.append([
            t.id,
            t.title,
            t.status,
            t.priority,
            t.category,
            t.due_date.isoformat() if t.due_date else "",
            t.description,
            t.updated_at.isoformat(),
        ])
    return _csv_response("focusflow-tasks.csv", rows)


@router.get("/habits.csv")
def export_habits_csv(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    habits = db.query(Habit).filter(Habit.user_id == current_user.id).all()
    logs = db.query(HabitLog).filter(HabitLog.user_id == current_user.id).all()
    logs_by_habit: dict[int, list[HabitLog]] = defaultdict(list)
    for log in logs:
        logs_by_habit[log.habit_id].append(log)

    today = date.today()
    rows: list[list[object]] = [
        ["id", "name", "category", "target_per_week", "completed_this_week", "current_streak", "longest_streak", "completion_rate_14d_pct"]
    ]
    for h in habits:
        out = compute_habit_out(h, logs_by_habit[h.id], today)
        rows.append([
            out.id,
            out.name,
            out.category,
            out.target_per_week,
            out.completed_this_week,
            out.current_streak,
            out.longest_streak,
            out.completion_rate_14d,
        ])
    return _csv_response("focusflow-habits.csv", rows)


@router.get("/notes.md")
def export_notes_markdown(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    notes = (
        db.query(Note)
        .filter(Note.user_id == current_user.id)
        .order_by(Note.pinned.desc(), Note.updated_at.desc())
        .all()
    )
    parts: list[str] = [
        f"# FocusFlow Notes Export — {current_user.full_name}",
        f"_Exported on {date.today().isoformat()} · {len(notes)} notes_",
        "",
    ]
    for n in notes:
        parts.append("---")
        pin_badge = " (Pinned)" if n.pinned else ""
        parts.append(f"## {n.title}{pin_badge}")
        parts.append(f"**Tag:** {n.tag} | **Updated:** {n.updated_at.strftime('%Y-%m-%d %H:%M UTC')}")
        parts.append("")
        if n.ai_summary:
            parts.append(f"> **AI Summary:** {n.ai_summary}")
            parts.append("")
        parts.append(n.content.strip() or "_(Empty note)_")
        if n.action_items_json:
            try:
                actions = json.loads(n.action_items_json)
                if actions:
                    parts.append("")
                    parts.append("### Extracted Action Items")
                    for item in actions:
                        parts.append(f"- [ ] {item}")
            except (TypeError, ValueError):
                pass
        parts.append("")

    markdown = "\n".join(parts)
    return StreamingResponse(
        iter([markdown]),
        media_type="text/markdown; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="focusflow-notes.md"'},
    )
