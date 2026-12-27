from datetime import timedelta
from uuid import UUID

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.core.exceptions import AppError
from app.core.security import utc_now
from app.models.academics import RevisionSchedule, Subject, Topic
from app.models.auth import User
from app.models.growth import ProjectMilestone
from app.models.sessions import StudySession
from app.models.strategy import CalendarEvent, Goal, GoalMilestone, Notification
from app.models.tasks import Task
from app.schemas.productivity import (
    CalendarEventCreate,
    CalendarEventUpdate,
    GoalCreate,
    GoalMilestoneCreate,
    GoalMilestoneOut,
    GoalOut,
    GoalUpdate,
    NotificationListOut,
    NotificationOut,
    RevisionCompleteRequest,
    RevisionOut,
    RevisionScheduleCreate,
    UnifiedCalendarItem,
)
from app.utils.timezone import local_now


class ProductivityService:
    def __init__(self, db: Session, user: User) -> None:
        self.db = db
        self.user = user
        self.tz_name = user.preferences.timezone if user.preferences else "Asia/Kolkata"

    # ===================== GOALS =====================
    def _get_goal(self, goal_id: UUID) -> Goal:
        g = self.db.scalar(
            select(Goal).where(
                Goal.id == goal_id,
                Goal.user_id == self.user.id,
                Goal.deleted_at.is_(None),
            )
        )
        if not g:
            raise AppError("GOAL_NOT_FOUND", "Goal not found.", 404)
        return g

    def _hydrate_goal(self, g: Goal) -> GoalOut:
        milestones = list(
            self.db.scalars(
                select(GoalMilestone)
                .where(GoalMilestone.goal_id == g.id, GoalMilestone.user_id == self.user.id)
                .order_by(GoalMilestone.created_at.asc())
            ).all()
        )
        pct = (
            min(100.0, round((g.current_value / g.target_value) * 100.0, 1))
            if g.target_value > 0
            else 0.0
        )
        return GoalOut(
            id=g.id,
            title=g.title,
            description=g.description,
            category=g.category,
            start_date=g.start_date,
            deadline=g.deadline,
            target_value=g.target_value,
            current_value=g.current_value,
            unit=g.unit,
            status=g.status,
            progress_pct=pct,
            milestones=[GoalMilestoneOut.model_validate(m) for m in milestones],
            created_at=g.created_at,
        )

    def list_goals(self, category: str | None = None) -> list[GoalOut]:
        stmt = select(Goal).where(Goal.user_id == self.user.id, Goal.deleted_at.is_(None))
        if category and category != "all":
            stmt = stmt.where(Goal.category == category)
        stmt = stmt.order_by(Goal.status.asc(), Goal.deadline.asc().nulls_last(), Goal.created_at.desc())
        return [self._hydrate_goal(g) for g in self.db.scalars(stmt).all()]

    def create_goal(self, payload: GoalCreate) -> GoalOut:
        g = Goal(
            user_id=self.user.id,
            title=payload.title.strip(),
            description=payload.description.strip() if payload.description else None,
            category=payload.category,
            start_date=payload.start_date or local_now(self.tz_name).date(),
            deadline=payload.deadline,
            target_value=payload.target_value,
            current_value=payload.current_value,
            unit=payload.unit.strip() or "items",
            status=payload.status,
        )
        self.db.add(g)
        self.db.commit()
        self.db.refresh(g)
        return self._hydrate_goal(g)

    def update_goal(self, goal_id: UUID, payload: GoalUpdate) -> GoalOut:
        g = self._get_goal(goal_id)
        data = payload.model_dump(exclude_unset=True)
        for field, value in data.items():
            setattr(g, field, value.strip() if isinstance(value, str) else value)
        if g.current_value >= g.target_value and g.status == "active":
            g.status = "completed"
        self.db.commit()
        self.db.refresh(g)
        return self._hydrate_goal(g)

    def delete_goal(self, goal_id: UUID) -> None:
        g = self._get_goal(goal_id)
        g.deleted_at = utc_now()
        self.db.commit()

    def add_goal_milestone(self, goal_id: UUID, payload: GoalMilestoneCreate) -> GoalOut:
        g = self._get_goal(goal_id)
        self.db.add(
            GoalMilestone(
                user_id=self.user.id,
                goal_id=g.id,
                title=payload.title.strip(),
                is_completed=False,
            )
        )
        self.db.commit()
        return self._hydrate_goal(g)

    def toggle_goal_milestone(self, milestone_id: UUID) -> GoalOut:
        m = self.db.scalar(
            select(GoalMilestone).where(
                GoalMilestone.id == milestone_id,
                GoalMilestone.user_id == self.user.id,
            )
        )
        if not m:
            raise AppError("MILESTONE_NOT_FOUND", "Goal milestone not found.", 404)
        m.is_completed = not m.is_completed
        m.completed_at = utc_now() if m.is_completed else None
        self.db.commit()
        return self._hydrate_goal(self._get_goal(m.goal_id))

    # ===================== CALENDAR =====================
    def list_unified_calendar(self) -> list[UnifiedCalendarItem]:
        items: list[UnifiedCalendarItem] = []

        color_map = {
            "study": "#4F46E5",
            "exam": "#EF4444",
            "revision": "#F59E0B",
            "deadline": "#EC4899",
            "milestone": "#8B5CF6",
            "personal": "#0EA5E9",
        }

        for ev in self.db.scalars(
            select(CalendarEvent).where(CalendarEvent.user_id == self.user.id)
        ).all():
            items.append(
                UnifiedCalendarItem(
                    id=f"event-{ev.id}",
                    source="event",
                    source_id=ev.id,
                    title=ev.title,
                    start=ev.start_at.isoformat(),
                    end=ev.end_at.isoformat() if ev.end_at else None,
                    all_day=ev.all_day,
                    color=color_map.get(ev.event_type, "#4F46E5"),
                    description=ev.description,
                    editable=True,
                )
            )

        for t in self.db.scalars(
            select(Task).where(
                Task.user_id == self.user.id,
                Task.deleted_at.is_(None),
                Task.due_at.is_not(None),
                Task.status.in_(("pending", "in_progress")),
            )
        ).all():
            items.append(
                UnifiedCalendarItem(
                    id=f"task-{t.id}",
                    source="task",
                    source_id=t.id,
                    title=f"Task: {t.title}",
                    start=t.due_at.isoformat(),
                    all_day=False,
                    color="#F97316" if t.priority == "high" else "#6366F1",
                    description=t.description,
                )
            )

        for s in self.db.scalars(
            select(Subject).where(
                Subject.user_id == self.user.id,
                Subject.deleted_at.is_(None),
                Subject.exam_date.is_not(None),
            )
        ).all():
            items.append(
                UnifiedCalendarItem(
                    id=f"exam-{s.id}",
                    source="exam",
                    source_id=s.id,
                    title=f"Exam: {s.name}",
                    start=s.exam_date.isoformat(),
                    all_day=True,
                    color="#EF4444",
                    description=s.code,
                )
            )

        for sess in self.db.scalars(
            select(StudySession)
            .where(StudySession.user_id == self.user.id, StudySession.status == "completed")
            .order_by(StudySession.started_at.desc())
            .limit(120)
        ).all():
            items.append(
                UnifiedCalendarItem(
                    id=f"session-{sess.id}",
                    source="session",
                    source_id=sess.id,
                    title=f"Study: {sess.description or sess.session_type.title()}",
                    start=sess.started_at.isoformat(),
                    end=sess.ended_at.isoformat() if sess.ended_at else None,
                    all_day=False,
                    color="#10B981",
                )
            )

        for g in self.db.scalars(
            select(Goal).where(
                Goal.user_id == self.user.id,
                Goal.deleted_at.is_(None),
                Goal.deadline.is_not(None),
                Goal.status == "active",
            )
        ).all():
            items.append(
                UnifiedCalendarItem(
                    id=f"goal-{g.id}",
                    source="goal",
                    source_id=g.id,
                    title=f"Goal: {g.title}",
                    start=g.deadline.isoformat(),
                    all_day=True,
                    color="#0EA5E9",
                )
            )

        topics_map = {
            tp.id: tp.name
            for tp in self.db.scalars(
                select(Topic).where(Topic.user_id == self.user.id, Topic.deleted_at.is_(None))
            ).all()
        }
        for rev in self.db.scalars(
            select(RevisionSchedule).where(
                RevisionSchedule.user_id == self.user.id,
                RevisionSchedule.status == "due",
            )
        ).all():
            items.append(
                UnifiedCalendarItem(
                    id=f"rev-{rev.id}",
                    source="revision",
                    source_id=rev.id,
                    title=f"Revise: {topics_map.get(rev.topic_id, 'Topic')}",
                    start=rev.due_date.isoformat(),
                    all_day=True,
                    color="#F59E0B",
                )
            )

        for pm in self.db.scalars(
            select(ProjectMilestone).where(
                ProjectMilestone.user_id == self.user.id,
                ProjectMilestone.due_date.is_not(None),
                ProjectMilestone.completed_at.is_(None),
            )
        ).all():
            items.append(
                UnifiedCalendarItem(
                    id=f"pm-{pm.id}",
                    source="milestone",
                    source_id=pm.id,
                    title=f"Milestone: {pm.title}",
                    start=pm.due_date.isoformat(),
                    all_day=True,
                    color="#8B5CF6",
                )
            )

        return items

    def create_event(self, payload: CalendarEventCreate) -> UnifiedCalendarItem:
        ev = CalendarEvent(
            user_id=self.user.id,
            title=payload.title.strip(),
            description=payload.description.strip() if payload.description else None,
            event_type=payload.event_type,
            start_at=payload.start_at,
            end_at=payload.end_at,
            all_day=payload.all_day,
            recurrence_rule=payload.recurrence_rule,
        )
        self.db.add(ev)
        self.db.commit()
        self.db.refresh(ev)
        return UnifiedCalendarItem(
            id=f"event-{ev.id}",
            source="event",
            source_id=ev.id,
            title=ev.title,
            start=ev.start_at.isoformat(),
            end=ev.end_at.isoformat() if ev.end_at else None,
            all_day=ev.all_day,
            color="#4F46E5",
            description=ev.description,
            editable=True,
        )

    def update_event(self, event_id: UUID, payload: CalendarEventUpdate) -> UnifiedCalendarItem:
        ev = self.db.scalar(
            select(CalendarEvent).where(
                CalendarEvent.id == event_id,
                CalendarEvent.user_id == self.user.id,
            )
        )
        if not ev:
            raise AppError("EVENT_NOT_FOUND", "Calendar event not found.", 404)
        for field, value in payload.model_dump(exclude_unset=True).items():
            setattr(ev, field, value.strip() if isinstance(value, str) else value)
        self.db.commit()
        self.db.refresh(ev)
        return UnifiedCalendarItem(
            id=f"event-{ev.id}",
            source="event",
            source_id=ev.id,
            title=ev.title,
            start=ev.start_at.isoformat(),
            end=ev.end_at.isoformat() if ev.end_at else None,
            all_day=ev.all_day,
            color="#4F46E5",
            description=ev.description,
            editable=True,
        )

    def delete_event(self, event_id: UUID) -> None:
        ev = self.db.scalar(
            select(CalendarEvent).where(
                CalendarEvent.id == event_id,
                CalendarEvent.user_id == self.user.id,
            )
        )
        if not ev:
            raise AppError("EVENT_NOT_FOUND", "Calendar event not found.", 404)
        self.db.delete(ev)
        self.db.commit()

    # ===================== SPACED REPETITION =====================
    def schedule_revisions(self, topic_id: UUID, payload: RevisionScheduleCreate) -> list[RevisionOut]:
        topic = self.db.scalar(
            select(Topic).where(
                Topic.id == topic_id,
                Topic.user_id == self.user.id,
                Topic.deleted_at.is_(None),
            )
        )
        if not topic:
            raise AppError("TOPIC_NOT_FOUND", "Topic not found.", 404)

        today = local_now(self.tz_name).date()
        created: list[RevisionSchedule] = []
        for days in sorted(set(d for d in payload.intervals_days if 1 <= d <= 365)):
            rev = RevisionSchedule(
                user_id=self.user.id,
                topic_id=topic.id,
                interval_days=days,
                due_date=today + timedelta(days=days),
                status="due",
            )
            self.db.add(rev)
            created.append(rev)
        self.db.commit()
        return self.list_revisions()

    def list_revisions(self) -> list[RevisionOut]:
        today = local_now(self.tz_name).date()
        subjects = {
            s.id: s
            for s in self.db.scalars(
                select(Subject).where(Subject.user_id == self.user.id, Subject.deleted_at.is_(None))
            ).all()
        }
        topics = {
            t.id: t
            for t in self.db.scalars(
                select(Topic).where(Topic.user_id == self.user.id, Topic.deleted_at.is_(None))
            ).all()
        }
        rows = list(
            self.db.scalars(
                select(RevisionSchedule)
                .where(RevisionSchedule.user_id == self.user.id)
                .order_by(RevisionSchedule.status.asc(), RevisionSchedule.due_date.asc())
            ).all()
        )
        result: list[RevisionOut] = []
        for r in rows:
            t = topics.get(r.topic_id)
            if not t:
                continue
            subj = subjects.get(t.subject_id)
            result.append(
                RevisionOut(
                    id=r.id,
                    topic_id=r.topic_id,
                    topic_name=t.name,
                    subject_name=subj.name if subj else None,
                    subject_color=subj.color if subj else None,
                    interval_days=r.interval_days,
                    due_date=r.due_date,
                    completed_at=r.completed_at,
                    confidence_level=r.confidence_level,
                    status=r.status,
                    is_overdue=r.status == "due" and r.due_date < today,
                )
            )
        return result

    def complete_revision(self, revision_id: UUID, payload: RevisionCompleteRequest) -> RevisionOut:
        r = self.db.scalar(
            select(RevisionSchedule).where(
                RevisionSchedule.id == revision_id,
                RevisionSchedule.user_id == self.user.id,
            )
        )
        if not r:
            raise AppError("REVISION_NOT_FOUND", "Revision entry not found.", 404)
        r.status = "completed"
        r.completed_at = utc_now()
        r.confidence_level = payload.confidence_level
        topic = self.db.scalar(
            select(Topic).where(Topic.id == r.topic_id, Topic.user_id == self.user.id)
        )
        if topic:
            topic.revision_count += 1
        self.db.commit()
        return next(item for item in self.list_revisions() if item.id == r.id)

    # ===================== NOTIFICATIONS =====================
    def list_notifications(self) -> NotificationListOut:
        items = list(
            self.db.scalars(
                select(Notification)
                .where(Notification.user_id == self.user.id)
                .order_by(Notification.created_at.desc())
                .limit(30)
            ).all()
        )
        unread = sum(1 for n in items if n.read_at is None)
        return NotificationListOut(
            unread_count=unread,
            items=[NotificationOut.model_validate(n) for n in items],
        )

    def mark_notification_read(self, notification_id: UUID) -> None:
        n = self.db.scalar(
            select(Notification).where(
                Notification.id == notification_id,
                Notification.user_id == self.user.id,
            )
        )
        if n and n.read_at is None:
            n.read_at = utc_now()
            self.db.commit()

    def mark_all_read(self) -> None:
        self.db.execute(
            update(Notification)
            .where(Notification.user_id == self.user.id, Notification.read_at.is_(None))
            .values(read_at=utc_now())
        )
        self.db.commit()
