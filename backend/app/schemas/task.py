from datetime import date, datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


TaskPriority = Literal["high", "medium", "low"]
TaskStatus = Literal["pending", "in_progress", "completed", "cancelled"]


class TaskCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=2000)
    category: str | None = Field(default=None, max_length=60)
    subject_id: UUID | None = None
    topic_id: UUID | None = None
    skill_id: UUID | None = None
    project_id: UUID | None = None
    priority: TaskPriority = "medium"
    status: TaskStatus = "pending"
    start_date: date | None = None
    due_at: datetime | None = None
    estimated_minutes: int | None = Field(default=None, ge=5, le=1440)
    actual_minutes: int = Field(default=0, ge=0, le=10080)
    recurrence_rule: dict[str, Any] | None = None
    notes: str | None = Field(default=None, max_length=4000)


class TaskUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=2000)
    category: str | None = Field(default=None, max_length=60)
    subject_id: UUID | None = None
    topic_id: UUID | None = None
    skill_id: UUID | None = None
    project_id: UUID | None = None
    priority: TaskPriority | None = None
    status: TaskStatus | None = None
    start_date: date | None = None
    due_at: datetime | None = None
    estimated_minutes: int | None = Field(default=None, ge=5, le=1440)
    actual_minutes: int | None = Field(default=None, ge=0, le=10080)
    recurrence_rule: dict[str, Any] | None = None
    notes: str | None = Field(default=None, max_length=4000)
    position: int | None = Field(default=None, ge=0)


class TaskOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    title: str
    description: str | None
    category: str | None
    subject_id: UUID | None
    subject_name: str | None = None
    subject_color: str | None = None
    topic_id: UUID | None
    topic_name: str | None = None
    skill_id: UUID | None
    project_id: UUID | None
    priority: str
    status: str
    start_date: date | None
    due_at: datetime | None
    estimated_minutes: int | None
    actual_minutes: int
    position: int
    recurrence_rule: dict[str, Any] | None
    notes: str | None
    completed_at: datetime | None
    created_at: datetime
    updated_at: datetime


class TaskListResponse(BaseModel):
    items: list[TaskOut]
    total: int
    counts: dict[str, int]


class TaskReorderRequest(BaseModel):
    ordered_ids: list[UUID] = Field(min_length=1, max_length=500)


class TaskBulkRequest(BaseModel):
    task_ids: list[UUID] = Field(min_length=1, max_length=200)
    action: Literal["complete", "pending", "in_progress", "cancel", "delete", "set_priority"]
    priority: TaskPriority | None = None


class TaskCarryForwardRequest(BaseModel):
    task_ids: list[UUID] = Field(min_length=1, max_length=200)
    target_date: date
