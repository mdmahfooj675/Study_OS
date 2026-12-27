from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient

from tests.conftest import register_user


def test_analytics_overview_and_exports(client: TestClient) -> None:
    auth = register_user(client, email="analytics@example.com")
    headers = {"Authorization": f"Bearer {auth['access_token']}"}

    subj = client.post(
        "/api/v1/subjects",
        headers=headers,
        json={"name": "AI", "color": "#4F46E5"},
    ).json()

    client.post(
        "/api/v1/tasks",
        headers=headers,
        json={"title": "Finish ML lab", "estimated_minutes": 60, "actual_minutes": 50, "status": "completed"},
    )
    client.post(
        "/api/v1/sessions/manual",
        headers=headers,
        json={
            "subject_id": subj["id"],
            "started_at": (datetime.now(timezone.utc) - timedelta(hours=2)).isoformat(),
            "duration_minutes": 120,
            "description": "Neural networks lecture",
        },
    )

    ov = client.get("/api/v1/analytics/overview?days=30", headers=headers)
    assert ov.status_code == 200
    data = ov.json()
    assert data["total_study_minutes"] == 120
    assert data["tasks_completed"] == 1
    assert data["planned_minutes"] == 60
    assert data["actual_minutes"] == 50
    assert data["subject_breakdown"][0]["name"] == "AI"

    # CSV and JSON exports respect user scope
    csv_tasks = client.get("/api/v1/export/tasks.csv", headers=headers)
    assert csv_tasks.status_code == 200
    assert "Finish ML lab" in csv_tasks.text

    csv_sess = client.get("/api/v1/export/sessions.csv", headers=headers)
    assert csv_sess.status_code == 200
    assert "Neural networks lecture" in csv_sess.text

    backup = client.get("/api/v1/export/full-json", headers=headers)
    assert backup.status_code == 200
    assert backup.json()["user"]["email"] == "analytics@example.com"
    assert len(backup.json()["tasks"]) == 1


def test_ai_assistant_grounded_and_approval_gate(client: TestClient) -> None:
    auth = register_user(client, email="ai@example.com")
    headers = {"Authorization": f"Bearer {auth['access_token']}"}

    # Seed a skill & coding problem marked for revision
    client.post(
        "/api/v1/skills",
        headers=headers,
        json={"name": "Python", "category": "Programming", "proficiency": "beginner"},
    )
    client.post(
        "/api/v1/coding-problems",
        headers=headers,
        json={"title": "LRU Cache", "difficulty": "medium", "status": "needs_revision"},
    )

    conv = client.post(
        "/api/v1/ai/conversations",
        headers=headers,
        json={"title": "My Study Check-in"},
    ).json()

    # Empty yesterday MUST NOT fabricate data
    y_resp = client.post(
        f"/api/v1/ai/conversations/{conv['id']}/messages",
        headers=headers,
        json={"content": "What did I study yesterday?"},
    ).json()
    assert "won't fabricate" in y_resp["assistant_message"]["content"].lower()

    # Coding query proposes a revision task but does NOT auto-create it
    c_resp = client.post(
        f"/api/v1/ai/conversations/{conv['id']}/messages",
        headers=headers,
        json={"content": "Show my last 30 days of coding activity"},
    ).json()
    proposals = c_resp["assistant_message"]["proposed_actions"]
    assert len(proposals) == 1
    assert proposals[0]["approved"] is False

    # Before approval, task list is empty
    assert client.get("/api/v1/tasks", headers=headers).json()["total"] == 0

    # Approve action -> task is created
    approve = client.post(
        "/api/v1/ai/actions/approve",
        headers=headers,
        json={"message_id": c_resp["assistant_message"]["id"], "action_index": 0},
    )
    assert approve.status_code == 200
    assert approve.json()["status"] == "approved"
    assert client.get("/api/v1/tasks", headers=headers).json()["total"] == 1
