from fastapi.testclient import TestClient

from tests.conftest import register_user


def test_skills_topics_and_progress_without_fake_mastery(client: TestClient) -> None:
    auth = register_user(client, email="skills@example.com")
    headers = {"Authorization": f"Bearer {auth['access_token']}"}

    skill = client.post(
        "/api/v1/skills",
        headers=headers,
        json={"name": "FastAPI", "category": "Development", "proficiency": "beginner"},
    ).json()
    assert skill["proficiency"] == "beginner"

    t = client.post(
        f"/api/v1/skills/{skill['id']}/topics",
        headers=headers,
        json={"title": "Dependency Injection", "status": "completed"},
    )
    assert t.status_code == 201

    # Logging lots of hours increments practice_minutes but NEVER fakes proficiency upgrade
    prog = client.post(
        f"/api/v1/skills/{skill['id']}/progress",
        headers=headers,
        json={"minutes_practiced": 600, "summary": "Built REST APIs"},
    )
    assert prog.status_code == 201

    listed = client.get("/api/v1/skills", headers=headers).json()
    assert listed[0]["practice_minutes"] == 600
    assert listed[0]["proficiency"] == "beginner"
    assert listed[0]["completed_topics"] == 1


def test_dsa_problems_attempts_and_analytics(client: TestClient) -> None:
    auth = register_user(client, email="dsa@example.com")
    headers = {"Authorization": f"Bearer {auth['access_token']}"}

    p = client.post(
        "/api/v1/coding-problems",
        headers=headers,
        json={
            "title": "Two Sum",
            "platform": "LeetCode",
            "topic": "Arrays",
            "difficulty": "easy",
            "status": "attempted",
            "time_spent_minutes": 15,
            "approach": "Brute force first",
        },
    ).json()
    assert p["attempt_count"] == 1

    p2 = client.post(
        f"/api/v1/coding-problems/{p['id']}/attempts",
        headers=headers,
        json={
            "time_spent_minutes": 10,
            "solved": True,
            "approach": "HashMap O(n)",
            "mistakes": "Missed duplicate check initially",
        },
    ).json()
    assert p2["status"] == "solved"
    assert p2["attempt_count"] == 2
    assert p2["total_time_minutes"] == 25

    analytics = client.get("/api/v1/coding-problems/analytics", headers=headers).json()
    assert analytics["total_attempted"] == 1
    assert analytics["total_solved"] == 1
    assert analytics["reattempted"] == 1
    assert analytics["difficulty_counts"]["easy"] == 1
    assert len(analytics["heatmap"]) == 84


def test_projects_and_notes_with_markdown_export(client: TestClient) -> None:
    auth = register_user(client, email="projnote@example.com")
    headers = {"Authorization": f"Bearer {auth['access_token']}"}

    proj = client.post(
        "/api/v1/projects",
        headers=headers,
        json={"name": "STUDY OS", "category": "Full-Stack", "tech_stack": ["React", "FastAPI"]},
    ).json()

    with_t1 = client.post(
        f"/api/v1/projects/{proj['id']}/tasks",
        headers=headers,
        json={"title": "Auth flow", "status": "completed"},
    ).json()
    assert with_t1["completion_pct"] == 100

    with_t2 = client.post(
        f"/api/v1/projects/{proj['id']}/tasks",
        headers=headers,
        json={"title": "Analytics", "status": "pending"},
    ).json()
    assert with_t2["completion_pct"] == 50

    note = client.post(
        "/api/v1/notes",
        headers=headers,
        json={
            "title": "Binary Search Template",
            "category": "DSA Approaches",
            "content_markdown": "```python\nwhile l <= r:\n    ...\n```",
            "tags": ["dsa", "binary-search"],
            "is_pinned": True,
        },
    ).json()
    assert note["tags"] == ["binary-search", "dsa"]

    filtered = client.get("/api/v1/notes?tag=dsa", headers=headers).json()
    assert len(filtered) == 1

    exported = client.get(f"/api/v1/notes/{note['id']}/export", headers=headers)
    assert exported.status_code == 200
    assert "# Binary Search Template" in exported.text
