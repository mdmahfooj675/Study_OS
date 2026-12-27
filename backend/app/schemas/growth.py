from datetime import date, datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


# --- Skills ---
class SkillTopicCreate(BaseModel):
    title: str = Field(min_length=1, max_length=160)
    status: Literal["not_started", "learning", "completed", "needs_revision"] = "not_started"


class SkillTopicUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=160)
    status: Literal["not_started", "learning", "completed", "needs_revision"] | None = None


class SkillTopicOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    skill_id: UUID
    title: str
    status: str
    position: int


class SkillProgressCreate(BaseModel):
    logged_date: date | None = None
    minutes_practiced: int = Field(ge=1, le=960)
    summary: str | None = Field(default=None, max_length=1000)


class SkillProgressOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    skill_id: UUID
    logged_date: date
    minutes_practiced: int
    summary: str | None
    created_at: datetime


class SkillCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    category: str = Field(min_length=1, max_length=80)
    proficiency: Literal["beginner", "elementary", "intermediate", "advanced", "expert"] = "beginner"
    status: Literal["planned", "active", "paused", "completed"] = "active"
    start_date: date | None = None
    next_objective: str | None = Field(default=None, max_length=300)
    resources: list[dict[str, Any]] = Field(default_factory=list)


class SkillUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    category: str | None = Field(default=None, min_length=1, max_length=80)
    proficiency: Literal["beginner", "elementary", "intermediate", "advanced", "expert"] | None = None
    status: Literal["planned", "active", "paused", "completed"] | None = None
    start_date: date | None = None
    next_objective: str | None = Field(default=None, max_length=300)
    resources: list[dict[str, Any]] | None = None


class SkillOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    name: str
    category: str
    proficiency: str
    status: str
    start_date: date | None
    next_objective: str | None
    resources: list[dict[str, Any]]
    practice_minutes: int
    topics: list[SkillTopicOut] = Field(default_factory=list)
    recent_progress: list[SkillProgressOut] = Field(default_factory=list)
    completed_topics: int = 0
    total_topics: int = 0
    created_at: datetime


# --- DSA / Coding Problems ---
class CodingAttemptCreate(BaseModel):
    time_spent_minutes: int = Field(default=20, ge=0, le=600)
    hints_used: bool = False
    solved: bool = False
    approach: str | None = Field(default=None, max_length=4000)
    mistakes: str | None = Field(default=None, max_length=4000)


class CodingAttemptOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    problem_id: UUID
    attempt_number: int
    attempted_at: datetime
    time_spent_minutes: int
    hints_used: bool
    solved: bool
    approach: str | None
    mistakes: str | None


class CodingProblemCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    platform: str = Field(default="LeetCode", max_length=60)
    external_id: str | None = Field(default=None, max_length=80)
    url: str | None = Field(default=None, max_length=500)
    topic: str | None = Field(default=None, max_length=80)
    difficulty: Literal["easy", "medium", "hard"] = "medium"
    status: Literal["attempted", "solved", "needs_revision"] = "attempted"
    time_complexity: str | None = Field(default=None, max_length=60)
    space_complexity: str | None = Field(default=None, max_length=60)
    code_notes: str | None = Field(default=None, max_length=10000)
    time_spent_minutes: int | None = Field(default=None, ge=0, le=600)
    hints_used: bool = False
    approach: str | None = Field(default=None, max_length=4000)
    mistakes: str | None = Field(default=None, max_length=4000)


class CodingProblemUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    platform: str | None = Field(default=None, max_length=60)
    external_id: str | None = Field(default=None, max_length=80)
    url: str | None = Field(default=None, max_length=500)
    topic: str | None = Field(default=None, max_length=80)
    difficulty: Literal["easy", "medium", "hard"] | None = None
    status: Literal["attempted", "solved", "needs_revision"] | None = None
    time_complexity: str | None = Field(default=None, max_length=60)
    space_complexity: str | None = Field(default=None, max_length=60)
    code_notes: str | None = Field(default=None, max_length=10000)


class CodingProblemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    title: str
    platform: str
    external_id: str | None
    url: str | None
    topic: str | None
    difficulty: str
    status: str
    time_complexity: str | None
    space_complexity: str | None
    code_notes: str | None
    solved_at: datetime | None
    attempt_count: int = 0
    total_time_minutes: int = 0
    attempts: list[CodingAttemptOut] = Field(default_factory=list)
    created_at: datetime


class CodingAnalyticsOut(BaseModel):
    total_attempted: int
    total_solved: int
    needs_revision: int
    reattempted: int
    avg_time_minutes: float
    difficulty_counts: dict[str, int]
    topic_counts: list[dict[str, Any]]
    platform_counts: list[dict[str, Any]]
    heatmap: list[dict[str, Any]]


# --- Projects ---
class ProjectMilestoneCreate(BaseModel):
    title: str = Field(min_length=1, max_length=180)
    due_date: date | None = None


class ProjectMilestoneOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    project_id: UUID
    title: str
    due_date: date | None
    completed_at: datetime | None


class ProjectTaskCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    milestone_id: UUID | None = None
    status: Literal["pending", "in_progress", "completed"] = "pending"


class ProjectTaskUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    status: Literal["pending", "in_progress", "completed"] | None = None


class ProjectTaskOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    project_id: UUID
    milestone_id: UUID | None
    title: str
    status: str
    position: int


class ProjectCreate(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    description: str | None = Field(default=None, max_length=2000)
    category: str | None = Field(default=None, max_length=80)
    tech_stack: list[str] = Field(default_factory=list)
    github_url: str | None = Field(default=None, max_length=500)
    live_url: str | None = Field(default=None, max_length=500)
    start_date: date | None = None
    deadline: date | None = None
    status: Literal["planning", "active", "paused", "completed", "archived"] = "active"
    objectives: str | None = Field(default=None, max_length=4000)


class ProjectUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=160)
    description: str | None = Field(default=None, max_length=2000)
    category: str | None = Field(default=None, max_length=80)
    tech_stack: list[str] | None = None
    github_url: str | None = Field(default=None, max_length=500)
    live_url: str | None = Field(default=None, max_length=500)
    start_date: date | None = None
    deadline: date | None = None
    status: Literal["planning", "active", "paused", "completed", "archived"] | None = None
    completion_pct: int | None = Field(default=None, ge=0, le=100)
    objectives: str | None = Field(default=None, max_length=4000)


class ProjectOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    name: str
    description: str | None
    category: str | None
    tech_stack: list[str]
    github_url: str | None
    live_url: str | None
    start_date: date | None
    deadline: date | None
    status: str
    completion_pct: int
    objectives: str | None
    milestones: list[ProjectMilestoneOut] = Field(default_factory=list)
    tasks: list[ProjectTaskOut] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime


# --- Notes ---
class NoteCreate(BaseModel):
    title: str = Field(min_length=1, max_length=220)
    category: str = Field(default="Academic Notes", max_length=80)
    content_markdown: str = Field(default="", max_length=50000)
    tags: list[str] = Field(default_factory=list)
    is_pinned: bool = False
    is_favorite: bool = False
    subject_id: UUID | None = None
    skill_id: UUID | None = None
    project_id: UUID | None = None


class NoteUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=220)
    category: str | None = Field(default=None, max_length=80)
    content_markdown: str | None = Field(default=None, max_length=50000)
    tags: list[str] | None = None
    is_pinned: bool | None = None
    is_favorite: bool | None = None
    subject_id: UUID | None = None
    skill_id: UUID | None = None
    project_id: UUID | None = None


class NoteOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    title: str
    category: str
    content_markdown: str
    is_pinned: bool
    is_favorite: bool
    subject_id: UUID | None
    skill_id: UUID | None
    project_id: UUID | None
    tags: list[str] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime
