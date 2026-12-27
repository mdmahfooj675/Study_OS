import calendar
from collections import defaultdict
from datetime import date, timedelta
from uuid import UUID

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.models.academics import Subject, Topic
from app.models.auth import User
from app.models.growth import CodingProblem, Note, Project, Skill, SkillProgress
from app.models.sessions import StudySession
from app.models.strategy import DailyReview
from app.models.tasks import Task
from app.schemas.history import (
    DailyReviewOut,
    DailyReviewUpsert,
    HistoryDayResponse,
    HistoryMonthDay,
    HistoryMonthResponse,
    HistorySearchItem,
    HistorySessionItem,
    HistorySubjectTime,
    HistoryTaskItem,
    HistoryWeekResponse,
)
from app.utils.timezone import to_local_date


class HistoryService:
    def __init__(self, db: Session, user: User) -> None:
        self.db = db
        self.user = user
        self.tz_name = user.preferences.timezone if user.preferences else "Asia/Kolkata"

    def _subjects_map(self) -> dict[UUID, Subject]:
        return {
            s.id: s
            for s in self.db.scalars(
                select(Subject).where(Subject.user_id == self.user.id, Subject.deleted_at.is_(None))
            ).all()
        }

    def get_day(self, target_date: date) -> HistoryDayResponse:
        subjects = self._subjects_map()
        topics_map = {
            t.id: t
            for t in self.db.scalars(
                select(Topic).where(Topic.user_id == self.user.id, Topic.deleted_at.is_(None))
            ).all()
        }

        sessions_all = list(
            self.db.scalars(
                select(StudySession)
                .where(
                    StudySession.user_id == self.user.id,
                    StudySession.status == "completed",
                )
                .order_by(StudySession.started_at.asc())
            ).all()
        )
        day_sessions = [
            s for s in sessions_all if to_local_date(s.started_at, self.tz_name) == target_date
        ]

        subj_mins: dict[UUID | None, int] = defaultdict(int)
        session_items: list[HistorySessionItem] = []
        total_minutes = 0
        for s in day_sessions:
            mins = max(0, s.duration_seconds // 60)
            total_minutes += mins
            subj_mins[s.subject_id] += mins
            session_items.append(
                HistorySessionItem(
                    id=s.id,
                    session_type=s.session_type,
                    subject_name=subjects[s.subject_id].name if s.subject_id in subjects else None,
                    topic_name=topics_map[s.topic_id].name if s.topic_id in topics_map else None,
                    description=s.description,
                    started_at=s.started_at,
                    ended_at=s.ended_at,
                    duration_minutes=mins,
                )
            )

        subjects_studied = [
            HistorySubjectTime(
                subject_id=sid,
                name=subjects[sid].name if sid and sid in subjects else "General Study",
                color=subjects[sid].color if sid and sid in subjects else "#64748B",
                minutes=mins,
            )
            for sid, mins in sorted(subj_mins.items(), key=lambda x: x[1], reverse=True)
        ]

        topics_completed = [
            {
                "id": str(t.id),
                "name": t.name,
                "subject_name": subjects[t.subject_id].name if t.subject_id in subjects else None,
                "time_invested_minutes": t.time_invested_minutes,
            }
            for t in topics_map.values()
            if t.completed_at and to_local_date(t.completed_at, self.tz_name) == target_date
        ]

        all_tasks = list(
            self.db.scalars(
                select(Task).where(Task.user_id == self.user.id, Task.deleted_at.is_(None))
            ).all()
        )
        tasks_completed: list[HistoryTaskItem] = []
        tasks_pending: list[HistoryTaskItem] = []
        for task in all_tasks:
            subj_name = subjects[task.subject_id].name if task.subject_id in subjects else None
            if task.status == "completed" and task.completed_at:
                if to_local_date(task.completed_at, self.tz_name) == target_date:
                    tasks_completed.append(
                        HistoryTaskItem(
                            id=task.id,
                            title=task.title,
                            priority=task.priority,
                            status=task.status,
                            subject_name=subj_name,
                        )
                    )
            elif task.status in ("pending", "in_progress"):
                due_local = to_local_date(task.due_at, self.tz_name) if task.due_at else None
                if due_local == target_date or task.start_date == target_date:
                    tasks_pending.append(
                        HistoryTaskItem(
                            id=task.id,
                            title=task.title,
                            priority=task.priority,
                            status=task.status,
                            subject_name=subj_name,
                        )
                    )

        problems_solved = [
            {
                "id": str(p.id),
                "title": p.title,
                "platform": p.platform,
                "difficulty": p.difficulty,
                "topic": p.topic,
            }
            for p in self.db.scalars(
                select(CodingProblem).where(
                    CodingProblem.user_id == self.user.id,
                    CodingProblem.deleted_at.is_(None),
                    CodingProblem.solved_at.is_not(None),
                )
            ).all()
            if p.solved_at and to_local_date(p.solved_at, self.tz_name) == target_date
        ]

        skills_map = {
            sk.id: sk.name
            for sk in self.db.scalars(
                select(Skill).where(Skill.user_id == self.user.id, Skill.deleted_at.is_(None))
            ).all()
        }
        skills_practiced = [
            {
                "id": str(sp.id),
                "skill_name": skills_map.get(sp.skill_id, "Skill"),
                "minutes_practiced": sp.minutes_practiced,
                "summary": sp.summary,
            }
            for sp in self.db.scalars(
                select(SkillProgress).where(
                    SkillProgress.user_id == self.user.id,
                    SkillProgress.logged_date == target_date,
                )
            ).all()
        ]

        projects_updated = [
            {
                "id": str(pr.id),
                "name": pr.name,
                "status": pr.status,
                "completion_pct": pr.completion_pct,
            }
            for pr in self.db.scalars(
                select(Project).where(Project.user_id == self.user.id, Project.deleted_at.is_(None))
            ).all()
            if to_local_date(pr.updated_at, self.tz_name) == target_date
        ]

        notes_created = [
            {
                "id": str(n.id),
                "title": n.title,
                "category": n.category,
            }
            for n in self.db.scalars(
                select(Note).where(Note.user_id == self.user.id, Note.deleted_at.is_(None))
            ).all()
            if to_local_date(n.created_at, self.tz_name) == target_date
        ]

        review = self.db.scalar(
            select(DailyReview).where(
                DailyReview.user_id == self.user.id,
                DailyReview.review_date == target_date,
            )
        )
        review_out = (
            DailyReviewOut(
                review_date=review.review_date,
                reflection=review.reflection,
                mood_score=review.mood_score,
                focus_score=review.focus_score,
                updated_at=review.updated_at,
            )
            if review
            else None
        )

        return HistoryDayResponse(
            date=target_date,
            timezone=self.tz_name,
            total_study_minutes=total_minutes,
            subjects_studied=subjects_studied,
            sessions=session_items,
            topics_completed=topics_completed,
            tasks_completed=tasks_completed,
            tasks_pending=tasks_pending,
            problems_solved=problems_solved,
            skills_practiced=skills_practiced,
            projects_updated=projects_updated,
            notes_created=notes_created,
            review=review_out,
        )

    def upsert_daily_review(self, target_date: date, payload: DailyReviewUpsert) -> DailyReviewOut:
        review = self.db.scalar(
            select(DailyReview).where(
                DailyReview.user_id == self.user.id,
                DailyReview.review_date == target_date,
            )
        )
        if review is None:
            review = DailyReview(
                user_id=self.user.id,
                review_date=target_date,
                reflection=payload.reflection,
                mood_score=payload.mood_score,
                focus_score=payload.focus_score,
                summary_snapshot={},
            )
            self.db.add(review)
        else:
            review.reflection = payload.reflection
            review.mood_score = payload.mood_score
            review.focus_score = payload.focus_score
        self.db.commit()
        self.db.refresh(review)
        return DailyReviewOut(
            review_date=review.review_date,
            reflection=review.reflection,
            mood_score=review.mood_score,
            focus_score=review.focus_score,
            updated_at=review.updated_at,
        )

    def _aggregate_range(self, start_date: date, end_date: date) -> list[HistoryMonthDay]:
        mins_by_day: dict[date, int] = defaultdict(int)
        sess_by_day: dict[date, int] = defaultdict(int)
        tasks_by_day: dict[date, int] = defaultdict(int)
        probs_by_day: dict[date, int] = defaultdict(int)
        refl_days: set[date] = set()

        for s in self.db.scalars(
            select(StudySession).where(
                StudySession.user_id == self.user.id,
                StudySession.status == "completed",
            )
        ).all():
            d = to_local_date(s.started_at, self.tz_name)
            if start_date <= d <= end_date:
                mins_by_day[d] += max(0, s.duration_seconds // 60)
                sess_by_day[d] += 1

        for t in self.db.scalars(
            select(Task).where(
                Task.user_id == self.user.id,
                Task.deleted_at.is_(None),
                Task.status == "completed",
                Task.completed_at.is_not(None),
            )
        ).all():
            d = to_local_date(t.completed_at, self.tz_name)
            if start_date <= d <= end_date:
                tasks_by_day[d] += 1

        for p in self.db.scalars(
            select(CodingProblem).where(
                CodingProblem.user_id == self.user.id,
                CodingProblem.deleted_at.is_(None),
                CodingProblem.solved_at.is_not(None),
            )
        ).all():
            d = to_local_date(p.solved_at, self.tz_name)
            if start_date <= d <= end_date:
                probs_by_day[d] += 1

        for r in self.db.scalars(
            select(DailyReview).where(
                DailyReview.user_id == self.user.id,
                DailyReview.review_date >= start_date,
                DailyReview.review_date <= end_date,
            )
        ).all():
            if r.reflection and r.reflection.strip():
                refl_days.add(r.review_date)

        days: list[HistoryMonthDay] = []
        cursor = start_date
        while cursor <= end_date:
            days.append(
                HistoryMonthDay(
                    date=cursor,
                    study_minutes=mins_by_day.get(cursor, 0),
                    sessions_count=sess_by_day.get(cursor, 0),
                    tasks_completed=tasks_by_day.get(cursor, 0),
                    problems_solved=probs_by_day.get(cursor, 0),
                    has_reflection=cursor in refl_days,
                )
            )
            cursor += timedelta(days=1)
        return days

    def get_month(self, year: int, month: int) -> HistoryMonthResponse:
        _, last_day = calendar.monthrange(year, month)
        start = date(year, month, 1)
        end = date(year, month, last_day)
        days = self._aggregate_range(start, end)
        return HistoryMonthResponse(
            year=year,
            month=month,
            total_study_minutes=sum(d.study_minutes for d in days),
            total_sessions=sum(d.sessions_count for d in days),
            total_tasks_completed=sum(d.tasks_completed for d in days),
            total_problems_solved=sum(d.problems_solved for d in days),
            days=days,
        )

    def get_week(self, week_start: date) -> HistoryWeekResponse:
        week_end = week_start + timedelta(days=6)
        days = self._aggregate_range(week_start, week_end)
        return HistoryWeekResponse(
            week_start=week_start,
            week_end=week_end,
            total_study_minutes=sum(d.study_minutes for d in days),
            total_tasks_completed=sum(d.tasks_completed for d in days),
            total_problems_solved=sum(d.problems_solved for d in days),
            days=days,
        )

    def search(self, query: str) -> list[HistorySearchItem]:
        q = query.strip()
        if not q:
            return []
        like = f"%{q}%"
        items: list[HistorySearchItem] = []

        for s in self.db.scalars(
            select(StudySession)
            .where(
                StudySession.user_id == self.user.id,
                StudySession.status == "completed",
                StudySession.description.ilike(like),
            )
            .order_by(StudySession.started_at.desc())
            .limit(20)
        ).all():
            items.append(
                HistorySearchItem(
                    type="session",
                    date=to_local_date(s.started_at, self.tz_name),
                    title=s.description or "Study Session",
                    snippet=f"{s.duration_seconds // 60} min · {s.session_type}",
                )
            )

        for r in self.db.scalars(
            select(DailyReview)
            .where(
                DailyReview.user_id == self.user.id,
                DailyReview.reflection.ilike(like),
            )
            .order_by(DailyReview.review_date.desc())
            .limit(20)
        ).all():
            items.append(
                HistorySearchItem(
                    type="journal",
                    date=r.review_date,
                    title="Daily Learning Journal",
                    snippet=(r.reflection or "")[:160],
                )
            )

        for t in self.db.scalars(
            select(Task)
            .where(
                Task.user_id == self.user.id,
                Task.deleted_at.is_(None),
                or_(Task.title.ilike(like), Task.description.ilike(like)),
            )
            .order_by(Task.created_at.desc())
            .limit(20)
        ).all():
            d = (
                to_local_date(t.completed_at, self.tz_name)
                if t.completed_at
                else to_local_date(t.created_at, self.tz_name)
            )
            items.append(
                HistorySearchItem(
                    type="task",
                    date=d,
                    title=t.title,
                    snippet=t.status.replace("_", " ").title(),
                )
            )

        items.sort(key=lambda item: item.date, reverse=True)
        return items[:40]
