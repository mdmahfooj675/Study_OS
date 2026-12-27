from uuid import UUID

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.auth import User
from app.schemas.task import (
    TaskBulkRequest,
    TaskCarryForwardRequest,
    TaskCreate,
    TaskListResponse,
    TaskOut,
    TaskReorderRequest,
    TaskUpdate,
)
from app.services.task_service import TaskService


router = APIRouter(prefix="/tasks", tags=["Tasks"])


@router.get("", response_model=TaskListResponse)
def list_tasks(
    status_filter: str | None = Query(default=None, alias="status"),
    priority: str | None = Query(default=None),
    subject_id: UUID | None = Query(default=None),
    category: str | None = Query(default=None),
    search: str | None = Query(default=None),
    due_filter: str | None = Query(default=None, alias="due"),
    sort_by: str = Query(default="position", alias="sort"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TaskListResponse:
    return TaskService(db, current_user).list_tasks(
        status_filter=status_filter,
        priority=priority,
        subject_id=subject_id,
        category=category,
        search=search,
        due_filter=due_filter,
        sort_by=sort_by,
    )


@router.post("", response_model=TaskOut, status_code=status.HTTP_201_CREATED)
def create_task(
    payload: TaskCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TaskOut:
    return TaskService(db, current_user).create_task(payload)


@router.post("/reorder", status_code=status.HTTP_204_NO_CONTENT)
def reorder_tasks(
    payload: TaskReorderRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    TaskService(db, current_user).reorder_tasks(payload)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/bulk")
def bulk_update_tasks(
    payload: TaskBulkRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, int]:
    return TaskService(db, current_user).bulk_action(payload)


@router.post("/carry-forward")
def carry_forward_tasks(
    payload: TaskCarryForwardRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, int]:
    return TaskService(db, current_user).carry_forward(payload)


@router.get("/{task_id}", response_model=TaskOut)
def get_task(
    task_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TaskOut:
    return TaskService(db, current_user).get_task(task_id)


@router.patch("/{task_id}", response_model=TaskOut)
def update_task(
    task_id: UUID,
    payload: TaskUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TaskOut:
    return TaskService(db, current_user).update_task(task_id, payload)


@router.delete("/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_task(
    task_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    TaskService(db, current_user).delete_task(task_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{task_id}/duplicate", response_model=TaskOut, status_code=status.HTTP_201_CREATED)
def duplicate_task(
    task_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TaskOut:
    return TaskService(db, current_user).duplicate_task(task_id)
