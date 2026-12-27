from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.core.exceptions import AppError
from app.core.security import utc_now
from app.models.academics import Subject
from app.models.auth import User
from app.models.tasks import Task
from app.schemas.dashboard import QuickTaskCreate, QuickTaskOut
from app.utils.timezone import local_now


router = APIRouter(prefix="/tasks", tags=["Tasks (Quick Add)"])


@router.get("/quick", response_model=list[QuickTaskOut])
def list_quick_tasks(
    limit: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[QuickTaskOut]:
    stmt = (
        select(Task)
        .where(Task.user_id == current_user.id, Task.deleted_at.is_(None))
        .order_by(Task.created_at.desc())
        .limit(limit)
    )
    return [QuickTaskOut.model_validate(t) for t in db.scalars(stmt).all()]


@router.post("/quick", response_model=QuickTaskOut, status_code=status.HTTP_201_CREATED)
def create_quick_task(
    payload: QuickTaskCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> QuickTaskOut:
    if payload.subject_id is not None:
        subject = db.scalar(
            select(Subject).where(
                Subject.id == payload.subject_id,
                Subject.user_id == current_user.id,
                Subject.deleted_at.is_(None),
            )
        )
        if subject is None:
            raise AppError(
                code="SUBJECT_NOT_FOUND",
                message="Selected subject does not exist.",
                status_code=status.HTTP_404_NOT_FOUND,
            )

    tz_name = current_user.preferences.timezone if current_user.preferences else "Asia/Kolkata"
    task = Task(
        user_id=current_user.id,
        title=payload.title.strip(),
        priority=payload.priority,
        status="pending",
        start_date=local_now(tz_name).date(),
        due_at=payload.due_at,
        estimated_minutes=payload.estimated_minutes,
        subject_id=payload.subject_id,
    )
    db.add(task)
    db.commit()
    db.refresh(task)
    return QuickTaskOut.model_validate(task)


@router.post("/{task_id}/toggle", response_model=QuickTaskOut)
def toggle_task_status(
    task_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> QuickTaskOut:
    task = db.scalar(
        select(Task).where(
            Task.id == task_id,
            Task.user_id == current_user.id,
            Task.deleted_at.is_(None),
        )
    )
    if task is None:
        raise AppError(
            code="TASK_NOT_FOUND",
            message="Task not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )

    if task.status == "completed":
        task.status = "pending"
        task.completed_at = None
    else:
        task.status = "completed"
        task.completed_at = utc_now()

    db.commit()
    db.refresh(task)
    return QuickTaskOut.model_validate(task)
