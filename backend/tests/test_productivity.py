from datetime import date, datetime, timedelta, timezone

from fastapi.testclient import TestClient

from tests.conftest import register_user


def test_goals_milestones_and_auto_completion(client: TestClient) -> None:
    auth = register_user(client, email="goals@example.com")
    headers = {"Authorization": f"Bearer {auth['access_token']}"}

    g = client.post(
        "/api/v1/goals",
        headers=headers,
        json={
            "title": "Solve 30 DSA Problems",
            "category": "monthly",
            "target_value": 30,
            "current_value": 10,
            "unit": "problems",
            "deadline": (date.today() + timedelta(days=20)).isoformat(),
        },
    ).json()
    assert g["progress_pct"] == 33.3
    assert g["status"] == "active"

    gm = client.post(
        f"/api/v1/goals/{g['id']}/milestones",
        headers=headers,
        json={"title": "Finish Arrays & Hashing"},
    ).json()
    ms_id = gm["milestones"][0]["id"]
    toggled = client.post(f"/api/v1/goal-milestones/{ms_id}/toggle", headers=headers).json()
    assert toggled["milestones"][0]["is_completed"] is True

    done = client.patch(
        f"/api/v1/goals/{g['id']}", headers=headers, json={"current_value": 30}
    ).json()
    assert done["progress_pct"] == 100.0
    assert done["status"] == "completed"


def test_unified_calendar_and_spaced_repetition(client: TestClient) -> None:
    auth = register_user(client, email="calrev@example.com")
    headers = {"Authorization": f"Bearer {auth['access_token']}"}

    subj = client.post(
        "/api/v1/subjects",
        headers=headers,
        json={"name": "Operating Systems", "exam_date": (date.today() + timedelta(days=10)).isoformat()},
    ).json()
    topic = client.post(
        f"/api/v1/subjects/{subj['id']}/topics",
        headers=headers,
        json={"name": "Deadlocks", "status": "completed"},
    ).json()

    revs = client.post(
        f"/api/v1/topics/{topic['id']}/revisions/schedule",
        headers=headers,
        json={"intervals_days": [1, 3, 7, 14, 30]},
    )
    assert revs.status_code == 200
    assert len(revs.json()) == 5

    first_rev_id = revs.json()[0]["id"]
    completed = client.post(
        f"/api/v1/revisions/{first_rev_id}/complete",
        headers=headers,
        json={"confidence_level": 5},
    ).json()
    assert completed["status"] == "completed"
    assert completed["confidence_level"] == 5

    ev = client.post(
        "/api/v1/calendar/events",
        headers=headers,
        json={
            "title": "Deep Work Block",
            "event_type": "study",
            "start_at": datetime.now(timezone.utc).isoformat(),
        },
    )
    assert ev.status_code == 201

    cal = client.get("/api/v1/calendar/events", headers=headers).json()
    sources = {item["source"] for item in cal}
    assert "event" in sources
    assert "exam" in sources
    assert "revision" in sources
