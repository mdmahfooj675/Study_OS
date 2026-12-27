from datetime import date, datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


# --- Goals ---
class GoalMilestoneCreate(BaseModel):
    title: str = Field(min_length=1, max_length=180)


class GoalMilestoneOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    goal_id: UUID
    title: str
    is_completed: bool
    completed_at: datetime | None


class GoalCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=2000)
    category: Literal["daily", "weekly", "monthly", "semester", "yearly", "career", "personal"] = "monthly"
    start_date: date | None = None
    deadline: date | None = None
    target_value: float = Field(default=1.0, gt=0)
    current_value: float = Field(default=0.0, ge=0)
    unit: str = Field(default="items", max_length=40)
    status: Literal["active", "completed", "paused", "abandoned"] = "active"


class GoalUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=2000)
    category: Literal["daily", "weekly", "monthly", "semester", "yearly", "career", "personal"] | None = None
    start_date: date | None = None
    deadline: date | None = None
    target_value: float | None = Field(default=None, gt=0)
    current_value: float | None = Field(default=None, ge=0)
    unit: str | None = Field(default=None, max_length=40)
    status: Literal["active", "completed", "paused", "abandoned"] | None = None


class GoalOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    title: str
    description: str | None
    category: str
    start_date: date | None
    deadline: date | None
    target_value: float
    current_value: float
    unit: str
    status: str
    progress_pct: float = 0.0
    milestones: list[GoalMilestoneOut] = Field(default_factory=list)
    created_at: datetime


# --- Calendar ---
class CalendarEventCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=2000)
    event_type: Literal["study", "exam", "revision", "deadline", "milestone", "personal"] = "study"
    start_at: datetime
    end_at: datetime | None = None
    all_day: bool = False
    recurrence_rule: dict[str, Any] | None = None


class CalendarEventUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=2000)
    event_type: Literal["study", "exam", "revision", "deadline", "milestone", "personal"] | None = None
    start_at: datetime | None = None
    end_at: datetime | None = None
    all_day: bool | None = None
    recurrence_rule: dict[str, Any] | None = None


class UnifiedCalendarItem(BaseModel):
    id: str
    source: Literal["event", "task", "exam", "session", "goal", "revision", "milestone"]
    source_id: UUID
    title: str
    start: str
    end: str | None = None
    all_day: bool = False
    color: str
    description: str | None = None
    editable: bool = False


# --- Spaced Repetition ---
class RevisionScheduleCreate(BaseModel):
    intervals_days: list[int] = Field(default_factory=lambda: [1, 3, 7, 14, 30], min_length=1, max_length=12)


class RevisionCompleteRequest(BaseModel):
    confidence_level: int = Field(default=4, ge=1, le=5)


class RevisionOut(BaseModel):
    id: UUID
    topic_id: UUID
    topic_name: str
    subject_name: str | None
    subject_color: str | None
    interval_days: int
    due_date: date
    completed_at: datetime | None
    confidence_level: int | None
    status: str
    is_overdue: bool = False


# --- Notifications ---
class NotificationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    kind: str
    title: str
    body: str | None
    scheduled_for: datetime | None
    read_at: datetime | None
    created_at: datetime


class NotificationListOut(BaseModel):
    unread_count: int
    items: list[NotificationOut]
