from collections import defaultdict
from datetime import date, timedelta

import httpx
from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from ..ai_engine import current_engine_label
from ..analytics import compute_habit_out, find_best_day_label, find_peak_hour_label, parse_local_date
from ..auth import get_current_user
from ..config import settings
from ..database import get_db
from ..models import ChatMessage, FocusSession, Habit, HabitLog, Note, Task, User
from ..schemas import ChatContextSnapshot, ChatMessageOut, ChatRequest, ChatResponse

router = APIRouter(prefix="/api/chat", tags=["AI Assistant"])


def _build_context(db: Session, user: User) -> tuple[ChatContextSnapshot, dict]:
    today = date.today()
    week_start = today - timedelta(days=6)

    sessions = (
        db.query(FocusSession)
        .filter(FocusSession.user_id == user.id, FocusSession.mode == "focus", FocusSession.completed.is_(True))
        .all()
    )
    today_min = sum(s.duration_minutes for s in sessions if parse_local_date(s.completed_at) == today)
    week_min = sum(s.duration_minutes for s in sessions if parse_local_date(s.completed_at) >= week_start)
    peak_window = find_peak_hour_label(sessions)
    best_day = find_best_day_label(sessions)

    tasks = db.query(Task).filter(Task.user_id == user.id).all()
    open_tasks = [t for t in tasks if t.status != "done"]
    high_tasks = [t for t in open_tasks if t.priority == "high"]
    in_progress_tasks = [t for t in open_tasks if t.status == "in_progress"]
    overdue_tasks = [t for t in open_tasks if t.due_date and t.due_date < today]

    habits = db.query(Habit).filter(Habit.user_id == user.id).all()
    logs = db.query(HabitLog).filter(HabitLog.user_id == user.id).all()
    logs_by_habit: dict[int, list[HabitLog]] = defaultdict(list)
    for log in logs:
        logs_by_habit[log.habit_id].append(log)
    habits_out = [compute_habit_out(h, logs_by_habit[h.id], today) for h in habits]
    best_streak = max((h.current_streak for h in habits_out), default=0)
    unchecked_habits = [h for h in habits_out if not h.completed_today]

    notes = (
        db.query(Note)
        .filter(Note.user_id == user.id)
        .order_by(Note.pinned.desc(), Note.updated_at.desc())
        .all()
    )

    snapshot = ChatContextSnapshot(
        today_focus_minutes=today_min,
        daily_goal_minutes=user.daily_focus_goal_minutes,
        weekly_focus_minutes=week_min,
        open_tasks_count=len(open_tasks),
        high_priority_tasks_count=len(high_tasks),
        active_best_streak=best_streak,
        notes_count=len(notes),
        peak_window=peak_window,
    )
    details = {
        "best_day": best_day,
        "open_tasks": open_tasks,
        "high_tasks": high_tasks,
        "in_progress_tasks": in_progress_tasks,
        "overdue_tasks": overdue_tasks,
        "habits_out": habits_out,
        "unchecked_habits": unchecked_habits,
        "notes": notes,
    }
    return snapshot, details


def _local_coach_reply(question: str, user: User, ctx: ChatContextSnapshot, details: dict) -> str:
    q = question.lower()
    remaining_min = max(ctx.daily_goal_minutes - ctx.today_focus_minutes, 0)
    high_titles = [t.title for t in details["high_tasks"][:3]]
    unchecked = [h.name for h in details["unchecked_habits"][:3]]
    pinned_notes = [n.title for n in details["notes"] if n.pinned][:3]

    if any(k in q for k in ("plan", "today", "schedule", "priorit", "next")):
        lines = [
            f"Here's a focused plan for the rest of today, {user.full_name.split()[0]}:",
            "",
            f"- **Focus Goal:** You've logged **{ctx.today_focus_minutes}m / {ctx.daily_goal_minutes}m** today"
            + (f" ({remaining_min}m remaining — about {max(1, round(remaining_min / 25))} Pomodoro block(s))." if remaining_min else " — goal already hit!"),
            f"- **Peak Window:** Protect **{ctx.peak_window}** for deep engineering or strategic work.",
        ]
        if high_titles:
            lines.append(f"- **Top Priority Tasks:** {', '.join(high_titles)}.")
        elif details["in_progress_tasks"]:
            lines.append(f"- **Finish In-Progress:** {details['in_progress_tasks'][0].title}.")
        if unchecked:
            lines.append(f"- **Habit Check-Ins Pending:** {', '.join(unchecked)}.")
        if details["overdue_tasks"]:
            lines.append(f"- **Overdue Alert:** {len(details['overdue_tasks'])} task(s) past due — review your Kanban board.")
        return "\n".join(lines)

    if any(k in q for k in ("task", "kanban", "board", "todo", "overdue", "backlog")):
        lines = [
            f"You currently have **{ctx.open_tasks_count} open tasks** (**{ctx.high_priority_tasks_count} high priority**).",
        ]
        if high_titles:
            lines.append("")
            lines.append("Highest-leverage items right now:")
            for t in details["high_tasks"][:4]:
                due = f" (due {t.due_date.isoformat()})" if t.due_date else ""
                lines.append(f"- **{t.title}** — `{t.status}` · {t.category}{due}")
        if details["overdue_tasks"]:
            lines.append("")
            lines.append(f"Heads up: **{len(details['overdue_tasks'])} overdue task(s)** need rescheduling or completion.")
        return "\n".join(lines)

    if any(k in q for k in ("habit", "streak", "routine", "consistency")):
        habits_out = details["habits_out"]
        if not habits_out:
            return "You haven't created any habits yet. Head to **Habit Streaks** and start with 1–2 small daily routines!"
        top = max(habits_out, key=lambda h: h.current_streak)
        avg_rate = round(sum(h.completion_rate_14d for h in habits_out) / len(habits_out))
        lines = [
            f"Your **14-day habit consistency is {avg_rate}%**, led by **{top.name}** at a **{top.current_streak}-day streak** (best: {top.longest_streak}d).",
        ]
        if unchecked:
            lines.append("")
            lines.append(f"Still unchecked today: {', '.join(unchecked)}.")
        else:
            lines.append("")
            lines.append("Awesome work — every tracked habit is checked off today!")
        return "\n".join(lines)

    if any(k in q for k in ("note", "summar", "action")):
        unsummarized = sum(1 for n in details["notes"] if not n.ai_summary)
        lines = [
            f"You have **{ctx.notes_count} notes** ({unsummarized} without an AI summary yet).",
        ]
        if pinned_notes:
            lines.append(f"Pinned highlights: {', '.join(pinned_notes)}.")
        lines.append("")
        lines.append("Tip: Open **Smart Notes**, click **AI Summarize**, or download your full workspace using **Export Markdown**.")
        return "\n".join(lines)

    if any(k in q for k in ("week", "progress", "stats", "focus", "score", "summary", "review")):
        return (
            f"Here's your live snapshot:\n\n"
            f"- **Weekly Focus:** {ctx.weekly_focus_minutes} minutes logged over the last 7 days\n"
            f"- **Today:** {ctx.today_focus_minutes}m / {ctx.daily_goal_minutes}m target\n"
            f"- **Peak Focus Window:** {ctx.peak_window} (strongest day: **{details['best_day']}**)\n"
            f"- **Best Active Streak:** {ctx.active_best_streak} days\n"
            f"- **Open Tasks:** {ctx.open_tasks_count} ({ctx.high_priority_tasks_count} high priority)\n\n"
            f"Ask me to **plan today**, review **high-priority tasks**, check **habit streaks**, or inspect your **notes**."
        )

    return (
        f"I'm grounded in your live FocusFlow workspace (**{ctx.today_focus_minutes}m** focused today, "
        f"**{ctx.open_tasks_count}** open tasks, **{ctx.active_best_streak}d** best streak, **{ctx.notes_count}** notes).\n\n"
        f"Try asking:\n"
        f"- \"Plan my focus blocks for today\"\n"
        f"- \"Which tasks should I prioritize?\"\n"
        f"- \"How are my habit streaks doing?\"\n"
        f"- \"Give me a weekly progress review\""
    )


async def _openai_reply(question: str, user: User, ctx: ChatContextSnapshot, details: dict) -> tuple[str, str]:
    if not settings.OPENAI_API_KEY:
        return _local_coach_reply(question, user, ctx, details), "local-smart"

    system_context = (
        f"You are FocusFlow AI, a concise, practical productivity coach for {user.full_name}.\n"
        f"Live user workspace context:\n"
        f"- Today focus: {ctx.today_focus_minutes}m / {ctx.daily_goal_minutes}m goal\n"
        f"- Weekly focus: {ctx.weekly_focus_minutes}m, peak window: {ctx.peak_window}, best day: {details['best_day']}\n"
        f"- Open tasks: {ctx.open_tasks_count} (high priority: {[t.title for t in details['high_tasks'][:5]]})\n"
        f"- Habit streaks: {[(h.name, h.current_streak, h.completed_today) for h in details['habits_out'][:6]]}\n"
        f"- Pinned notes: {[n.title for n in details['notes'] if n.pinned][:5]}\n"
        "Respond concisely in clean Markdown with concrete, actionable guidance."
    )
    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.post(
                "https://api.openai.com/v1/chat/completions",
                headers={"Authorization": f"Bearer {settings.OPENAI_API_KEY}"},
                json={
                    "model": settings.OPENAI_MODEL,
                    "messages": [
                        {"role": "system", "content": system_context},
                        {"role": "user", "content": question},
                    ],
                    "temperature": 0.4,
                },
            )
            resp.raise_for_status()
            text = resp.json()["choices"][0]["message"]["content"].strip()
            return text or _local_coach_reply(question, user, ctx, details), "openai"
    except Exception:
        return _local_coach_reply(question, user, ctx, details), "local-smart"


@router.get("/history", response_model=list[ChatMessageOut])
def get_chat_history(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return (
        db.query(ChatMessage)
        .filter(ChatMessage.user_id == current_user.id)
        .order_by(ChatMessage.created_at.asc(), ChatMessage.id.asc())
        .all()
    )


@router.post("", response_model=ChatResponse)
async def send_chat_message(
    payload: ChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    prompt = payload.message.strip()
    ctx, details = _build_context(db, current_user)
    reply_text, engine = await _openai_reply(prompt, current_user, ctx, details)

    user_msg = ChatMessage(
        user_id=current_user.id,
        role="user",
        content=prompt,
        engine=engine,
    )
    assistant_msg = ChatMessage(
        user_id=current_user.id,
        role="assistant",
        content=reply_text,
        engine=engine,
    )
    db.add(user_msg)
    db.add(assistant_msg)
    db.commit()
    db.refresh(user_msg)
    db.refresh(assistant_msg)

    return ChatResponse(
        user_message=ChatMessageOut.model_validate(user_msg),
        assistant_message=ChatMessageOut.model_validate(assistant_msg),
        context=ctx,
    )


@router.delete("/history", status_code=status.HTTP_204_NO_CONTENT)
def clear_chat_history(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    db.query(ChatMessage).filter(ChatMessage.user_id == current_user.id).delete()
    db.commit()
