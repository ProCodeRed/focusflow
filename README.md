# FocusFlow — AI Productivity Dashboard

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Vercel-000000?logo=vercel&logoColor=white)](https://focusflowfrontend-seven.vercel.app)
[![API Docs](https://img.shields.io/badge/API%20Docs-Render-46E3B7?logo=render&logoColor=black)](https://focusflow-api-0z44.onrender.com/docs)
[![CI](https://github.com/ProCodeRed/focusflow/actions/workflows/ci.yml/badge.svg)](https://github.com/ProCodeRed/focusflow/actions/workflows/ci.yml)
![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=next.js&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688?logo=fastapi&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![Google Gemini](https://img.shields.io/badge/AI-Gemini%20%7C%20OpenAI%20%7C%20Groq%20%7C%20Ollama-6366f1)

A full-stack portfolio showcase application combining **FastAPI**, **SQLAlchemy**, **PostgreSQL**, and **Next.js (App Router + TypeScript + Tailwind CSS)**. FocusFlow brings together deep-work focus timers, a drag-and-drop Kanban tasks board, smart notes with AI summarization, interactive habit streak tracking, CSV/Markdown exports, and a context-aware AI Productivity Assistant behind JWT authentication.

## Live Demo

- **Web App (Vercel):** [https://focusflowfrontend-seven.vercel.app](https://focusflowfrontend-seven.vercel.app)
- **REST API Docs (Render):** [https://focusflow-api-0z44.onrender.com/docs](https://focusflow-api-0z44.onrender.com/docs)
- **Demo Account:** `demo@focusflow.dev` / `FocusFlow123!` *(or click **Try Live Demo** on the landing page)*

> *Note: On Render's free tier, the first API request after a period of inactivity may take ~30–50 seconds to wake up.*

## Features

- **JWT Authentication & Security** — Register, sign in, and manage profile settings (`bcrypt` password hashing + HS256 JWT bearer tokens). Includes an idempotent seeded demo account for zero-friction portfolio reviews.
- **Overview Dashboard** — Live KPI strip (Today's Focus goal ring, Active Streak, Weekly Sessions, Composite Productivity Score), 7-day focus minutes bar chart (Recharts), quick habit check-ins, and AI highlights.
- **Kanban Tasks Board** — 3-column board (`To Do` / `In Progress` / `Done`) with drag-and-drop, mobile-friendly quick-move controls, priority badges, due-date warnings, full CRUD modal, and **CSV export**.
- **Focus Timer Studio** — Animated SVG countdown ring (`Deep Focus 25m`, `Short Break 5m`, `Long Break 15m`, quick duration chips), Web Audio completion chime, category tagging, automatic session logging, history table, and **CSV export**.
- **Smart Notes + AI Summarizer** — Split-pane searchable note editor with tag filters, pinning, CRUD persistence, one-click AI summarization & action-item extraction, and **Markdown bundle export**.
- **Habit Streaks Matrix** — Color-coded habits with weekly targets, current & longest streak calculation, an interactive 14-day toggle grid, and **CSV export**.
- **AI Productivity Insights** — Productivity Score gauge with week-over-week delta, 14-day area chart, category breakdown donut chart, peak productivity hour & strongest day detection, prioritized recommendations, and editable daily focus goal.
- **AI Productivity Assistant** — Persistent multi-turn chat coach grounded in your real live focus logs, open tasks, streaks, and notes. Auto-detects **OpenAI**, **Google Gemini (free tier)**, **Groq (free tier)**, or **local Ollama** when configured — and falls back cleanly to a smart deterministic local engine otherwise.
- **Dark & Light Themes** — Refined Obsidian Slate dark default with a persisted Light Mode toggle.
- **PostgreSQL + Docker + GitHub Actions CI** — `postgres:16-alpine` service with healthchecks in `docker-compose.yml`, SQLite zero-config fallback for local dev, and automated CI workflow for backend tests and frontend builds.

## Architecture

```text
focusflow/
├── .github/workflows/ci.yml  # Automated backend tests + Next.js typecheck/build
├── backend/                  # FastAPI REST API + SQLAlchemy ORM (Postgres / SQLite)
│   ├── app/
│   │   ├── main.py           # App setup, CORS, lifespan DB init + demo seed
│   │   ├── config.py         # Environment-driven settings
│   │   ├── database.py       # Postgres URL normalization + pool_pre_ping / SQLite fallback
│   │   ├── models.py         # User, Note, Habit, HabitLog, FocusSession, Task, ChatMessage
│   │   ├── schemas.py        # Pydantic v2 request/response contracts
│   │   ├── auth.py           # bcrypt hashing & JWT verification
│   │   ├── analytics.py      # Streaks, time-series, peak window, scoring
│   │   ├── ai_engine.py      # OpenAI + local-smart NLP & recommendations
│   │   ├── seed.py           # Idempotent demo data generator
│   │   └── routers/          # auth, notes, habits, focus, tasks, export, chat, dashboard
│   ├── tests/test_api.py     # API integration tests
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/                 # Next.js 16 (App Router) + TypeScript + Tailwind v4
│   ├── app/
│   │   ├── page.tsx          # Landing / live demo entry
│   │   ├── login/page.tsx    # Auth sign-in + one-click Demo Login
│   │   ├── register/page.tsx
│   │   ├── dashboard/page.tsx
│   │   ├── tasks/page.tsx    # Kanban board + CSV export
│   │   ├── focus/page.tsx    # Timer studio + CSV export
│   │   ├── notes/page.tsx    # Smart notes + AI summarize + Markdown export
│   │   ├── habits/page.tsx   # 14-day habit matrix + CSV export
│   │   ├── insights/page.tsx # Productivity score & analytics
│   │   └── assistant/page.tsx # Grounded AI chat coach
│   ├── components/           # AppShell (responsive sidebar), ProgressRing
│   ├── lib/                  # Typed API client, auth & theme providers, types
│   └── Dockerfile
└── docker-compose.yml        # Full PostgreSQL 16 + FastAPI + Next.js stack
```

## Demo Credentials

- **Email:** `demo@focusflow.dev`
- **Password:** `FocusFlow123!`

You can also click **Try Live Demo** on the landing page or **Try Demo Account** on `/login`.

## Running Locally

### Option A: Docker Compose (PostgreSQL 16 + Backend + Frontend)

```bash
docker compose up --build
```

### Option B: Local Dev (Zero-config SQLite fallback)

```bash
# Terminal 1 — FastAPI backend (http://localhost:8000, docs at /docs)
cd backend
./.venv/bin/uvicorn app.main:app --reload --port 8000

# Terminal 2 — Next.js frontend (http://localhost:3000)
cd frontend
npm run dev
```

To use a local or hosted PostgreSQL database instead of SQLite, copy `backend/.env.example` to `backend/.env` and set `DATABASE_URL`:

```env
DATABASE_URL=postgresql://focusflow:focusflow@localhost:5432/focusflow
```

Standard `postgres://` and `postgresql://` URLs are normalized automatically to `postgresql+psycopg://`.

### Optional: Enable a Real LLM (OpenAI / Gemini / Groq / Ollama)

Copy `backend/.env.example` to `backend/.env` and configure **any one** provider (auto-detected via `AI_PROVIDER=auto`):

- **OpenAI:** `OPENAI_API_KEY=...` (`gpt-4o-mini`)
- **Google Gemini (free tier):** `GEMINI_API_KEY=...` (`gemini-3.5-flash-lite`)
- **Groq (free tier):** `GROQ_API_KEY=...` (`llama-3.3-70b-versatile`)
- **Local Ollama:** `OLLAMA_BASE_URL=http://localhost:11434` (`llama3.2`)

Both **Smart Notes AI Summarize** and the **AI Productivity Assistant** (with 12-message multi-turn memory) automatically switch to the configured provider.

### Run Backend Tests

```bash
cd backend
./.venv/bin/python -m unittest discover -s tests -v
```

## Deployment Checklist (GitHub + Render + Vercel)

1. **Push to GitHub**
   ```bash
   git push -u origin main
   ```
   *(GitHub Actions automatically runs [`.github/workflows/ci.yml`](.github/workflows/ci.yml) on every push and PR.)*
2. **Backend + PostgreSQL (One-Click via `render.yaml`)**
   - In [Render](https://render.com), click **New → Blueprint**, connect `ProCodeRed/focusflow`, and apply [`render.yaml`](render.yaml).
   - It provisions a free **PostgreSQL** database (`focusflow-db`) and the **FastAPI** web service (`focusflow-api`) with `DATABASE_URL` and `SECRET_KEY` auto-wired.
   - When prompted, set `GEMINI_API_KEY` (and leave `CORS_ORIGINS` ready to update after step 3).
3. **Frontend (Vercel)**
   - In [Vercel](https://vercel.com), import `ProCodeRed/focusflow` and set **Root Directory** to `frontend` (`vercel.json` is preconfigured).
   - Set environment variable `NEXT_PUBLIC_API_URL` to your Render backend URL (`https://focusflow-api-0z44.onrender.com`).
   - Copy your live Vercel URL (`https://focusflowfrontend-seven.vercel.app`) back into Render's `CORS_ORIGINS` env var and redeploy `focusflow-api`.

> **Tip:** Remember to keep your `GEMINI_API_KEY` strictly in Render/Vercel env vars or gitignored `backend/.env` — never commit it to GitHub.

## Key API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/health` | Service status, DB driver (`sqlite`/`postgresql`), AI engine |
| `POST` | `/api/auth/register` / `/login` | Auth + JWT bearer token |
| `GET` / `PATCH` | `/api/auth/me` | Profile & daily focus goal |
| `GET` | `/api/dashboard/overview` | Aggregated KPIs, charts, habits & insights |
| `GET` | `/api/insights` | Full 14-day productivity report & recommendations |
| `GET` / `POST` / `PATCH` / `DELETE` | `/api/tasks` | Kanban task CRUD |
| `POST` | `/api/tasks/reorder` | Bulk drag-and-drop column/position update |
| `GET` / `POST` / `PATCH` / `DELETE` | `/api/notes` | Search/filter & manage smart notes |
| `POST` | `/api/notes/{id}/summarize` | Generate AI summary & action items |
| `GET` / `POST` / `PATCH` / `DELETE` | `/api/habits` | Habit management + `POST /api/habits/{id}/toggle` |
| `GET` / `POST` / `DELETE` | `/api/focus/sessions` | Focus timer sessions + `GET /api/focus/stats` |
| `GET` / `POST` / `DELETE` | `/api/chat` | Grounded AI assistant history & replies |
| `GET` | `/api/export/{tasks\|focus\|habits}.csv` & `notes.md` | Authenticated CSV/Markdown exports |
