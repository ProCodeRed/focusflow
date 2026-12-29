from collections import defaultdict
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from ..analytics import compute_habit_out
from ..auth import get_current_user
from ..database import get_db
from ..models import Habit, HabitLog, User
from ..schemas import HabitCreate, HabitOut, HabitToggleRequest, HabitUpdate

router = APIRouter(prefix="/api/habits", tags=["Habits"])


def _load_habits_out(db: Session, user_id: int) -> list[HabitOut]:
    habits = (
        db.query(Habit)
        .filter(Habit.user_id == user_id)
        .order_by(Habit.created_at.asc())
        .all()
    )
    if not habits:
        return []
    logs = db.query(HabitLog).filter(HabitLog.user_id == user_id).all()
    logs_by_habit: dict[int, list[HabitLog]] = defaultdict(list)
    for log in logs:
        logs_by_habit[log.habit_id].append(log)
    today = date.today()
    return [compute_habit_out(h, logs_by_habit[h.id], today) for h in habits]


@router.get("", response_model=list[HabitOut])
def list_habits(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return _load_habits_out(db, current_user.id)


@router.post("", response_model=HabitOut, status_code=status.HTTP_201_CREATED)
def create_habit(
    payload: HabitCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    habit = Habit(
        user_id=current_user.id,
        name=payload.name.strip(),
        category=payload.category.strip() or "Wellness",
        color=payload.color,
        target_per_week=payload.target_per_week,
    )
    db.add(habit)
    db.commit()
    db.refresh(habit)
    return compute_habit_out(habit, [])


@router.patch("/{habit_id}", response_model=HabitOut)
def update_habit(
    habit_id: int,
    payload: HabitUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    habit = db.query(Habit).filter(Habit.id == habit_id, Habit.user_id == current_user.id).first()
    if not habit:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Habit not found")

    if payload.name is not None:
        habit.name = payload.name.strip()
    if payload.category is not None:
        habit.category = payload.category.strip() or "Wellness"
    if payload.color is not None:
        habit.color = payload.color
    if payload.target_per_week is not None:
        habit.target_per_week = payload.target_per_week

    db.commit()
    db.refresh(habit)
    logs = db.query(HabitLog).filter(HabitLog.habit_id == habit.id).all()
    return compute_habit_out(habit, logs)


@router.delete("/{habit_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_habit(
    habit_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    habit = db.query(Habit).filter(Habit.id == habit_id, Habit.user_id == current_user.id).first()
    if not habit:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Habit not found")
    db.delete(habit)
    db.commit()


@router.post("/{habit_id}/toggle", response_model=HabitOut)
def toggle_habit(
    habit_id: int,
    payload: HabitToggleRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    habit = db.query(Habit).filter(Habit.id == habit_id, Habit.user_id == current_user.id).first()
    if not habit:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Habit not found")

    target_date = payload.log_date or date.today()
    if target_date > date.today():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot log habits for future dates.",
        )

    existing = (
        db.query(HabitLog)
        .filter(HabitLog.habit_id == habit.id, HabitLog.log_date == target_date)
        .first()
    )
    if existing:
        existing.completed = not existing.completed
    else:
        db.add(
            HabitLog(
                habit_id=habit.id,
                user_id=current_user.id,
                log_date=target_date,
                completed=True,
            )
        )
    db.commit()
    logs = db.query(HabitLog).filter(HabitLog.habit_id == habit.id).all()
    return compute_habit_out(habit, logs)
