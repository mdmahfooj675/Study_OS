from datetime import date, datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class QuickTaskCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    priority: Literal["high", "medium", "low"] = "medium"
    due_at: datetime | None = None
    estimated_minutes: int | None = Field(default=None, ge=5, le=960)
    subject_id: UUID | None = None


class QuickTaskOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    title: str
    priority: str
    status: str
    due_at: datetime | None
    estimated_minutes: int | None
    subject_id: UUID | None
    created_at: datetime
    completed_at: datetime | None


class TodayOverview(BaseModel):
    greeting: str
    date: date
    timezone: str
    planned_tasks: int
    completed_tasks: int
    pending_tasks: int
    overdue_tasks: int
    study_minutes_today: int
    daily_target_minutes: int
    remaining_target_minutes: int
    completion_percentage: float


class ProductivityCards(BaseModel):
    study_minutes_today: int
    study_minutes_week: int
    coding_problems_solved: int
    active_streak_days: int
    best_streak_days: int
    active_skills: int
    active_projects: int


class DailyChartPoint(BaseModel):
    date: date
    label: str
    minutes: int
    hours: float
    tasks_completed: int


class SubjectDistributionPoint(BaseModel):
    subject_id: UUID | None
    name: str
    color: str
    minutes: int
    percentage: float


class GoalProgressItem(BaseModel):
    id: UUID
    title: str
    category: str
    current_value: float
    target_value: float
    unit: str
    percentage: float
    deadline: date | None


class HeatmapPoint(BaseModel):
    date: date
    minutes: int
    problems_solved: int
    intensity: int  # 0..4


class ActivityItem(BaseModel):
    id: str
    type: Literal["task", "session", "topic", "problem", "note", "project"]
    title: str
    subtitle: str | None = None
    occurred_at: datetime


class DashboardSummaryResponse(BaseModel):
    overview: TodayOverview
    cards: ProductivityCards
    weekly_study: list[DailyChartPoint]
    monthly_trend: list[DailyChartPoint]
    subject_distribution: list[SubjectDistributionPoint]
    goal_progress: list[GoalProgressItem]
    heatmap: list[HeatmapPoint]
    recent_activity: list[ActivityItem]
    upcoming_tasks: list[QuickTaskOut]
