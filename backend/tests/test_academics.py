from fastapi.testclient import TestClient

from tests.conftest import register_user


def test_semester_subject_unit_topic_and_syllabus_progress(client: TestClient) -> None:
    auth = register_user(client, email="acad@example.com")
    headers = {"Authorization": f"Bearer {auth['access_token']}"}

    sem = client.post(
        "/api/v1/semesters",
        headers=headers,
        json={"name": "Semester 5", "number": 5, "is_current": True},
    )
    assert sem.status_code == 201
    sem_id = sem.json()["id"]

    subj = client.post(
        "/api/v1/subjects",
        headers=headers,
        json={
            "name": "Artificial Intelligence",
            "code": "CS305",
            "semester_id": sem_id,
            "color": "#10B981",
            "exam_date": "2027-05-12",
        },
    )
    assert subj.status_code == 201
    subj_id = subj.json()["id"]

    unit = client.post(
        f"/api/v1/subjects/{subj_id}/units",
        headers=headers,
        json={"title": "Unit 1: Search Algorithms"},
    )
    assert unit.status_code == 201
    unit_id = unit.json()["id"]

    t1 = client.post(
        f"/api/v1/subjects/{subj_id}/topics",
        headers=headers,
        json={"name": "BFS & DFS", "unit_id": unit_id, "status": "learning"},
    ).json()
    t2 = client.post(
        f"/api/v1/subjects/{subj_id}/topics",
        headers=headers,
        json={"name": "A* Search", "unit_id": unit_id, "status": "not_started"},
    ).json()

    # Complete one of two topics -> 50% completion
    upd = client.patch(
        f"/api/v1/topics/{t1['id']}",
        headers=headers,
        json={"status": "completed", "time_invested_minutes": 90, "revision_count": 1},
    )
    assert upd.status_code == 200
    assert upd.json()["completed_at"] is not None

    detail = client.get(f"/api/v1/subjects/{subj_id}", headers=headers).json()
    assert detail["total_topics"] == 2
    assert detail["completed_topics"] == 1
    assert detail["syllabus_completion_pct"] == 50.0
    assert detail["time_invested_minutes"] == 90
    assert detail["units"][0]["completion_pct"] == 50.0

    # Complete second topic -> 100%
    client.patch(f"/api/v1/topics/{t2['id']}", headers=headers, json={"status": "completed"})
    summary_list = client.get(f"/api/v1/subjects?semester_id={sem_id}", headers=headers).json()
    assert summary_list[0]["syllabus_completion_pct"] == 100.0

    # Delete topic updates percentage back to 50% (Wait: 1 of 1 = 100%)
    client.delete(f"/api/v1/topics/{t2['id']}", headers=headers)
    after_del = client.get(f"/api/v1/subjects/{subj_id}", headers=headers).json()
    assert after_del["total_topics"] == 1
    assert after_del["syllabus_completion_pct"] == 100.0


def test_academics_user_isolation(client: TestClient) -> None:
    alice = register_user(client, email="a_alice@example.com")
    bob = register_user(client, email="a_bob@example.com")
    alice_h = {"Authorization": f"Bearer {alice['access_token']}"}
    bob_h = {"Authorization": f"Bearer {bob['access_token']}"}

    subj = client.post(
        "/api/v1/subjects", headers=alice_h, json={"name": "DBMS"}
    ).json()

    assert client.get("/api/v1/subjects", headers=bob_h).json() == []
    assert client.get(f"/api/v1/subjects/{subj['id']}", headers=bob_h).status_code == 404
    assert client.delete(f"/api/v1/subjects/{subj['id']}", headers=bob_h).status_code == 404
