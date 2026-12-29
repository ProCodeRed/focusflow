from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .ai_engine import current_engine_label
from .config import settings
from .database import Base, DATABASE_URL, SessionLocal, engine
from .routers import auth, chat, dashboard, export, focus, habits, notes, tasks
from .seed import seed_demo_data


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_demo_data(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="REST API powering FocusFlow — an AI Productivity Dashboard with notes, focus timer, habit streaks, and analytics.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health", tags=["System"])
def health_check():
    db_kind = "sqlite" if DATABASE_URL.startswith("sqlite") else "postgresql"
    return {
        "status": "ok",
        "service": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "database": db_kind,
        "ai_engine": current_engine_label(),
    }


app.include_router(auth.router)
app.include_router(notes.router)
app.include_router(habits.router)
app.include_router(focus.router)
app.include_router(tasks.router)
app.include_router(export.router)
app.include_router(chat.router)
app.include_router(dashboard.router)
