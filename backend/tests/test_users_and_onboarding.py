from fastapi.testclient import TestClient

from tests.conftest import register_user


def test_onboarding_and_preferences_update(client: TestClient) -> None:
    auth = register_user(client, email="onboard@example.com")
    headers = {"Authorization": f"Bearer {auth['access_token']}"}

    onboarding = client.post(
        "/api/v1/users/me/onboarding",
        headers=headers,
        json={
            "full_name": "Aarav Kumar",
            "institution": "NIT Trichy",
            "degree": "B.Tech",
            "branch": "Computer Science",
            "current_semester": "Semester 5",
            "timezone": "Asia/Kolkata",
            "theme": "dark",
            "daily_study_target_minutes": 300,
            "work_start_time": "08:00",
            "work_end_time": "21:30",
            "career_goals": ["ML Engineer", "Software Engineer"],
            "learning_interests": ["AI/ML", "DSA", "FastAPI"],
            "subjects": [
                {"name": "Operating Systems", "code": "CS301", "color": "#4F46E5"},
                {"name": "Artificial Intelligence", "code": "CS305", "color": "#10B981"},
            ],
        },
    )
    assert onboarding.status_code == 200, onboarding.text
    user = onboarding.json()
    assert user["onboarding_completed"] is True
    assert user["institution"] == "NIT Trichy"
    assert user["preferences"]["theme"] == "dark"
    assert user["preferences"]["daily_study_target_minutes"] == 300

    # Invalid timezone rejected
    bad_pref = client.patch(
        "/api/v1/users/me/preferences",
        headers=headers,
        json={"timezone": "Not/A_Timezone"},
    )
    assert bad_pref.status_code == 422

    # Valid theme toggle persists
    updated = client.patch(
        "/api/v1/users/me/preferences",
        headers=headers,
        json={"theme": "light"},
    )
    assert updated.status_code == 200
    assert updated.json()["theme"] == "light"


def test_user_data_isolation(client: TestClient) -> None:
    alice = register_user(client, email="alice@example.com", full_name="Alice")
    bob = register_user(client, email="bob@example.com", full_name="Bob")
    alice_headers = {"Authorization": f"Bearer {alice['access_token']}"}
    bob_headers = {"Authorization": f"Bearer {bob['access_token']}"}

    task_resp = client.post(
        "/api/v1/tasks/quick",
        headers=alice_headers,
        json={"title": "Alice secret study plan", "priority": "high"},
    )
    assert task_resp.status_code == 201
    task_id = task_resp.json()["id"]

    # Bob cannot see Alice's task in quick tasks or dashboard
    bob_tasks = client.get("/api/v1/tasks/quick", headers=bob_headers)
    assert bob_tasks.status_code == 200
    assert bob_tasks.json() == []

    # Bob cannot toggle Alice's task
    bob_toggle = client.post(f"/api/v1/tasks/{task_id}/toggle", headers=bob_headers)
    assert bob_toggle.status_code == 404
