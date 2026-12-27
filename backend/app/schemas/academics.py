from datetime import date, datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


TopicStatus = Literal["not_started", "learning", "completed", "needs_revision"]


class AcademicYearCreate(BaseModel):
    label: str = Field(min_length=1, max_length=60)
    start_date: date | None = None
    end_date: date | None = None
    is_current: bool = False


class AcademicYearOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    label: str
    start_date: date | None
    end_date: date | None
    is_current: bool
    created_at: datetime


class SemesterCreate(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    academic_year_id: UUID | None = None
    number: int | None = Field(default=None, ge=1, le=20)
    start_date: date | None = None
    end_date: date | None = None
    is_current: bool = False


class SemesterUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=80)
    number: int | None = Field(default=None, ge=1, le=20)
    start_date: date | None = None
    end_date: date | None = None
    is_current: bool | None = None


class SemesterOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    academic_year_id: UUID | None
    name: str
    number: int | None
    start_date: date | None
    end_date: date | None
    is_current: bool
    subject_count: int = 0
    created_at: datetime


class TopicCreate(BaseModel):
    name: str = Field(min_length=1, max_length=180)
    unit_id: UUID | None = None
    parent_topic_id: UUID | None = None
    description: str | None = Field(default=None, max_length=2000)
    status: TopicStatus = "not_started"
    time_invested_minutes: int = Field(default=0, ge=0, le=100000)
    notes: str | None = Field(default=None, max_length=8000)
    position: int | None = Field(default=None, ge=0)


class TopicUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=180)
    unit_id: UUID | None = None
    description: str | None = Field(default=None, max_length=2000)
    status: TopicStatus | None = None
    time_invested_minutes: int | None = Field(default=None, ge=0, le=100000)
    revision_count: int | None = Field(default=None, ge=0, le=1000)
    notes: str | None = Field(default=None, max_length=8000)
    position: int | None = Field(default=None, ge=0)


class TopicOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    subject_id: UUID
    unit_id: UUID | None
    parent_topic_id: UUID | None
    name: str
    description: str | None
    status: str
    started_at: datetime | None
    completed_at: datetime | None
    time_invested_minutes: int
    revision_count: int
    notes: str | None
    position: int
    created_at: datetime
    updated_at: datetime


class UnitCreate(BaseModel):
    title: str = Field(min_length=1, max_length=160)
    description: str | None = Field(default=None, max_length=1000)
    position: int | None = Field(default=None, ge=0)


class UnitUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=160)
    description: str | None = Field(default=None, max_length=1000)
    position: int | None = Field(default=None, ge=0)


class UnitOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    subject_id: UUID
    title: str
    description: str | None
    position: int
    topics: list[TopicOut] = Field(default_factory=list)
    completed_topics: int = 0
    total_topics: int = 0
    completion_pct: float = 0.0


class ResourceItem(BaseModel):
    title: str = Field(min_length=1, max_length=160)
    url: str = Field(min_length=1, max_length=500)
    kind: str = Field(default="link", max_length=40)


class SubjectCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    code: str | None = Field(default=None, max_length=40)
    semester_id: UUID | None = None
    description: str | None = Field(default=None, max_length=2000)
    color: str = Field(default="#4F46E5", pattern=r"^#[0-9A-Fa-f]{6}$")
    total_units: int = Field(default=0, ge=0, le=50)
    exam_date: date | None = None
    resources: list[dict[str, Any]] = Field(default_factory=list)


class SubjectUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    code: str | None = Field(default=None, max_length=40)
    semester_id: UUID | None = None
    description: str | None = Field(default=None, max_length=2000)
    color: str | None = Field(default=None, pattern=r"^#[0-9A-Fa-f]{6}$")
    total_units: int | None = Field(default=None, ge=0, le=50)
    exam_date: date | None = None
    resources: list[dict[str, Any]] | None = None


class SubjectSummaryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    semester_id: UUID | None
    semester_name: str | None = None
    name: str
    code: str | None
    description: str | None
    color: str
    total_units: int
    unit_count: int = 0
    exam_date: date | None
    resources: list[dict[str, Any]]
    total_topics: int = 0
    completed_topics: int = 0
    learning_topics: int = 0
    needs_revision_topics: int = 0
    time_invested_minutes: int = 0
    syllabus_completion_pct: float = 0.0
    created_at: datetime
    updated_at: datetime


class SubjectDetailOut(SubjectSummaryOut):
    units: list[UnitOut] = Field(default_factory=list)
    unassigned_topics: list[TopicOut] = Field(default_factory=list)
