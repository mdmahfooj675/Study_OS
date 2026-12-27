from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


SessionType = Literal["focus", "pomodoro", "short_break", "long_break", "manual"]
SessionStatus = Literal["running", "paused", "completed", "abandoned"]


class SessionStartRequest(BaseModel):
    session_type: Literal["focus", "pomodoro", "short_break", "long_break"] = "pomodoro"
    subject_id: UUID | None = None
    topic_id: UUID | None = None
    skill_id: UUID | None = None
    project_id: UUID | None = None
    task_id: UUID | None = None
    description: str | None = Field(default=None, max_length=1000)
    client_token: str | None = Field(default=None, max_length=128)


class SessionStopRequest(BaseModel):
    description: str | None = Field(default=None, max_length=1000)
    abandoned: bool = False


class SessionManualCreate(BaseModel):
    subject_id: UUID | None = None
    topic_id: UUID | None = None
    skill_id: UUID | None = None
    project_id: UUID | None = None
    task_id: UUID | None = None
    started_at: datetime
    duration_minutes: int = Field(ge=1, le=960)
    description: str | None = Field(default=None, max_length=1000)


class SessionUpdateRequest(BaseModel):
    subject_id: UUID | None = None
    topic_id: UUID | None = None
    description: str | None = Field(default=None, max_length=1000)
    duration_minutes: int | None = Field(default=None, ge=1, le=960)


class InterruptionCreate(BaseModel):
    reason: str = Field(min_length=1, max_length=200)
    duration_seconds: int = Field(default=0, ge=0, le=7200)


class InterruptionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    session_id: UUID
    reason: str | None
    occurred_at: datetime
    duration_seconds: int


class StudySessionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    subject_id: UUID | None
    subject_name: str | None = None
    subject_color: str | None = None
    topic_id: UUID | None
    topic_name: str | None = None
    skill_id: UUID | None
    project_id: UUID | None
    task_id: UUID | None
    session_type: str
    status: str
    started_at: datetime
    ended_at: datetime | None
    paused_seconds: int
    duration_seconds: int
    elapsed_seconds: int = 0
    description: str | None
    interruption_count: int = 0
    created_at: datetime
