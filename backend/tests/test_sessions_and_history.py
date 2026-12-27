from datetime import date, datetime, timedelta, timezone

from fastapi.testclient import TestClient

from tests.conftest import register_user


def test_timer_lifecycle_idempotency_and_manual_entry(client: TestClient) -> None:
    auth = register_user(client, email="timer@example.com")
    headers = {"Authorization": f"Bearer {auth['access_token']}"}

    subj = client.post(
        "/api/v1/subjects",
        headers=headers,
        json={"name": "Operating Systems", "color": "#4F46E5"},
    ).json()
    topic = client.post(
        f"/api/v1/subjects/{subj['id']}/topics",
        headers=headers,
        json={"name": "Paging & Virtual Memory"},
    ).json()

    # Start with idempotent client token
    s1 = client.post(
        "/api/v1/sessions/start",
        headers=headers,
        json={
            "session_type": "pomodoro",
            "subject_id": subj["id"],
            "topic_id": topic["id"],
            "description": "Deep focus on paging",
            "client_token": "tok-unique-123",
        },
    )
    assert s1.status_code == 201, s1.text
    sess_id = s1.json()["id"]

    # Re-sending same client_token returns same session (no duplicate)
    s1_dup = client.post(
        "/api/v1/sessions/start",
        headers=headers,
        json={"session_type": "pomodoro", "client_token": "tok-unique-123"},
    )
    assert s1_dup.status_code == 201
    assert s1_dup.json()["id"] == sess_id

    # Starting a second active session returns 409
    conflict = client.post(
        "/api/v1/sessions/start",
        headers=headers,
        json={"session_type": "focus"},
    )
    assert conflict.status_code == 409

    # Pause -> Resume -> Log Interruption -> Stop
    paused = client.post(f"/api/v1/sessions/{sess_id}/pause", headers=headers)
    assert paused.status_code == 200
    assert paused.json()["status"] == "paused"

    resumed = client.post(f"/api/v1/sessions/{sess_id}/resume", headers=headers)
    assert resumed.status_code == 200
    assert resumed.json()["status"] == "running"

    intr = client.post(
        f"/api/v1/sessions/{sess_id}/interruptions",
        headers=headers,
        json={"reason": "Phone call", "duration_seconds": 30},
    )
    assert intr.status_code == 201

    stopped = client.post(
        f"/api/v1/sessions/{sess_id}/stop",
        headers=headers,
        json={"description": "Completed paging notes"},
    )
    assert stopped.status_code == 200
    assert stopped.json()["status"] == "completed"
    assert stopped.json()["interruption_count"] == 1

    # Manual session credits topic time_invested_minutes
    manual = client.post(
        "/api/v1/sessions/manual",
        headers=headers,
        json={
            "subject_id": subj["id"],
            "topic_id": topic["id"],
            "started_at": (datetime.now(timezone.utc) - timedelta(hours=1)).isoformat(),
            "duration_minutes": 45,
            "description": "Solved paging numericals",
        },
    )
    assert manual.status_code == 201
    assert manual.json()["duration_seconds"] == 45 * 60

    detail = client.get(f"/api/v1/subjects/{subj['id']}", headers=headers).json()
    assert detail["time_invested_minutes"] >= 45


def test_learning_history_reconstruction_and_daily_journal(client: TestClient) -> None:
    auth = register_user(client, email="history@example.com")
    headers = {"Authorization": f"Bearer {auth['access_token']}"}
    today = date.today()
    yesterday = today - timedelta(days=1)

    subj = client.post(
        "/api/v1/subjects",
        headers=headers,
        json={"name": "Artificial Intelligence", "color": "#10B981"},
    ).json()

    # Log study session for yesterday
    client.post(
        "/api/v1/sessions/manual",
        headers=headers,
        json={
            "subject_id": subj["id"],
            "started_at": f"{yesterday.isoformat()}T10:00:00+05:30",
            "duration_minutes": 60,
            "description": "Studied Minimax & Alpha-Beta pruning",
        },
    )

    # Save journal reflection for yesterday
    rev = client.put(
        f"/api/v1/history/reviews/daily/{yesterday.isoformat()}",
        headers=headers,
        json={
            "reflection": "Alpha-Beta pruning clicked today after tracing trees.",
            "mood_score": 4,
            "focus_score": 5,
        },
    )
    assert rev.status_code == 200
    assert rev.json()["focus_score"] == 5

    # Reconstruct yesterday
    day_data = client.get(f"/api/v1/history/day/{yesterday.isoformat()}", headers=headers).json()
    assert day_data["total_study_minutes"] == 60
    assert day_data["subjects_studied"][0]["name"] == "Artificial Intelligence"
    assert day_data["review"]["mood_score"] == 4
    assert len(day_data["sessions"]) == 1

    # Today remains clean (no yesterday bleed-over)
    today_data = client.get(f"/api/v1/history/day/{today.isoformat()}", headers=headers).json()
    assert today_data["total_study_minutes"] == 0

    # Month aggregation & search
    month = client.get(
        f"/api/v1/history/month?year={yesterday.year}&month={yesterday.month}",
        headers=headers,
    ).json()
    assert month["total_study_minutes"] >= 60

    search = client.get("/api/v1/history/search?q=pruning", headers=headers).json()
    assert len(search) >= 2  # session + journal reflection
