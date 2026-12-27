from uuid import UUID

from fastapi import status
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app.core.exceptions import AppError
from app.core.security import utc_now
from app.models.academics import AcademicYear, Semester, Subject, Topic, Unit
from app.models.auth import User
from app.schemas.academics import (
    AcademicYearCreate,
    SemesterCreate,
    SemesterOut,
    SemesterUpdate,
    SubjectCreate,
    SubjectDetailOut,
    SubjectSummaryOut,
    SubjectUpdate,
    TopicCreate,
    TopicOut,
    TopicUpdate,
    UnitCreate,
    UnitOut,
    UnitUpdate,
)


class AcademicsService:
    def __init__(self, db: Session, user: User) -> None:
        self.db = db
        self.user = user

    # --- Academic Years ---
    def list_academic_years(self) -> list[AcademicYear]:
        return list(
            self.db.scalars(
                select(AcademicYear)
                .where(AcademicYear.user_id == self.user.id)
                .order_by(AcademicYear.is_current.desc(), AcademicYear.created_at.desc())
            ).all()
        )

    def create_academic_year(self, payload: AcademicYearCreate) -> AcademicYear:
        if payload.is_current:
            self.db.execute(
                update(AcademicYear)
                .where(AcademicYear.user_id == self.user.id)
                .values(is_current=False)
            )
        year = AcademicYear(user_id=self.user.id, **payload.model_dump())
        self.db.add(year)
        self.db.commit()
        self.db.refresh(year)
        return year

    # --- Semesters ---
    def list_semesters(self) -> list[SemesterOut]:
        semesters = list(
            self.db.scalars(
                select(Semester)
                .where(Semester.user_id == self.user.id)
                .order_by(Semester.is_current.desc(), Semester.number.asc().nulls_last(), Semester.created_at.desc())
            ).all()
        )
        counts = dict(
            self.db.execute(
                select(Subject.semester_id, func.count(Subject.id))
                .where(Subject.user_id == self.user.id, Subject.deleted_at.is_(None))
                .group_by(Subject.semester_id)
            ).all()
        )
        result: list[SemesterOut] = []
        for sem in semesters:
            out = SemesterOut.model_validate(sem)
            out.subject_count = int(counts.get(sem.id, 0))
            result.append(out)
        return result

    def _get_semester(self, semester_id: UUID) -> Semester:
        sem = self.db.scalar(
            select(Semester).where(Semester.id == semester_id, Semester.user_id == self.user.id)
        )
        if not sem:
            raise AppError("SEMESTER_NOT_FOUND", "Semester not found.", status.HTTP_404_NOT_FOUND)
        return sem

    def create_semester(self, payload: SemesterCreate) -> SemesterOut:
        if payload.is_current:
            self.db.execute(
                update(Semester).where(Semester.user_id == self.user.id).values(is_current=False)
            )
        sem = Semester(user_id=self.user.id, **payload.model_dump())
        self.db.add(sem)
        self.db.commit()
        self.db.refresh(sem)
        out = SemesterOut.model_validate(sem)
        out.subject_count = 0
        return out

    def update_semester(self, semester_id: UUID, payload: SemesterUpdate) -> SemesterOut:
        sem = self._get_semester(semester_id)
        data = payload.model_dump(exclude_unset=True)
        if data.get("is_current"):
            self.db.execute(
                update(Semester)
                .where(Semester.user_id == self.user.id, Semester.id != sem.id)
                .values(is_current=False)
            )
        for field, value in data.items():
            setattr(sem, field, value)
        self.db.commit()
        self.db.refresh(sem)
        count = int(
            self.db.scalar(
                select(func.count(Subject.id)).where(
                    Subject.user_id == self.user.id,
                    Subject.semester_id == sem.id,
                    Subject.deleted_at.is_(None),
                )
            )
            or 0
        )
        out = SemesterOut.model_validate(sem)
        out.subject_count = count
        return out

    def delete_semester(self, semester_id: UUID) -> None:
        sem = self._get_semester(semester_id)
        self.db.delete(sem)
        self.db.commit()

    # --- Subjects ---
    def _get_subject(self, subject_id: UUID) -> Subject:
        subj = self.db.scalar(
            select(Subject).where(
                Subject.id == subject_id,
                Subject.user_id == self.user.id,
                Subject.deleted_at.is_(None),
            )
        )
        if not subj:
            raise AppError("SUBJECT_NOT_FOUND", "Subject not found.", status.HTTP_404_NOT_FOUND)
        return subj

    def _compute_subject_summary(
        self,
        subj: Subject,
        semester_name: str | None,
        unit_count: int,
        topics: list[Topic],
    ) -> SubjectSummaryOut:
        total = len(topics)
        completed = sum(1 for t in topics if t.status == "completed")
        learning = sum(1 for t in topics if t.status == "learning")
        needs_rev = sum(1 for t in topics if t.status == "needs_revision")
        time_mins = sum(t.time_invested_minutes for t in topics)
        pct = round((completed / total) * 100.0, 1) if total > 0 else 0.0

        return SubjectSummaryOut(
            id=subj.id,
            semester_id=subj.semester_id,
            semester_name=semester_name,
            name=subj.name,
            code=subj.code,
            description=subj.description,
            color=subj.color,
            total_units=subj.total_units,
            unit_count=unit_count,
            exam_date=subj.exam_date,
            resources=subj.resources or [],
            total_topics=total,
            completed_topics=completed,
            learning_topics=learning,
            needs_revision_topics=needs_rev,
            time_invested_minutes=time_mins,
            syllabus_completion_pct=pct,
            created_at=subj.created_at,
            updated_at=subj.updated_at,
        )

    def list_subjects(self, semester_id: UUID | None = None) -> list[SubjectSummaryOut]:
        stmt = select(Subject).where(Subject.user_id == self.user.id, Subject.deleted_at.is_(None))
        if semester_id is not None:
            stmt = stmt.where(Subject.semester_id == semester_id)
        stmt = stmt.order_by(Subject.created_at.desc())
        subjects = list(self.db.scalars(stmt).all())
        if not subjects:
            return []

        sem_map = {
            s.id: s.name
            for s in self.db.scalars(select(Semester).where(Semester.user_id == self.user.id)).all()
        }
        subj_ids = [s.id for s in subjects]
        unit_counts = dict(
            self.db.execute(
                select(Unit.subject_id, func.count(Unit.id))
                .where(Unit.user_id == self.user.id, Unit.subject_id.in_(subj_ids))
                .group_by(Unit.subject_id)
            ).all()
        )
        topics_by_subj: dict[UUID, list[Topic]] = {sid: [] for sid in subj_ids}
        for topic in self.db.scalars(
            select(Topic).where(
                Topic.user_id == self.user.id,
                Topic.deleted_at.is_(None),
                Topic.subject_id.in_(subj_ids),
            )
        ).all():
            topics_by_subj[topic.subject_id].append(topic)

        return [
            self._compute_subject_summary(
                subj,
                sem_map.get(subj.semester_id) if subj.semester_id else None,
                int(unit_counts.get(subj.id, 0)),
                topics_by_subj.get(subj.id, []),
            )
            for subj in subjects
        ]

    def get_subject_detail(self, subject_id: UUID) -> SubjectDetailOut:
        subj = self._get_subject(subject_id)
        sem_name = None
        if subj.semester_id:
            sem = self.db.scalar(
                select(Semester).where(Semester.id == subj.semester_id, Semester.user_id == self.user.id)
            )
            sem_name = sem.name if sem else None

        units = list(
            self.db.scalars(
                select(Unit)
                .where(Unit.user_id == self.user.id, Unit.subject_id == subj.id)
                .order_by(Unit.position.asc(), Unit.created_at.asc())
            ).all()
        )
        topics = list(
            self.db.scalars(
                select(Topic)
                .where(
                    Topic.user_id == self.user.id,
                    Topic.subject_id == subj.id,
                    Topic.deleted_at.is_(None),
                )
                .order_by(Topic.position.asc(), Topic.created_at.asc())
            ).all()
        )

        topics_by_unit: dict[UUID, list[TopicOut]] = {u.id: [] for u in units}
        unassigned: list[TopicOut] = []
        for t in topics:
            t_out = TopicOut.model_validate(t)
            if t.unit_id and t.unit_id in topics_by_unit:
                topics_by_unit[t.unit_id].append(t_out)
            else:
                unassigned.append(t_out)

        unit_outs: list[UnitOut] = []
        for u in units:
            u_topics = topics_by_unit[u.id]
            u_total = len(u_topics)
            u_done = sum(1 for t in u_topics if t.status == "completed")
            unit_outs.append(
                UnitOut(
                    id=u.id,
                    subject_id=u.subject_id,
                    title=u.title,
                    description=u.description,
                    position=u.position,
                    topics=u_topics,
                    completed_topics=u_done,
                    total_topics=u_total,
                    completion_pct=round((u_done / u_total) * 100.0, 1) if u_total > 0 else 0.0,
                )
            )

        summary = self._compute_subject_summary(subj, sem_name, len(units), topics)
        return SubjectDetailOut(
            **summary.model_dump(),
            units=unit_outs,
            unassigned_topics=unassigned,
        )

    def create_subject(self, payload: SubjectCreate) -> SubjectDetailOut:
        if payload.semester_id is not None:
            self._get_semester(payload.semester_id)
        subj = Subject(
            user_id=self.user.id,
            name=payload.name.strip(),
            code=payload.code.strip() if payload.code else None,
            semester_id=payload.semester_id,
            description=payload.description.strip() if payload.description else None,
            color=payload.color,
            total_units=payload.total_units,
            exam_date=payload.exam_date,
            resources=payload.resources,
        )
        self.db.add(subj)
        self.db.commit()
        return self.get_subject_detail(subj.id)

    def update_subject(self, subject_id: UUID, payload: SubjectUpdate) -> SubjectDetailOut:
        subj = self._get_subject(subject_id)
        data = payload.model_dump(exclude_unset=True)
        if data.get("semester_id") is not None:
            self._get_semester(data["semester_id"])
        for field, value in data.items():
            if field in ("name", "code", "description") and isinstance(value, str):
                value = value.strip() or (None if field != "name" else value.strip())
            setattr(subj, field, value)
        self.db.commit()
        return self.get_subject_detail(subj.id)

    def delete_subject(self, subject_id: UUID) -> None:
        subj = self._get_subject(subject_id)
        subj.deleted_at = utc_now()
        self.db.commit()

    # --- Units ---
    def _get_unit(self, unit_id: UUID) -> Unit:
        unit = self.db.scalar(
            select(Unit).where(Unit.id == unit_id, Unit.user_id == self.user.id)
        )
        if not unit:
            raise AppError("UNIT_NOT_FOUND", "Unit not found.", status.HTTP_404_NOT_FOUND)
        return unit

    def create_unit(self, subject_id: UUID, payload: UnitCreate) -> UnitOut:
        subj = self._get_subject(subject_id)
        max_pos = self.db.scalar(
            select(func.coalesce(func.max(Unit.position), -1)).where(
                Unit.user_id == self.user.id, Unit.subject_id == subj.id
            )
        )
        unit = Unit(
            user_id=self.user.id,
            subject_id=subj.id,
            title=payload.title.strip(),
            description=payload.description.strip() if payload.description else None,
            position=payload.position if payload.position is not None else int(max_pos or -1) + 1,
        )
        self.db.add(unit)
        self.db.commit()
        self.db.refresh(unit)
        return UnitOut(
            id=unit.id,
            subject_id=unit.subject_id,
            title=unit.title,
            description=unit.description,
            position=unit.position,
        )

    def update_unit(self, unit_id: UUID, payload: UnitUpdate) -> UnitOut:
        unit = self._get_unit(unit_id)
        for field, value in payload.model_dump(exclude_unset=True).items():
            setattr(unit, field, value.strip() if isinstance(value, str) else value)
        self.db.commit()
        self.db.refresh(unit)
        return UnitOut(
            id=unit.id,
            subject_id=unit.subject_id,
            title=unit.title,
            description=unit.description,
            position=unit.position,
        )

    def delete_unit(self, unit_id: UUID) -> None:
        unit = self._get_unit(unit_id)
        self.db.delete(unit)
        self.db.commit()

    # --- Topics ---
    def _get_topic(self, topic_id: UUID) -> Topic:
        topic = self.db.scalar(
            select(Topic).where(
                Topic.id == topic_id,
                Topic.user_id == self.user.id,
                Topic.deleted_at.is_(None),
            )
        )
        if not topic:
            raise AppError("TOPIC_NOT_FOUND", "Topic not found.", status.HTTP_404_NOT_FOUND)
        return topic

    def create_topic(self, subject_id: UUID, payload: TopicCreate) -> TopicOut:
        subj = self._get_subject(subject_id)
        if payload.unit_id is not None:
            unit = self._get_unit(payload.unit_id)
            if unit.subject_id != subj.id:
                raise AppError("UNIT_SUBJECT_MISMATCH", "Unit does not belong to this subject.", 400)

        max_pos = self.db.scalar(
            select(func.coalesce(func.max(Topic.position), -1)).where(
                Topic.user_id == self.user.id,
                Topic.subject_id == subj.id,
                Topic.deleted_at.is_(None),
            )
        )
        now = utc_now()
        topic = Topic(
            user_id=self.user.id,
            subject_id=subj.id,
            unit_id=payload.unit_id,
            parent_topic_id=payload.parent_topic_id,
            name=payload.name.strip(),
            description=payload.description.strip() if payload.description else None,
            status=payload.status,
            started_at=now if payload.status in ("learning", "completed") else None,
            completed_at=now if payload.status == "completed" else None,
            time_invested_minutes=payload.time_invested_minutes,
            notes=payload.notes,
            position=payload.position if payload.position is not None else int(max_pos or -1) + 1,
        )
        self.db.add(topic)
        self.db.commit()
        self.db.refresh(topic)
        return TopicOut.model_validate(topic)

    def update_topic(self, topic_id: UUID, payload: TopicUpdate) -> TopicOut:
        topic = self._get_topic(topic_id)
        data = payload.model_dump(exclude_unset=True)
        if data.get("unit_id") is not None:
            unit = self._get_unit(data["unit_id"])
            if unit.subject_id != topic.subject_id:
                raise AppError("UNIT_SUBJECT_MISMATCH", "Unit does not belong to this subject.", 400)

        for field, value in data.items():
            if field in ("name", "description") and isinstance(value, str):
                value = value.strip() or (None if field != "name" else value.strip())
            setattr(topic, field, value)

        if "status" in data:
            now = utc_now()
            if topic.status == "learning" and topic.started_at is None:
                topic.started_at = now
            if topic.status == "completed":
                if topic.started_at is None:
                    topic.started_at = now
                topic.completed_at = now
            elif topic.status != "completed":
                topic.completed_at = None

        self.db.commit()
        self.db.refresh(topic)
        return TopicOut.model_validate(topic)

    def delete_topic(self, topic_id: UUID) -> None:
        topic = self._get_topic(topic_id)
        topic.deleted_at = utc_now()
        self.db.commit()
