from datetime import datetime, timedelta, timezone
from uuid import UUID

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.academics import Subject
from app.models.growth import CodingProblem, Project, Skill
from app.models.sessions import StudySession
from tests.conftest import register_user


def test_empty_dashboard_has_zero_fabricated_metrics(client: TestClient) -> None:
    auth = register_user(client, email="fresh@example.com", full_name="Fresh Student")
    headers = {"Authorization": f"Bearer {auth['access_token']}"}

    resp = client.get("/api/v1/dashboard/summary", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert data["overview"]["planned_tasks"] == 0
    assert data["overview"]["completed_tasks"] == 0
    assert data["overview"]["study_minutes_today"] == 0
    assert data["overview"]["daily_target_minutes"] == 240
    assert data["cards"]["coding_problems_solved"] == 0
    assert data["cards"]["active_streak_days"] == 0
    assert data["subject_distribution"] == []
    assert data["recent_activity"] == []
    assert len(data["weekly_study"]) == 7
    assert len(data["heatmap"]) == 84


def test_dashboard_computes_real_metrics_from_database(
    client: TestClient,
    db_session: Session,
) -> None:
    auth = register_user(client, email="active@example.com", full_name="Active Learner")
    user_id = UUID(auth["user"]["id"])
    headers = {"Authorization": f"Bearer {auth['access_token']}"}

    # Add real task via API and complete it
    t1 = client.post(
        "/api/v1/tasks/quick",
        headers=headers,
        json={"title": "Review OS Scheduling", "priority": "high", "estimated_minutes": 60},
    ).json()
    client.post(f"/api/v1/tasks/{t1['id']}/toggle", headers=headers)

    client.post(
        "/api/v1/tasks/quick",
        headers=headers,
        json={"title": "Solve 2 Graph Problems", "priority": "medium"},
    )

    # Seed real subject, session, problem, skill, project directly in DB
    subj = Subject(user_id=user_id, name="Operating Systems", code="CS301", color="#4F46E5")
    db_session.add(subj)
    db_session.flush()

    now_utc = datetime.now(timezone.utc)
    sess = StudySession(
        user_id=user_id,
        subject_id=subj.id,
        session_type="pomodoro",
        status="completed",
        started_at=now_utc - timedelta(minutes=90),
        ended_at=now_utc,
        duration_seconds=90 * 60,
        description="CPU scheduling algorithms",
    )
    prob = CodingProblem(
        user_id=user_id,
        title="Course Schedule",
        platform="LeetCode",
        difficulty="medium",
        status="solved",
        solved_at=now_utc,
    )
    skill = Skill(user_id=user_id, name="FastAPI", category="Development", status="active")
    project = Project(user_id=user_id, name="STUDY OS", status="active", completion_pct=20)
    db_session.add_all([sess, prob, skill, project])
    db_session.commit()

    resp = client.get("/api/v1/dashboard/summary", headers=headers)
    assert resp.status_code == 200
    data = resp.json()

    assert data["overview"]["planned_tasks"] == 2
    assert data["overview"]["completed_tasks"] == 1
    assert data["overview"]["pending_tasks"] == 1
    assert data["overview"]["completion_percentage"] == 50.0
    assert data["overview"]["study_minutes_today"] == 90
    assert data["overview"]["remaining_target_minutes"] == 150
    assert data["cards"]["study_minutes_week"] == 90
    assert data["cards"]["coding_problems_solved"] == 1
    assert data["cards"]["active_streak_days"] >= 1
    assert data["cards"]["active_skills"] == 1
    assert data["cards"]["active_projects"] == 1
    assert data["subject_distribution"][0]["name"] == "Operating Systems"
    assert len(data["recent_activity"]) >= 3
