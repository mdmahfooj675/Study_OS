from datetime import date, datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class AnalyticsOverviewOut(BaseModel):
    period_days: int
    start_date: date
    end_date: date
    total_study_minutes: int
    previous_period_study_minutes: int
    study_delta_pct: float | None
    daily_average_minutes: float
    active_days: int
    consistency_pct: float
    tasks_total: int
    tasks_completed: int
    task_completion_rate: float
    planned_minutes: int
    actual_minutes: int
    coding_solved_period: int
    coding_attempts_period: int
    revisions_completed: int
    revisions_due: int
    goals_completed: int
    goals_active: int
    daily_series: list[dict[str, Any]]
    monthly_series: list[dict[str, Any]]
    subject_breakdown: list[dict[str, Any]]
    skill_breakdown: list[dict[str, Any]]
    project_summary: list[dict[str, Any]]


class WeeklyReviewUpsert(BaseModel):
    reflection: str | None = Field(default=None, max_length=10000)


class WeeklyReviewOut(BaseModel):
    week_start: date
    reflection: str | None
    summary_snapshot: dict[str, Any]
    updated_at: datetime | None = None


class AIConversationCreate(BaseModel):
    title: str = Field(default="Study Assistant", min_length=1, max_length=200)


class AIConversationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    title: str
    created_at: datetime
    updated_at: datetime


class AIMessageCreate(BaseModel):
    content: str = Field(min_length=1, max_length=4000)


class AIMessageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    conversation_id: UUID
    role: str
    content: str
    context_sources: dict[str, Any]
    proposed_actions: list[dict[str, Any]]
    created_at: datetime


class AIApproveActionRequest(BaseModel):
    message_id: UUID
    action_index: int = Field(ge=0)
