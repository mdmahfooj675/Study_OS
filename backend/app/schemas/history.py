from datetime import date, datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, Field


class DailyReviewUpsert(BaseModel):
    reflection: str | None = Field(default=None, max_length=10000)
    mood_score: int | None = Field(default=None, ge=1, le=5)
    focus_score: int | None = Field(default=None, ge=1, le=5)


class DailyReviewOut(BaseModel):
    review_date: date
    reflection: str | None
    mood_score: int | None
    focus_score: int | None
    updated_at: datetime | None = None


class HistorySubjectTime(BaseModel):
    subject_id: UUID | None
    name: str
    color: str
    minutes: int


class HistorySessionItem(BaseModel):
    id: UUID
    session_type: str
    subject_name: str | None
    topic_name: str | None
    description: str | None
    started_at: datetime
    ended_at: datetime | None
    duration_minutes: int


class HistoryTaskItem(BaseModel):
    id: UUID
    title: str
    priority: str
    status: str
    subject_name: str | None = None


class HistoryDayResponse(BaseModel):
    date: date
    timezone: str
    total_study_minutes: int
    subjects_studied: list[HistorySubjectTime]
    sessions: list[HistorySessionItem]
    topics_completed: list[dict[str, Any]]
    tasks_completed: list[HistoryTaskItem]
    tasks_pending: list[HistoryTaskItem]
    problems_solved: list[dict[str, Any]]
    skills_practiced: list[dict[str, Any]]
    projects_updated: list[dict[str, Any]]
    notes_created: list[dict[str, Any]]
    review: DailyReviewOut | None


class HistoryMonthDay(BaseModel):
    date: date
    study_minutes: int
    sessions_count: int
    tasks_completed: int
    problems_solved: int
    has_reflection: bool


class HistoryMonthResponse(BaseModel):
    year: int
    month: int
    total_study_minutes: int
    total_sessions: int
    total_tasks_completed: int
    total_problems_solved: int
    days: list[HistoryMonthDay]


class HistoryWeekResponse(BaseModel):
    week_start: date
    week_end: date
    total_study_minutes: int
    total_tasks_completed: int
    total_problems_solved: int
    days: list[HistoryMonthDay]


class HistorySearchItem(BaseModel):
    type: str
    date: date
    title: str
    snippet: str | None
    meta: str | None = None
