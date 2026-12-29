import os
import tempfile
import unittest
from unittest.mock import AsyncMock, patch

from fastapi.testclient import TestClient

os.environ["SECRET_KEY"] = "test-secret-key-for-unit-tests"
_tmp_db = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
_tmp_db.close()
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp_db.name}"

from app.main import app  # noqa: E402


class FocusFlowAPITest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client_ctx = TestClient(app)
        cls.client = cls.client_ctx.__enter__()

    @classmethod
    def tearDownClass(cls):
        cls.client_ctx.__exit__(None, None, None)
        if os.path.exists(_tmp_db.name):
            os.remove(_tmp_db.name)

    def _auth_headers(self, email: str, password: str, name: str = "Test User") -> dict:
        reg = self.client.post(
            "/api/auth/register",
            json={"email": email, "full_name": name, "password": password},
        )
        if reg.status_code == 201:
            token = reg.json()["access_token"]
        else:
            login = self.client.post(
                "/api/auth/login", json={"email": email, "password": password}
            )
            self.assertEqual(login.status_code, 200)
            token = login.json()["access_token"]
        return {"Authorization": f"Bearer {token}"}

    def test_health_and_demo_login(self):
        health = self.client.get("/api/health")
        self.assertEqual(health.status_code, 200)
        self.assertEqual(health.json()["status"], "ok")

        login = self.client.post(
            "/api/auth/login",
            json={"email": "demo@focusflow.dev", "password": "FocusFlow123!"},
        )
        self.assertEqual(login.status_code, 200)
        self.assertIn("access_token", login.json())

    def test_protected_routes_require_auth(self):
        self.assertEqual(self.client.get("/api/dashboard/overview").status_code, 401)
        self.assertEqual(self.client.get("/api/notes").status_code, 401)
        self.assertEqual(self.client.get("/api/habits").status_code, 401)

    def test_notes_crud_and_ai_summarize(self):
        headers = self._auth_headers("notes@test.dev", "Secret123!")
        created = self.client.post(
            "/api/notes",
            headers=headers,
            json={
                "title": "Sprint Planning",
                "content": (
                    "We reviewed API latency and database indexing.\n"
                    "- [ ] Benchmark dashboard aggregation queries\n"
                    "- [ ] Ship JWT refresh improvements\n"
                    "We should finalize deployment docs before Friday."
                ),
                "tag": "Engineering",
            },
        )
        self.assertEqual(created.status_code, 201)
        note_id = created.json()["id"]

        summary = self.client.post(f"/api/notes/{note_id}/summarize", headers=headers)
        self.assertEqual(summary.status_code, 200)
        self.assertTrue(summary.json()["summary"])
        self.assertGreaterEqual(len(summary.json()["action_items"]), 2)

        updated = self.client.patch(
            f"/api/notes/{note_id}", headers=headers, json={"pinned": True}
        )
        self.assertEqual(updated.status_code, 200)
        self.assertTrue(updated.json()["pinned"])

        deleted = self.client.delete(f"/api/notes/{note_id}", headers=headers)
        self.assertEqual(deleted.status_code, 204)

    def test_habits_and_focus_analytics(self):
        headers = self._auth_headers("habits@test.dev", "Secret123!")
        habit = self.client.post(
            "/api/habits",
            headers=headers,
            json={"name": "Daily Code Kata", "category": "Learning", "color": "#10b981", "target_per_week": 5},
        )
        self.assertEqual(habit.status_code, 201)
        hid = habit.json()["id"]

        toggled = self.client.post(f"/api/habits/{hid}/toggle", headers=headers, json={})
        self.assertEqual(toggled.status_code, 200)
        self.assertTrue(toggled.json()["completed_today"])
        self.assertEqual(toggled.json()["current_streak"], 1)

        sess = self.client.post(
            "/api/focus/sessions",
            headers=headers,
            json={"task_label": "Build REST API", "category": "Engineering", "duration_minutes": 45, "mode": "focus"},
        )
        self.assertEqual(sess.status_code, 201)

        stats = self.client.get("/api/focus/stats", headers=headers)
        self.assertEqual(stats.status_code, 200)
        self.assertEqual(stats.json()["today_minutes"], 45)

        insights = self.client.get("/api/insights", headers=headers)
        self.assertEqual(insights.status_code, 200)
        self.assertGreater(insights.json()["productivity_score"], 0)
        self.assertGreaterEqual(len(insights.json()["recommendations"]), 3)

    def test_kanban_tasks_export_and_chat(self):
        headers = self._auth_headers("kanban@test.dev", "Secret123!")

        created = self.client.post(
            "/api/tasks",
            headers=headers,
            json={
                "title": "Launch Postgres migration",
                "description": "Verify compose healthcheck",
                "status": "todo",
                "priority": "high",
                "category": "Engineering",
            },
        )
        self.assertEqual(created.status_code, 201)
        task_id = created.json()["id"]

        reordered = self.client.post(
            "/api/tasks/reorder",
            headers=headers,
            json={"items": [{"id": task_id, "status": "in_progress", "position": 0}]},
        )
        self.assertEqual(reordered.status_code, 200)
        self.assertEqual(reordered.json()[0]["status"], "in_progress")

        # Exports
        for path, ctype in [
            ("/api/export/tasks.csv", "text/csv"),
            ("/api/export/focus.csv", "text/csv"),
            ("/api/export/habits.csv", "text/csv"),
            ("/api/export/notes.md", "text/markdown"),
        ]:
            resp = self.client.get(path, headers=headers)
            self.assertEqual(resp.status_code, 200, path)
            self.assertIn(ctype, resp.headers["content-type"])

        # AI Chat Assistant
        chat = self.client.post(
            "/api/chat",
            headers=headers,
            json={"message": "Plan my tasks for today"},
        )
        self.assertEqual(chat.status_code, 200)
        self.assertIn("Launch Postgres migration", chat.json()["assistant_message"]["content"])

        history = self.client.get("/api/chat/history", headers=headers)
        self.assertEqual(history.status_code, 200)
        self.assertEqual(len(history.json()), 2)

        cleared = self.client.delete("/api/chat/history", headers=headers)
        self.assertEqual(cleared.status_code, 204)

        deleted = self.client.delete(f"/api/tasks/{task_id}", headers=headers)
        self.assertEqual(deleted.status_code, 204)

    def test_multi_provider_and_multiturn_chat_memory(self):
        headers = self._auth_headers("llm@test.dev", "Secret123!")

        with patch("app.routers.chat.call_llm_chat", new_callable=AsyncMock) as mock_llm:
            mock_llm.return_value = ("First focused plan.", "gemini")
            r1 = self.client.post(
                "/api/chat",
                headers=headers,
                json={"message": "Plan my morning"},
            )
            self.assertEqual(r1.status_code, 200)
            self.assertEqual(r1.json()["assistant_message"]["engine"], "gemini")

            mock_llm.return_value = ("Shorter version!", "gemini")
            r2 = self.client.post(
                "/api/chat",
                headers=headers,
                json={"message": "Make that shorter"},
            )
            self.assertEqual(r2.status_code, 200)
            sent_messages = mock_llm.call_args.args[0]
            roles = [m["role"] for m in sent_messages]
            self.assertEqual(roles, ["system", "user", "assistant", "user"])
            self.assertEqual(sent_messages[1]["content"], "Plan my morning")
            self.assertEqual(sent_messages[2]["content"], "First focused plan.")
            self.assertEqual(sent_messages[3]["content"], "Make that shorter")

        from app.ai_engine import resolve_llm_provider
        from app.config import settings

        orig = (settings.AI_PROVIDER, settings.OPENAI_API_KEY, settings.GEMINI_API_KEY, settings.GROQ_API_KEY, settings.OLLAMA_BASE_URL)
        try:
            settings.AI_PROVIDER = "auto"
            settings.OPENAI_API_KEY = ""
            settings.GEMINI_API_KEY = "fake-gem-key"
            settings.GROQ_API_KEY = ""
            settings.OLLAMA_BASE_URL = ""
            self.assertEqual(resolve_llm_provider().name, "gemini")

            settings.GEMINI_API_KEY = ""
            settings.GROQ_API_KEY = "fake-groq-key"
            self.assertEqual(resolve_llm_provider().name, "groq")

            settings.GROQ_API_KEY = ""
            settings.OLLAMA_BASE_URL = "http://localhost:11434"
            self.assertEqual(resolve_llm_provider().name, "ollama")
        finally:
            (settings.AI_PROVIDER, settings.OPENAI_API_KEY, settings.GEMINI_API_KEY, settings.GROQ_API_KEY, settings.OLLAMA_BASE_URL) = orig


if __name__ == "__main__":
    unittest.main()
