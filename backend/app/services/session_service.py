from datetime import datetime, timedelta
from uuid import UUID

from fastapi import status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.exceptions import AppError
from app.core.security import utc_now
from app.models.academics import Subject, Topic
from app.models.auth import User
from app.models.growth import Project, Skill
from app.models.sessions import StudyInterruption, StudySession
from app.models.tasks import Task
from app.services.ownership import ensure_owned_entity
from app.schemas.session import (
    InterruptionCreate,
    InterruptionOut,
    SessionManualCreate,
    SessionStartRequest,
    SessionStopRequest,
    SessionUpdateRequest,
    StudySessionOut,
)
from app.utils.timezone import ensure_utc


PAUSE_MARKER = "__pause__"


class SessionService:
    def __init__(self, db: Session, user: User) -> None:
        self.db = db
        self.user = user

    def _get_owned_session(self, session_id: UUID) -> StudySession:
        sess = self.db.scalar(
            select(StudySession).where(
                StudySession.id == session_id,
                StudySession.user_id == self.user.id,
            )
        )
        if not sess:
            raise AppError("SESSION_NOT_FOUND", "Study session not found.", status.HTTP_404_NOT_FOUND)
        return sess

    def _validate_links(
        self,
        subject_id: UUID | None = None,
        topic_id: UUID | None = None,
        skill_id: UUID | None = None,
        project_id: UUID | None = None,
        task_id: UUID | None = None,
    ) -> None:
        ensure_owned_entity(self.db, Subject, subject_id, self.user.id, "SUBJECT_NOT_FOUND", "Selected subject not found.")
        ensure_owned_entity(self.db, Topic, topic_id, self.user.id, "TOPIC_NOT_FOUND", "Selected topic not found.")
        ensure_owned_entity(self.db, Skill, skill_id, self.user.id, "SKILL_NOT_FOUND", "Selected skill not found.")
        ensure_owned_entity(self.db, Project, project_id, self.user.id, "PROJECT_NOT_FOUND", "Selected project not found.")
        ensure_owned_entity(self.db, Task, task_id, self.user.id, "TASK_NOT_FOUND", "Selected task not found.")

    def _open_pause_marker(self, session_id: UUID) -> StudyInterruption | None:
        return self.db.scalar(
            select(StudyInterruption)
            .where(
                StudyInterruption.session_id == session_id,
                StudyInterruption.user_id == self.user.id,
                StudyInterruption.reason == PAUSE_MARKER,
                StudyInterruption.duration_seconds == 0,
            )
            .order_by(StudyInterruption.occurred_at.desc())
        )

    def _compute_elapsed(self, sess: StudySession, now: datetime | None = None) -> int:
        if sess.status in ("completed", "abandoned"):
            return max(0, sess.duration_seconds)
        ref = now or utc_now()
        started = ensure_utc(sess.started_at) or ref
        total_wall = max(0, int((ref - started).total_seconds()))
        paused = sess.paused_seconds
        if sess.status == "paused":
            marker = self._open_pause_marker(sess.id)
            if marker:
                occurred = ensure_utc(marker.occurred_at) or ref
                paused += max(0, int((ref - occurred).total_seconds()))
        return max(0, total_wall - paused)

    def _enrich(self, sessions: list[StudySession]) -> list[StudySessionOut]:
        if not sessions:
            return []
        subj_ids = {s.subject_id for s in sessions if s.subject_id}
        topic_ids = {s.topic_id for s in sessions if s.topic_id}
        sess_ids = [s.id for s in sessions]

        subjects = {}
        if subj_ids:
            for subj in self.db.scalars(
                select(Subject).where(Subject.id.in_(subj_ids), Subject.user_id == self.user.id)
            ).all():
                subjects[subj.id] = subj

        topics = {}
        if topic_ids:
            for tp in self.db.scalars(
                select(Topic).where(Topic.id.in_(topic_ids), Topic.user_id == self.user.id)
            ).all():
                topics[tp.id] = tp

        intr_counts = dict(
            self.db.execute(
                select(StudyInterruption.session_id, func.count(StudyInterruption.id))
                .where(
                    StudyInterruption.session_id.in_(sess_ids),
                    StudyInterruption.user_id == self.user.id,
                    StudyInterruption.reason != PAUSE_MARKER,
                )
                .group_by(StudyInterruption.session_id)
            ).all()
        )

        now = utc_now()
        result: list[StudySessionOut] = []
        for s in sessions:
            out = StudySessionOut.model_validate(s)
            if s.subject_id and s.subject_id in subjects:
                out.subject_name = subjects[s.subject_id].name
                out.subject_color = subjects[s.subject_id].color
            if s.topic_id and s.topic_id in topics:
                out.topic_name = topics[s.topic_id].name
            out.elapsed_seconds = self._compute_elapsed(s, now)
            out.interruption_count = int(intr_counts.get(s.id, 0))
            result.append(out)
        return result

    def _credit_linked_entities(self, sess: StudySession, delta_minutes: int) -> None:
        if delta_minutes <= 0:
            return
        if sess.topic_id:
            topic = self.db.scalar(
                select(Topic).where(Topic.id == sess.topic_id, Topic.user_id == self.user.id)
            )
            if topic:
                topic.time_invested_minutes = max(0, topic.time_invested_minutes + delta_minutes)
        if sess.task_id:
            task = self.db.scalar(
                select(Task).where(Task.id == sess.task_id, Task.user_id == self.user.id)
            )
            if task:
                task.actual_minutes = max(0, task.actual_minutes + delta_minutes)

    def get_active_session(self) -> StudySessionOut | None:
        sess = self.db.scalar(
            select(StudySession)
            .where(
                StudySession.user_id == self.user.id,
                StudySession.status.in_(("running", "paused")),
            )
            .order_by(StudySession.started_at.desc())
        )
        return self._enrich([sess])[0] if sess else None

    def start_session(self, payload: SessionStartRequest) -> StudySessionOut:
        # Idempotency check via client_token
        if payload.client_token:
            existing_tok = self.db.scalar(
                select(StudySession).where(
                    StudySession.user_id == self.user.id,
                    StudySession.client_token == payload.client_token,
                )
            )
            if existing_tok:
                return self._enrich([existing_tok])[0]

        # Return existing active session instead of duplicating
        active = self.db.scalar(
            select(StudySession).where(
                StudySession.user_id == self.user.id,
                StudySession.status.in_(("running", "paused")),
            )
        )
        if active:
            raise AppError(
                code="SESSION_ALREADY_ACTIVE",
                message="A study session is already active. Pause or stop it before starting a new one.",
                status_code=status.HTTP_409_CONFLICT,
                details={"active_session_id": str(active.id)},
            )

        self._validate_links(payload.subject_id, payload.topic_id, payload.skill_id, payload.project_id, payload.task_id)
        sess = StudySession(
            user_id=self.user.id,
            subject_id=payload.subject_id,
            topic_id=payload.topic_id,
            skill_id=payload.skill_id,
            project_id=payload.project_id,
            task_id=payload.task_id,
            session_type=payload.session_type,
            status="running",
            started_at=utc_now(),
            paused_seconds=0,
            duration_seconds=0,
            description=payload.description.strip() if payload.description else None,
            client_token=payload.client_token,
        )
        self.db.add(sess)
        self.db.commit()
        self.db.refresh(sess)
        return self._enrich([sess])[0]

    def pause_session(self, session_id: UUID) -> StudySessionOut:
        sess = self._get_owned_session(session_id)
        if sess.status != "running":
            return self._enrich([sess])[0]
        now = utc_now()
        sess.status = "paused"
        marker = StudyInterruption(
            user_id=self.user.id,
            session_id=sess.id,
            reason=PAUSE_MARKER,
            occurred_at=now,
            duration_seconds=0,
        )
        self.db.add(marker)
        self.db.commit()
        self.db.refresh(sess)
        return self._enrich([sess])[0]

    def resume_session(self, session_id: UUID) -> StudySessionOut:
        sess = self._get_owned_session(session_id)
        if sess.status != "paused":
            return self._enrich([sess])[0]
        now = utc_now()
        marker = self._open_pause_marker(sess.id)
        if marker:
            occurred = ensure_utc(marker.occurred_at) or now
            delta = max(0, int((now - occurred).total_seconds()))
            marker.duration_seconds = delta
            sess.paused_seconds += delta
        sess.status = "running"
        self.db.commit()
        self.db.refresh(sess)
        return self._enrich([sess])[0]

    def stop_session(self, session_id: UUID, payload: SessionStopRequest) -> StudySessionOut:
        sess = self._get_owned_session(session_id)
        if sess.status in ("completed", "abandoned"):
            return self._enrich([sess])[0]

        now = utc_now()
        if sess.status == "paused":
            marker = self._open_pause_marker(sess.id)
            if marker:
                occurred = ensure_utc(marker.occurred_at) or now
                delta = max(0, int((now - occurred).total_seconds()))
                marker.duration_seconds = delta
                sess.paused_seconds += delta

        started = ensure_utc(sess.started_at) or now
        sess.ended_at = now
        sess.duration_seconds = max(0, int((now - started).total_seconds()) - sess.paused_seconds)
        sess.status = "abandoned" if payload.abandoned else "completed"
        if payload.description is not None:
            sess.description = payload.description.strip() or None

        if sess.status == "completed" and sess.session_type not in ("short_break", "long_break"):
            self._credit_linked_entities(sess, sess.duration_seconds // 60)

        self.db.commit()
        self.db.refresh(sess)
        return self._enrich([sess])[0]

    def add_manual_session(self, payload: SessionManualCreate) -> StudySessionOut:
        self._validate_links(payload.subject_id, payload.topic_id, payload.skill_id, payload.project_id, payload.task_id)
        started = ensure_utc(payload.started_at) or utc_now()
        duration_sec = payload.duration_minutes * 60
        sess = StudySession(
            user_id=self.user.id,
            subject_id=payload.subject_id,
            topic_id=payload.topic_id,
            skill_id=payload.skill_id,
            project_id=payload.project_id,
            task_id=payload.task_id,
            session_type="manual",
            status="completed",
            started_at=started,
            ended_at=started + timedelta(seconds=duration_sec),
            paused_seconds=0,
            duration_seconds=duration_sec,
            description=payload.description.strip() if payload.description else None,
        )
        self.db.add(sess)
        self._credit_linked_entities(sess, payload.duration_minutes)
        self.db.commit()
        self.db.refresh(sess)
        return self._enrich([sess])[0]

    def log_interruption(self, session_id: UUID, payload: InterruptionCreate) -> InterruptionOut:
        sess = self._get_owned_session(session_id)
        intr = StudyInterruption(
            user_id=self.user.id,
            session_id=sess.id,
            reason=payload.reason.strip(),
            occurred_at=utc_now(),
            duration_seconds=payload.duration_seconds,
        )
        self.db.add(intr)
        self.db.commit()
        self.db.refresh(intr)
        return InterruptionOut.model_validate(intr)

    def list_sessions(self, limit: int = 50, subject_id: UUID | None = None) -> list[StudySessionOut]:
        stmt = select(StudySession).where(
            StudySession.user_id == self.user.id,
            StudySession.status.in_(("completed", "abandoned")),
        )
        if subject_id is not None:
            stmt = stmt.where(StudySession.subject_id == subject_id)
        stmt = stmt.order_by(StudySession.started_at.desc()).limit(limit)
        return self._enrich(list(self.db.scalars(stmt).all()))

    def update_session(self, session_id: UUID, payload: SessionUpdateRequest) -> StudySessionOut:
        sess = self._get_owned_session(session_id)
        data = payload.model_dump(exclude_unset=True)
        self._validate_links(data.get("subject_id"), data.get("topic_id"))
        if "subject_id" in data:
            sess.subject_id = data["subject_id"]
        if "topic_id" in data:
            sess.topic_id = data["topic_id"]
        if "description" in data:
            sess.description = data["description"].strip() if data["description"] else None
        if "duration_minutes" in data and data["duration_minutes"] is not None:
            sess.duration_seconds = int(data["duration_minutes"]) * 60
            started = ensure_utc(sess.started_at)
            if started:
                sess.ended_at = started + timedelta(seconds=sess.duration_seconds)
        self.db.commit()
        self.db.refresh(sess)
        return self._enrich([sess])[0]

    def delete_session(self, session_id: UUID) -> None:
        sess = self._get_owned_session(session_id)
        self.db.delete(sess)
        self.db.commit()
