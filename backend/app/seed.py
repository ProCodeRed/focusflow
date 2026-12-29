from datetime import date, datetime, time, timedelta, timezone
import json

from sqlalchemy.orm import Session

from .auth import hash_password
from .models import ChatMessage, FocusSession, Habit, HabitLog, Note, Task, User

DEMO_EMAIL = "demo@focusflow.dev"
DEMO_PASSWORD = "FocusFlow123!"


def _seed_tasks_and_chat(db: Session, user: User) -> None:
    today = date.today()
    if db.query(Task).filter(Task.user_id == user.id).count() == 0:
        task_specs = [
            ("Configure PostgreSQL Docker service", "Add healthcheck and psycopg driver for prod parity.", "in_progress", "high", "Engineering", today, 0),
            ("Add CSV & Markdown export actions", "Expose download triggers on Notes, Focus, and Tasks views.", "in_progress", "high", "Engineering", today + timedelta(days=1), 1),
            ("Record 90-second portfolio demo", "Highlight live dashboard charts, timer, and Kanban board.", "todo", "high", "Planning", today + timedelta(days=2), 0),
            ("Write API rate-limit design doc", "Outline sliding-window strategy using Redis for scale.", "todo", "medium", "Writing", today + timedelta(days=4), 1),
            ("Polish mobile sidebar transitions", "Double-check touch target sizing and contrast in light mode.", "todo", "low", "Design", today + timedelta(days=6), 2),
            ("Ship JWT auth & bcrypt hashing", "Completed auth router with integration test coverage.", "done", "high", "Engineering", today - timedelta(days=1), 0),
            ("Build 14-day habit streak matrix", "Interactive day toggles with streak calculation.", "done", "medium", "Design", today - timedelta(days=2), 1),
        ]
        for title, desc, status, priority, cat, due, pos in task_specs:
            db.add(
                Task(
                    user_id=user.id,
                    title=title,
                    description=desc,
                    status=status,
                    priority=priority,
                    category=cat,
                    due_date=due,
                    position=pos,
                )
            )

    if db.query(ChatMessage).filter(ChatMessage.user_id == user.id).count() == 0:
        db.add(
            ChatMessage(
                user_id=user.id,
                role="assistant",
                content=(
                    "Welcome to **FocusFlow AI**! I'm connected to your live focus logs, Kanban tasks, "
                    "habit streaks, and smart notes.\n\n"
                    "Try asking me to **plan your day**, prioritize **open tasks**, or give a **weekly review**."
                ),
                engine="local-smart",
            )
        )
    db.commit()


def seed_demo_data(db: Session) -> None:
    existing = db.query(User).filter(User.email == DEMO_EMAIL).first()
    if existing:
        _seed_tasks_and_chat(db, existing)
        return

    user = User(
        email=DEMO_EMAIL,
        full_name="Alex Rivera",
        hashed_password=hash_password(DEMO_PASSWORD),
        daily_focus_goal_minutes=120,
    )
    db.add(user)
    db.flush()

    today = date.today()
    local_tz = datetime.now().astimezone().tzinfo or timezone.utc

    # Seed 5 realistic habits with varied streaks
    habit_specs = [
        ("Deep Work Block (90m)", "Focus", "#6366f1", 5, [0, 1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 13]),
        ("Morning Workout", "Wellness", "#10b981", 4, [1, 2, 4, 6, 8, 9, 11, 13]),
        ("Read 20 Pages", "Learning", "#f59e0b", 6, [0, 1, 2, 3, 5, 6, 7, 8, 9, 10, 12, 13]),
        ("Daily Planning", "Focus", "#06b6d4", 5, [1, 2, 3, 4, 5, 7, 8, 10, 11, 12]),
        ("Screen-Free Wind Down", "Wellness", "#ec4899", 5, [1, 3, 4, 6, 7, 9, 10, 12]),
    ]

    for name, category, color, target, offsets in habit_specs:
        habit = Habit(
            user_id=user.id,
            name=name,
            category=category,
            color=color,
            target_per_week=target,
        )
        db.add(habit)
        db.flush()
        for off in offsets:
            db.add(
                HabitLog(
                    habit_id=habit.id,
                    user_id=user.id,
                    log_date=today - timedelta(days=off),
                    completed=True,
                )
            )

    # Seed 14 days of focus sessions with realistic morning peak (09:00-11:30)
    session_templates = [
        (0, 9, 15, 45, "Build FastAPI insights endpoint", "Engineering"),
        (0, 10, 30, 25, "Refine Next.js focus ring UI", "Design"),
        (1, 9, 0, 50, "Database schema & migrations", "Engineering"),
        (1, 10, 15, 30, "Architecture notes review", "Planning"),
        (1, 15, 0, 25, "Code review & PR comments", "Engineering"),
        (2, 9, 30, 55, "Implement JWT auth middleware", "Engineering"),
        (2, 11, 0, 35, "Design system color tokens", "Design"),
        (2, 14, 30, 25, "System design study chapter", "Learning"),
        (3, 9, 10, 45, "Dashboard KPI analytics API", "Engineering"),
        (3, 10, 20, 40, "Write Playwright smoke checklist", "Engineering"),
        (4, 9, 0, 50, "Portfolio case study draft", "Writing"),
        (4, 14, 0, 30, "Weekly roadmap alignment", "Planning"),
        (5, 10, 0, 35, "Explore pgvector benchmarks", "Learning"),
        (6, 9, 45, 45, "Habit streak algorithm & tests", "Engineering"),
        (7, 9, 15, 40, "Initial wireframes in Figma", "Design"),
        (7, 13, 30, 25, "API contract specification", "Planning"),
        (8, 9, 30, 45, "FastAPI project scaffolding", "Engineering"),
        (9, 10, 0, 35, "Read Designing Data-Intensive Apps", "Learning"),
        (10, 9, 20, 50, "Prototype focus timer state machine", "Engineering"),
        (11, 11, 0, 25, "Sprint retrospective notes", "Planning"),
        (12, 9, 0, 40, "Component library audit", "Design"),
        (13, 10, 15, 30, "Kickoff goals & scope", "Planning"),
    ]

    for days_ago, hour, minute, duration, label, category in session_templates:
        start_local = datetime.combine(today - timedelta(days=days_ago), time(hour, minute), tzinfo=local_tz)
        end_local = start_local + timedelta(minutes=duration)
        db.add(
            FocusSession(
                user_id=user.id,
                task_label=label,
                category=category,
                duration_minutes=duration,
                mode="focus",
                completed=True,
                started_at=start_local.astimezone(timezone.utc),
                completed_at=end_local.astimezone(timezone.utc),
            )
        )

    # Seed 5 rich notes
    notes_specs = [
        (
            "Q1 Product Launch Roadmap",
            (
                "Finalizing the v1.0 launch checklist for FocusFlow AI.\n\n"
                "Core milestones:\n"
                "- [ ] Ship JWT authentication with secure bcrypt hashing\n"
                "- [ ] Deploy Docker Compose setup to staging environment\n"
                "- [ ] Add responsive mobile drawer navigation and keyboard shortcuts\n"
                "- [ ] Record a 90-second portfolio demo GIF showing live charts\n\n"
                "We should keep the first-run experience zero-friction with an instant demo login "
                "and realistic seed analytics so reviewers understand the product value in seconds."
            ),
            "Strategy",
            True,
            "Launch readiness centers on auth, staging deployment, responsive UX, and a crisp demo walkthrough with zero-friction onboarding.",
            [
                "Ship JWT authentication with secure bcrypt hashing",
                "Deploy Docker Compose setup to staging environment",
                "Add responsive mobile drawer navigation and keyboard shortcuts",
                "Record a 90-second portfolio demo GIF showing live charts",
            ],
        ),
        (
            "FastAPI Performance & Caching Notes",
            (
                "Key takeaways from profiling our dashboard aggregation endpoint:\n"
                "1. Fetch focus sessions and habit logs in batched queries instead of N+1 loops.\n"
                "2. Index foreign keys (user_id, log_date) to keep 14-day window queries under 5ms.\n"
                "3. Consider Redis caching if team workspaces exceed 50k sessions per org.\n\n"
                "Next step: add composite index benchmarks before switching to Postgres."
            ),
            "Engineering",
            True,
            "Batch SQL queries and targeted indexes keep dashboard aggregations fast; composite index benchmarks are queued before Postgres migration.",
            [
                "Fetch focus sessions and habit logs in batched queries instead of N+1 loops",
                "Add composite index benchmarks before switching to Postgres",
            ],
        ),
        (
            "Design Critique & Polish Sync",
            (
                "Team feedback from yesterday's UI review:\n"
                "- Increase spacing inside the KPI cards for cleaner visual rhythm.\n"
                "- Use tabular numerals on the focus timer countdown so digits never jitter.\n"
                "- Add subtle color-coded dots on the 14-day habit matrix.\n"
                "- Verify contrast ratios in both dark and light themes.\n\n"
                "Overall reception on the obsidian slate palette was very positive."
            ),
            "Meeting",
            False,
            None,
            [],
        ),
        (
            "Deep Work Architecture Principles",
            (
                "Notes while studying Cal Newport's Deep Work & modern attention science:\n"
                "Batching shallow work (email, Slack, admin) into two fixed windows preserves "
                "90-minute mornings for high-leverage engineering. Tracking habit streaks visually "
                "reduces activation energy and builds compounding momentum.\n\n"
                "TODO: Experiment with a 50/10 focus-break cadence next Monday."
            ),
            "Learning",
            False,
            None,
            [],
        ),
        (
            "Weekly Reflection — Focus & Energy",
            (
                "Best energy window continues to be 09:00–11:30. Afternoon sessions feel noticeably "
                "sharper when paired with a short walk instead of scrolling.\n\n"
                "Wins this week: kept my reading streak alive and finished the entire FastAPI "
                "backend scaffold cleanly.\n"
                "Follow up: schedule 3 morning workout blocks directly on the calendar."
            ),
            "Personal",
            False,
            None,
            [],
        ),
    ]

    for idx, (title, content, tag, pinned, summary, actions) in enumerate(notes_specs):
        ts = datetime.now(timezone.utc) - timedelta(hours=idx * 14 + 2)
        db.add(
            Note(
                user_id=user.id,
                title=title,
                content=content,
                tag=tag,
                pinned=pinned,
                ai_summary=summary,
                action_items_json=json.dumps(actions) if actions else None,
                created_at=ts,
                updated_at=ts,
            )
        )

    db.commit()
    _seed_tasks_and_chat(db, user)
