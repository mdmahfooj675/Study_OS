from datetime import date, datetime, time, timedelta, timezone
from uuid import UUID

from fastapi import status
from sqlalchemy import case, func, or_, select
from sqlalchemy.orm import Session

from app.core.exceptions import AppError
from app.core.security import utc_now
from app.models.academics import Subject, Topic
from app.models.auth import User
from app.models.tasks import Task
from app.schemas.task import (
    TaskBulkRequest,
    TaskCarryForwardRequest,
    TaskCreate,
    TaskListResponse,
    TaskOut,
    TaskReorderRequest,
    TaskUpdate,
)
from app.utils.timezone import local_now, safe_zoneinfo, to_local_date


class TaskService:
    def __init__(self, db: Session, user: User) -> None:
        self.db = db
        self.user = user
        self.tz_name = user.preferences.timezone if user.preferences else "Asia/Kolkata"

    def _get_owned_task(self, task_id: UUID) -> Task:
        task = self.db.scalar(
            select(Task).where(
                Task.id == task_id,
                Task.user_id == self.user.id,
                Task.deleted_at.is_(None),
            )
        )
        if task is None:
            raise AppError(
                code="TASK_NOT_FOUND",
                message="Task not found.",
                status_code=status.HTTP_404_NOT_FOUND,
            )
        return task

    def _validate_links(self, subject_id: UUID | None, topic_id: UUID | None) -> None:
        if subject_id is not None:
            subj = self.db.scalar(
                select(Subject).where(
                    Subject.id == subject_id,
                    Subject.user_id == self.user.id,
                    Subject.deleted_at.is_(None),
                )
            )
            if subj is None:
                raise AppError(
                    code="SUBJECT_NOT_FOUND",
                    message="Selected subject does not exist.",
                    status_code=status.HTTP_404_NOT_FOUND,
                )
        if topic_id is not None:
            topic = self.db.scalar(
                select(Topic).where(
                    Topic.id == topic_id,
                    Topic.user_id == self.user.id,
                    Topic.deleted_at.is_(None),
                )
            )
            if topic is None:
                raise AppError(
                    code="TOPIC_NOT_FOUND",
                    message="Selected topic does not exist.",
                    status_code=status.HTTP_404_NOT_FOUND,
                )

    def _enrich(self, tasks: list[Task]) -> list[TaskOut]:
        subject_ids = {t.subject_id for t in tasks if t.subject_id}
        topic_ids = {t.topic_id for t in tasks if t.topic_id}

        subjects: dict[UUID, Subject] = {}
        if subject_ids:
            for s in self.db.scalars(
                select(Subject).where(Subject.id.in_(subject_ids), Subject.user_id == self.user.id)
            ).all():
                subjects[s.id] = s

        topics: dict[UUID, Topic] = {}
        if topic_ids:
            for tp in self.db.scalars(
                select(Topic).where(Topic.id.in_(topic_ids), Topic.user_id == self.user.id)
            ).all():
                topics[tp.id] = tp

        result: list[TaskOut] = []
        for task in tasks:
            out = TaskOut.model_validate(task)
            if task.subject_id and task.subject_id in subjects:
                out.subject_name = subjects[task.subject_id].name
                out.subject_color = subjects[task.subject_id].color
            if task.topic_id and task.topic_id in topics:
                out.topic_name = topics[task.topic_id].name
            result.append(out)
        return result

    def list_tasks(
        self,
        *,
        status_filter: str | None = None,
        priority: str | None = None,
        subject_id: UUID | None = None,
        category: str | None = None,
        search: str | None = None,
        due_filter: str | None = None,
        sort_by: str = "position",
    ) -> TaskListResponse:
        today = local_now(self.tz_name).date()
        all_tasks = list(
            self.db.scalars(
                select(Task).where(Task.user_id == self.user.id, Task.deleted_at.is_(None))
            ).all()
        )

        # Compute summary counts on full user dataset (for tabs/badges)
        counts = {
            "all": len(all_tasks),
            "pending": 0,
            "in_progress": 0,
            "completed": 0,
            "cancelled": 0,
            "today": 0,
            "overdue": 0,
            "week": 0,
        }
        week_end = today + timedelta(days=6)
        for t in all_tasks:
            if t.status in counts:
                counts[t.status] += 1
            due_local = to_local_date(t.due_at, self.tz_name) if t.due_at else None
            if (due_local == today or t.start_date == today) and t.status != "cancelled":
                counts["today"] += 1
            if due_local and due_local < today and t.status in ("pending", "in_progress"):
                counts["overdue"] += 1
            if (
                due_local
                and today <= due_local <= week_end
                and t.status != "cancelled"
            ):
                counts["week"] += 1

        # Build filtered list
        stmt = select(Task).where(Task.user_id == self.user.id, Task.deleted_at.is_(None))
        if status_filter and status_filter != "all":
            stmt = stmt.where(Task.status == status_filter)
        if priority and priority != "all":
            stmt = stmt.where(Task.priority == priority)
        if subject_id is not None:
            stmt = stmt.where(Task.subject_id == subject_id)
        if category:
            stmt = stmt.where(Task.category == category)
        if search and search.strip():
            like = f"%{search.strip()}%"
            stmt = stmt.where(
                or_(
                    Task.title.ilike(like),
                    Task.description.ilike(like),
                    Task.notes.ilike(like),
                )
            )

        if sort_by == "priority":
            priority_rank = case(
                (Task.priority == "high", 0),
                (Task.priority == "medium", 1),
                else_=2,
            )
            stmt = stmt.order_by(priority_rank.asc(), Task.due_at.asc().nulls_last(), Task.position.asc())
        elif sort_by == "due_at":
            stmt = stmt.order_by(Task.due_at.asc().nulls_last(), Task.position.asc())
        elif sort_by == "created_at":
            stmt = stmt.order_by(Task.created_at.desc())
        else:
            stmt = stmt.order_by(Task.position.asc(), Task.created_at.desc())

        rows = list(self.db.scalars(stmt).all())

        # Apply timezone-accurate due_filter
        if due_filter and due_filter != "all":
            filtered: list[Task] = []
            for t in rows:
                due_local = to_local_date(t.due_at, self.tz_name) if t.due_at else None
                if due_filter == "today":
                    if (due_local == today or t.start_date == today) and t.status != "cancelled":
                        filtered.append(t)
                elif due_filter == "overdue":
                    if due_local and due_local < today and t.status in ("pending", "in_progress"):
                        filtered.append(t)
                elif due_filter == "week":
                    if due_local and today <= due_local <= week_end and t.status != "cancelled":
                        filtered.append(t)
                elif due_filter == "upcoming":
                    if due_local and due_local > today and t.status in ("pending", "in_progress"):
                        filtered.append(t)
            rows = filtered

        return TaskListResponse(
            items=self._enrich(rows),
            total=len(rows),
            counts=counts,
        )

    def get_task(self, task_id: UUID) -> TaskOut:
        return self._enrich([self._get_owned_task(task_id)])[0]

    def create_task(self, payload: TaskCreate) -> TaskOut:
        self._validate_links(payload.subject_id, payload.topic_id)
        max_pos = self.db.scalar(
            select(func.coalesce(func.max(Task.position), -1)).where(
                Task.user_id == self.user.id,
                Task.deleted_at.is_(None),
            )
        )
        completed_at = utc_now() if payload.status == "completed" else None
        task = Task(
            user_id=self.user.id,
            title=payload.title.strip(),
            description=payload.description.strip() if payload.description else None,
            category=payload.category.strip() if payload.category else None,
            subject_id=payload.subject_id,
            topic_id=payload.topic_id,
            skill_id=payload.skill_id,
            project_id=payload.project_id,
            priority=payload.priority,
            status=payload.status,
            start_date=payload.start_date or local_now(self.tz_name).date(),
            due_at=payload.due_at,
            estimated_minutes=payload.estimated_minutes,
            actual_minutes=payload.actual_minutes,
            recurrence_rule=payload.recurrence_rule,
            notes=payload.notes,
            position=int(max_pos or -1) + 1,
            completed_at=completed_at,
        )
        self.db.add(task)
        self.db.commit()
        self.db.refresh(task)
        return self._enrich([task])[0]

    def update_task(self, task_id: UUID, payload: TaskUpdate) -> TaskOut:
        task = self._get_owned_task(task_id)
        data = payload.model_dump(exclude_unset=True)

        if "subject_id" in data or "topic_id" in data:
            self._validate_links(
                data.get("subject_id", task.subject_id),
                data.get("topic_id", task.topic_id),
            )

        for field, value in data.items():
            if field in ("title", "description", "category") and isinstance(value, str):
                value = value.strip() or (None if field != "title" else value.strip())
            setattr(task, field, value)

        if "status" in data:
            if task.status == "completed" and task.completed_at is None:
                task.completed_at = utc_now()
            elif task.status != "completed":
                task.completed_at = None

        self.db.commit()
        self.db.refresh(task)
        return self._enrich([task])[0]

    def delete_task(self, task_id: UUID) -> None:
        task = self._get_owned_task(task_id)
        task.deleted_at = utc_now()
        self.db.commit()

    def duplicate_task(self, task_id: UUID) -> TaskOut:
        src = self._get_owned_task(task_id)
        max_pos = self.db.scalar(
            select(func.coalesce(func.max(Task.position), -1)).where(
                Task.user_id == self.user.id,
                Task.deleted_at.is_(None),
            )
        )
        copy = Task(
            user_id=self.user.id,
            title=f"{src.title} (Copy)"[:200],
            description=src.description,
            category=src.category,
            subject_id=src.subject_id,
            topic_id=src.topic_id,
            skill_id=src.skill_id,
            project_id=src.project_id,
            priority=src.priority,
            status="pending",
            start_date=local_now(self.tz_name).date(),
            due_at=src.due_at,
            estimated_minutes=src.estimated_minutes,
            actual_minutes=0,
            recurrence_rule=src.recurrence_rule,
            notes=src.notes,
            position=int(max_pos or -1) + 1,
            completed_at=None,
        )
        self.db.add(copy)
        self.db.commit()
        self.db.refresh(copy)
        return self._enrich([copy])[0]

    def reorder_tasks(self, payload: TaskReorderRequest) -> None:
        owned_tasks = {
            t.id: t
            for t in self.db.scalars(
                select(Task).where(
                    Task.user_id == self.user.id,
                    Task.deleted_at.is_(None),
                    Task.id.in_(payload.ordered_ids),
                )
            ).all()
        }
        for idx, tid in enumerate(payload.ordered_ids):
            if tid in owned_tasks:
                owned_tasks[tid].position = idx
        self.db.commit()

    def bulk_action(self, payload: TaskBulkRequest) -> dict[str, int]:
        tasks = list(
            self.db.scalars(
                select(Task).where(
                    Task.user_id == self.user.id,
                    Task.deleted_at.is_(None),
                    Task.id.in_(payload.task_ids),
                )
            ).all()
        )
        now = utc_now()
        for task in tasks:
            if payload.action == "complete":
                task.status = "completed"
                task.completed_at = now
            elif payload.action == "pending":
                task.status = "pending"
                task.completed_at = None
            elif payload.action == "in_progress":
                task.status = "in_progress"
                task.completed_at = None
            elif payload.action == "cancel":
                task.status = "cancelled"
                task.completed_at = None
            elif payload.action == "delete":
                task.deleted_at = now
            elif payload.action == "set_priority":
                if not payload.priority:
                    raise AppError(
                        code="PRIORITY_REQUIRED",
                        message="Priority value is required for set_priority action.",
                        status_code=status.HTTP_400_BAD_REQUEST,
                    )
                task.priority = payload.priority
        self.db.commit()
        return {"affected": len(tasks)}

    def carry_forward(self, payload: TaskCarryForwardRequest) -> dict[str, int]:
        tasks = list(
            self.db.scalars(
                select(Task).where(
                    Task.user_id == self.user.id,
                    Task.deleted_at.is_(None),
                    Task.id.in_(payload.task_ids),
                    Task.status.in_(("pending", "in_progress")),
                )
            ).all()
        )
        tz = safe_zoneinfo(self.tz_name)
        new_due_local = datetime.combine(payload.target_date, time(18, 0), tzinfo=tz)
        new_due_utc = new_due_local.astimezone(timezone.utc)
        for task in tasks:
            task.start_date = payload.target_date
            task.due_at = new_due_utc
        self.db.commit()
        return {"carried_forward": len(tasks)}
