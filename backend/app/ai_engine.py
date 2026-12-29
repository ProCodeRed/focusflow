import json
import math
import re
from collections import Counter
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Optional

import httpx

from .config import settings
from .schemas import (
    HabitOut,
    InsightRecommendation,
    NoteSummaryResponse,
)


@dataclass
class LLMProviderConfig:
    name: str  # openai | gemini | groq | ollama
    url: str
    model: str
    api_key: Optional[str] = None


def resolve_llm_provider() -> Optional[LLMProviderConfig]:
    choice = (settings.AI_PROVIDER or "auto").lower()
    if choice == "local":
        return None

    candidates: dict[str, Optional[LLMProviderConfig]] = {
        "openai": (
            LLMProviderConfig(
                name="openai",
                url="https://api.openai.com/v1/chat/completions",
                model=settings.OPENAI_MODEL,
                api_key=settings.OPENAI_API_KEY,
            )
            if settings.OPENAI_API_KEY
            else None
        ),
        "gemini": (
            LLMProviderConfig(
                name="gemini",
                url="https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
                model=settings.GEMINI_MODEL,
                api_key=settings.GEMINI_API_KEY,
            )
            if settings.GEMINI_API_KEY
            else None
        ),
        "groq": (
            LLMProviderConfig(
                name="groq",
                url="https://api.groq.com/openai/v1/chat/completions",
                model=settings.GROQ_MODEL,
                api_key=settings.GROQ_API_KEY,
            )
            if settings.GROQ_API_KEY
            else None
        ),
        "ollama": (
            LLMProviderConfig(
                name="ollama",
                url=f"{settings.OLLAMA_BASE_URL}/v1/chat/completions",
                model=settings.OLLAMA_MODEL,
                api_key=None,
            )
            if settings.OLLAMA_BASE_URL
            else None
        ),
    }

    if choice in candidates:
        return candidates[choice]

    for key in ("openai", "gemini", "groq", "ollama"):
        if candidates[key] is not None:
            return candidates[key]
    return None


async def call_llm_chat(
    messages: list[dict[str, str]],
    *,
    temperature: float = 0.4,
    json_mode: bool = False,
    timeout: float = 25.0,
) -> tuple[Optional[str], str]:
    provider = resolve_llm_provider()
    if provider is None:
        return None, "local-smart"

    headers: dict[str, str] = {"Content-Type": "application/json"}
    if provider.api_key:
        headers["Authorization"] = f"Bearer {provider.api_key}"

    payload: dict = {
        "model": provider.model,
        "messages": messages,
        "temperature": temperature,
    }
    if json_mode and provider.name in ("openai", "groq", "gemini"):
        payload["response_format"] = {"type": "json_object"}

    try:
        async with httpx.AsyncClient(timeout=timeout) as client:
            resp = await client.post(provider.url, headers=headers, json=payload)
            resp.raise_for_status()
            content = resp.json()["choices"][0]["message"]["content"].strip()
            return content or None, provider.name
    except Exception:
        return None, "local-smart"


STOPWORDS = {
    "the", "and", "for", "that", "this", "with", "from", "are", "was", "were",
    "have", "has", "had", "not", "but", "you", "your", "our", "all", "can",
    "will", "into", "about", "more", "some", "also", "been", "just", "like",
    "what", "when", "where", "which", "while", "should", "would", "could",
    "need", "make", "done", "next", "week", "today", "there", "their", "them",
    "then", "than", "very", "after", "before", "each", "over", "such", "only",
}

TAG_KEYWORDS = {
    "Engineering": {"api", "deploy", "backend", "frontend", "bug", "test", "sprint", "code", "database", "docker", "fastapi", "nextjs", "react"},
    "Strategy": {"roadmap", "milestone", "launch", "quarter", "goal", "metric", "growth", "plan", "vision", "kpi"},
    "Meeting": {"meeting", "sync", "standup", "retro", "call", "discussed", "team", "feedback", "stakeholder", "agenda"},
    "Learning": {"read", "course", "book", "paper", "study", "learn", "concept", "architecture", "tutorial", "notes"},
    "Personal": {"journal", "reflect", "health", "sleep", "energy", "habit", "workout", "gratitude", "balance"},
}

ACTION_PATTERNS = re.compile(
    r"^(?:[-*•]\s*(?:\[\s?\]\s*)?|TODO[:\s]+|ACTION[:\s]+|NEXT[:\s]+|FOLLOW[- ]UP[:\s]+|\d+\.\s+)",
    re.IGNORECASE,
)

ACTION_VERBS = re.compile(
    r"\b(todo|need to|should|must|follow up|ship|fix|build|review|draft|send|schedule|update|refactor|write|prepare|finalize|benchmark|add|verify|deploy|create|complete|test)\b",
    re.IGNORECASE,
)


def _split_sentences(text: str) -> list[str]:
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    sentences: list[str] = []
    for line in lines:
        cleaned = re.sub(r"^#{1,6}\s+", "", line)
        cleaned = re.sub(r"^[-*•]\s*(?:\[[ xX]?\]\s*)?", "", cleaned).strip()
        if not cleaned:
            continue
        parts = re.split(r"(?<=[.!?])\s+", cleaned)
        sentences.extend(p.strip() for p in parts if len(p.strip()) > 10)
    return sentences


def _local_summarize(title: str, content: str) -> NoteSummaryResponse:
    combined = f"{title}\n{content}".strip()
    words = re.findall(r"[a-zA-Z0-9_'-]+", combined.lower())
    reading_time = max(1, math.ceil(len(words) / 200))

    actions: list[str] = []
    for raw_line in content.splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#"):
            continue
        if ACTION_PATTERNS.search(line):
            cleaned = ACTION_PATTERNS.sub("", line).strip()
            if len(cleaned) >= 8 and not cleaned.startswith("[x]") and not cleaned.startswith("[X]"):
                actions.append(cleaned[:140])
        elif ACTION_VERBS.search(line) and len(line) <= 150:
            cleaned = re.sub(r"^[-*•]\s*", "", line).strip()
            if cleaned not in actions:
                actions.append(cleaned[:140])
        if len(actions) >= 5:
            break

    sentences = _split_sentences(content)
    if not sentences:
        summary = f'Short note titled "{title}". Add more details to generate a richer summary and extract action items.'
    elif len(sentences) <= 2:
        summary = " ".join(sentences)
    else:
        freq = Counter(w for w in words if len(w) > 3 and w not in STOPWORDS)
        scored = []
        for idx, sent in enumerate(sentences):
            s_words = re.findall(r"[a-zA-Z0-9_'-]+", sent.lower())
            score = sum(freq.get(w, 0) for w in s_words) / max(len(s_words) ** 0.5, 1.0)
            if idx == 0:
                score *= 1.15
            scored.append((score, idx, sent))
        top = sorted(sorted(scored, reverse=True)[:2], key=lambda item: item[1])
        summary = " ".join(item[2] for item in top)

    word_set = set(words)
    best_tag = "General"
    best_hits = 0
    for tag, keywords in TAG_KEYWORDS.items():
        hits = len(word_set & keywords)
        if hits > best_hits:
            best_hits = hits
            best_tag = tag

    return NoteSummaryResponse(
        summary=summary,
        action_items=actions[:5],
        suggested_tag=best_tag,
        reading_time_minutes=reading_time,
        engine="local-smart",
    )


def _extract_json_block(text: str) -> dict:
    try:
        return json.loads(text)
    except ValueError:
        match = re.search(r"\{[\s\S]*\}", text)
        if match:
            return json.loads(match.group(0))
        raise


async def summarize_note(title: str, content: str) -> NoteSummaryResponse:
    prompt = (
        "You are a concise productivity assistant. Given a note title and body, return JSON with keys:\n"
        '- "summary": 1-2 crisp sentences summarizing the core takeaway.\n'
        '- "action_items": array of 0-5 concrete, imperative action items.\n'
        '- "suggested_tag": one of ["Engineering", "Strategy", "Meeting", "Learning", "Personal", "General"].\n\n'
        f"Title: {title}\nBody:\n{content[:4000]}"
    )
    raw, engine = await call_llm_chat(
        [
            {"role": "system", "content": "Respond strictly with valid JSON."},
            {"role": "user", "content": prompt},
        ],
        temperature=0.3,
        json_mode=True,
        timeout=20.0,
    )
    if not raw:
        return _local_summarize(title, content)

    try:
        data = _extract_json_block(raw)
        fallback = _local_summarize(title, content)
        words = re.findall(r"[a-zA-Z0-9_'-]+", content)
        return NoteSummaryResponse(
            summary=str(data.get("summary", "")).strip() or fallback.summary,
            action_items=[str(x).strip() for x in data.get("action_items", []) if str(x).strip()][:5],
            suggested_tag=str(data.get("suggested_tag", "General")).strip() or "General",
            reading_time_minutes=max(1, math.ceil(len(words) / 200)),
            engine=engine,
        )
    except Exception:
        return _local_summarize(title, content)


def generate_local_recommendations(
    weekly_focus_minutes: int,
    prev_week_focus_minutes: int,
    daily_goal_minutes: int,
    peak_window: str,
    best_day: str,
    habits: list[HabitOut],
    notes_with_actions: int,
    total_notes: int,
) -> tuple[str, str, list[InsightRecommendation]]:
    recs: list[InsightRecommendation] = []
    delta = weekly_focus_minutes - prev_week_focus_minutes

    if delta > 0:
        headline = f"Momentum is up — +{delta} focus minutes vs. last week"
    elif delta < 0:
        headline = f"Focus time dipped {abs(delta)}m this week — easy to recover"
    else:
        headline = "Steady focus pace — ready to push a new weekly high"

    weekly_goal = max(daily_goal_minutes * 5, 1)
    goal_ratio = round((weekly_focus_minutes / weekly_goal) * 100)
    summary = (
        f"You logged {weekly_focus_minutes} deep-work minutes over the last 7 days "
        f"({goal_ratio}% of your 5-day target). Your sharpest output window is {peak_window}, "
        f"with {best_day} standing out as your highest-volume day."
    )

    recs.append(
        InsightRecommendation(
            title=f"Block {peak_window} for deep work",
            description=(
                f"Your historical session logs show peak output during {peak_window}. "
                "Batch high-cognitive tasks there and move routine check-ins to the afternoon."
            ),
            priority="high",
            category="focus",
        )
    )

    at_risk = [h for h in habits if h.current_streak >= 3 and not h.completed_today]
    struggling = sorted(habits, key=lambda h: h.completion_rate_14d)[:1]
    if at_risk:
        top = sorted(at_risk, key=lambda h: h.current_streak, reverse=True)[0]
        recs.append(
            InsightRecommendation(
                title=f"Protect your {top.current_streak}-day streak on “{top.name}”",
                description=(
                    f"Checking in on “{top.name}” today keeps a {top.current_streak}-day streak alive "
                    f"and pushes your weekly total to {top.completed_this_week + 1}/{top.target_per_week}."
                ),
                priority="high",
                category="habits",
            )
        )
    elif struggling and struggling[0].completion_rate_14d < 65:
        h = struggling[0]
        recs.append(
            InsightRecommendation(
                title=f"Lower friction on “{h.name}” ({h.completion_rate_14d}% consistency)",
                description=(
                    f"Try anchoring “{h.name}” right after an existing routine or trimming its weekly target "
                    f"from {h.target_per_week} to {max(h.target_per_week - 1, 2)} until consistency crosses 75%."
                ),
                priority="medium",
                category="habits",
            )
        )
    else:
        recs.append(
            InsightRecommendation(
                title="Habit consistency is compounding",
                description=(
                    "Your routines are tracking well above baseline. Consider stacking a 5-minute "
                    "daily shutdown reflection onto your strongest habit."
                ),
                priority="low",
                category="habits",
            )
        )

    if goal_ratio < 75:
        gap = max(weekly_goal - weekly_focus_minutes, 0)
        sessions_needed = max(1, math.ceil(gap / 25))
        recs.append(
            InsightRecommendation(
                title=f"Add {sessions_needed} Pomodoro block{'s' if sessions_needed != 1 else ''} to hit weekly target",
                description=(
                    f"You're {gap} minutes shy of your {weekly_goal}m weekly deep-work target. "
                    "Two focused morning sprints will quickly close the gap."
                ),
                priority="high",
                category="balance",
            )
        )
    else:
        recs.append(
            InsightRecommendation(
                title="Pair long blocks with deliberate recovery",
                description=(
                    "Strong weekly focus volume! Make sure to log 5–15 minute breaks between consecutive "
                    "sessions to prevent afternoon cognitive fatigue."
                ),
                priority="medium",
                category="balance",
            )
        )

    unsummarized = max(total_notes - notes_with_actions, 0)
    if unsummarized > 0:
        recs.append(
            InsightRecommendation(
                title=f"Extract action items from {unsummarized} note{'s' if unsummarized != 1 else ''}",
                description=(
                    "Use AI Summarize inside Smart Notes to turn open-ended notes into crisp "
                    "bullet summaries and next-step checklists."
                ),
                priority="medium",
                category="notes",
            )
        )
    else:
        recs.append(
            InsightRecommendation(
                title="Turn note takeaways into focus sessions",
                description=(
                    f"All {total_notes} notes have structured takeaways. Pick one top action item "
                    "and schedule a 25-minute Focus Timer block around it."
                ),
                priority="low",
                category="notes",
            )
        )

    return headline, summary, recs


def current_engine_label() -> str:
    provider = resolve_llm_provider()
    return provider.name if provider else "local-smart"


def utc_now() -> datetime:
    return datetime.now(timezone.utc)
