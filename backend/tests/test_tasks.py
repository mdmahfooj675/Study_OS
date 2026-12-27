from datetime import date, datetime, timedelta, timezone

from fastapi.testclient import TestClient

from tests.conftest import register_user


def test_task_full_crud_duplicate_reorder_bulk_and_carry_forward(client: TestClient) -> None:
    auth = register_user(client, email="tasks@example.com")
    headers = {"Authorization": f"Bearer {auth['access_token']}"}

    # Create subject to link with task
    subj = client.post(
        "/api/v1/subjects",
        headers=headers,
        json={"name": "Operating Systems", "code": "CS301", "color": "#4F46E5"},
    ).json()

    yesterday = (datetime.now(timezone.utc) - timedelta(days=1)).isoformat()
    t1 = client.post(
        "/api/v1/tasks",
        headers=headers,
        json={
            "title": "Read CPU Scheduling",
            "description": "Round Robin & SJF",
            "subject_id": subj["id"],
            "priority": "high",
            "due_at": yesterday,
            "estimated_minutes": 45,
        },
    )
    assert t1.status_code == 201, t1.text
    t1_id = t1.json()["id"]
    assert t1.json()["subject_name"] == "Operating Systems"

    t2 = client.post(
        "/api/v1/tasks",
        headers=headers,
        json={"title": "Practice Deadlocks MCQs", "priority": "low"},
    ).json()
    t2_id = t2["id"]

    # Overdue filter catches t1 (estimated time passed does NOT auto-complete)
    overdue = client.get("/api/v1/tasks?due=overdue", headers=headers).json()
    assert overdue["total"] == 1
    assert overdue["items"][0]["id"] == t1_id
    assert overdue["items"][0]["status"] == "pending"

    # Duplicate
    dup = client.post(f"/api/v1/tasks/{t1_id}/duplicate", headers=headers)
    assert dup.status_code == 201
    dup_id = dup.json()["id"]
    assert "(Copy)" in dup.json()["title"]

    # Reorder
    reordered = client.post(
        "/api/v1/tasks/reorder",
        headers=headers,
        json={"ordered_ids": [t2_id, dup_id, t1_id]},
    )
    assert reordered.status_code == 204
    listed = client.get("/api/v1/tasks?sort=position", headers=headers).json()
    assert [i["id"] for i in listed["items"]] == [t2_id, dup_id, t1_id]

    # Carry forward t1 to today
    today = date.today()
    cf = client.post(
        "/api/v1/tasks/carry-forward",
        headers=headers,
        json={"task_ids": [t1_id], "target_date": today.isoformat()},
    )
    assert cf.status_code == 200
    assert cf.json()["carried_forward"] == 1
    after_cf = client.get("/api/v1/tasks?due=overdue", headers=headers).json()
    assert [i["id"] for i in after_cf["items"]] == [dup_id]

    # Bulk complete & delete
    bulk_done = client.post(
        "/api/v1/tasks/bulk",
        headers=headers,
        json={"task_ids": [t1_id, t2_id], "action": "complete"},
    )
    assert bulk_done.status_code == 200
    assert bulk_done.json()["affected"] == 2

    delete_dup = client.delete(f"/api/v1/tasks/{dup_id}", headers=headers)
    assert delete_dup.status_code == 204

    final_list = client.get("/api/v1/tasks", headers=headers).json()
    assert final_list["counts"]["all"] == 2
    assert final_list["counts"]["completed"] == 2


def test_task_isolation_between_users(client: TestClient) -> None:
    alice = register_user(client, email="t_alice@example.com")
    bob = register_user(client, email="t_bob@example.com")
    alice_h = {"Authorization": f"Bearer {alice['access_token']}"}
    bob_h = {"Authorization": f"Bearer {bob['access_token']}"}

    task = client.post(
        "/api/v1/tasks", headers=alice_h, json={"title": "Private Task"}
    ).json()

    assert client.get(f"/api/v1/tasks/{task['id']}", headers=bob_h).status_code == 404
    assert client.patch(f"/api/v1/tasks/{task['id']}", headers=bob_h, json={"title": "Hacked"}).status_code == 404
    assert client.delete(f"/api/v1/tasks/{task['id']}", headers=bob_h).status_code == 404
