from datetime import datetime
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.academics import Subject, Topic
from app.models.growth import CodingProblem, Note, Project, Skill
from app.models.sessions import StudySession
from app.models.strategy import Goal
from app.models.tasks import Task


class DashboardRepository:
    """User-scoped read queries powering dashboard analytics."""

    def __init__(self, db: Session, user_id: UUID) -> None:
        self.db = db
        self.user_id = user_id

    def list_tasks(self) -> list[Task]:
        stmt = (
            select(Task)
            .where(Task.user_id == self.user_id, Task.deleted_at.is_(None))
            .order_by(Task.due_at.asc().nulls_last(), Task.position.asc(), Task.created_at.desc())
        )
        return list(self.db.scalars(stmt).all())

    def list_sessions_since(self, since_utc: datetime) -> list[StudySession]:
        stmt = (
            select(StudySession)
            .where(
                StudySession.user_id == self.user_id,
                StudySession.status == "completed",
                StudySession.started_at >= since_utc,
            )
            .order_by(StudySession.started_at.desc())
        )
        return list(self.db.scalars(stmt).all())

    def list_subjects_map(self) -> dict[UUID, Subject]:
        stmt = select(Subject).where(Subject.user_id == self.user_id, Subject.deleted_at.is_(None))
        subjects = self.db.scalars(stmt).all()
        return {s.id: s for s in subjects}

    def list_solved_problems(self) -> list[CodingProblem]:
        stmt = (
            select(CodingProblem)
            .where(
                CodingProblem.user_id == self.user_id,
                CodingProblem.deleted_at.is_(None),
                CodingProblem.status == "solved",
            )
            .order_by(CodingProblem.solved_at.desc().nulls_last())
        )
        return list(self.db.scalars(stmt).all())

    def count_active_skills(self) -> int:
        stmt = select(func.count(Skill.id)).where(
            Skill.user_id == self.user_id,
            Skill.deleted_at.is_(None),
            Skill.status == "active",
        )
        return int(self.db.scalar(stmt) or 0)

    def count_active_projects(self) -> int:
        stmt = select(func.count(Project.id)).where(
            Project.user_id == self.user_id,
            Project.deleted_at.is_(None),
            Project.status == "active",
        )
        return int(self.db.scalar(stmt) or 0)

    def list_active_goals(self, limit: int = 5) -> list[Goal]:
        stmt = (
            select(Goal)
            .where(
                Goal.user_id == self.user_id,
                Goal.deleted_at.is_(None),
                Goal.status == "active",
            )
            .order_by(Goal.deadline.asc().nulls_last(), Goal.created_at.desc())
            .limit(limit)
        )
        return list(self.db.scalars(stmt).all())

    def list_recent_completed_topics(self, limit: int = 5) -> list[Topic]:
        stmt = (
            select(Topic)
            .where(
                Topic.user_id == self.user_id,
                Topic.deleted_at.is_(None),
                Topic.completed_at.is_not(None),
            )
            .order_by(Topic.completed_at.desc())
            .limit(limit)
        )
        return list(self.db.scalars(stmt).all())

    def list_recent_notes(self, limit: int = 5) -> list[Note]:
        stmt = (
            select(Note)
            .where(Note.user_id == self.user_id, Note.deleted_at.is_(None))
            .order_by(Note.created_at.desc())
            .limit(limit)
        )
        return list(self.db.scalars(stmt).all())

    def list_recent_projects(self, limit: int = 5) -> list[Project]:
        stmt = (
            select(Project)
            .where(Project.user_id == self.user_id, Project.deleted_at.is_(None))
            .order_by(Project.updated_at.desc())
            .limit(limit)
        )
        return list(self.db.scalars(stmt).all())
