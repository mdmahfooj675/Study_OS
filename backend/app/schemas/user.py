from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.utils.timezone import is_valid_timezone


class PomodoroConfig(BaseModel):
    focus_minutes: int = Field(default=25, ge=5, le=180)
    short_break_minutes: int = Field(default=5, ge=1, le=30)
    long_break_minutes: int = Field(default=15, ge=5, le=60)
    long_break_interval: int = Field(default=4, ge=2, le=10)
    auto_transition: bool = False


class NotificationConfig(BaseModel):
    task_deadlines: bool = True
    study_reminders: bool = True
    revision_reminders: bool = True
    goal_deadlines: bool = True
    daily_planning: bool = False
    weekly_review: bool = True
    browser_push: bool = False


class UserPreferenceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    timezone: str
    theme: Literal["system", "light", "dark"]
    daily_study_target_minutes: int
    work_start_time: str
    work_end_time: str
    career_goals: list[str]
    learning_interests: list[str]
    pomodoro_config: dict[str, Any]
    notification_config: dict[str, Any]


class UserPreferenceUpdate(BaseModel):
    timezone: str | None = None
    theme: Literal["system", "light", "dark"] | None = None
    daily_study_target_minutes: int | None = Field(default=None, ge=15, le=960)
    work_start_time: str | None = Field(default=None, pattern=r"^\d{2}:\d{2}$")
    work_end_time: str | None = Field(default=None, pattern=r"^\d{2}:\d{2}$")
    career_goals: list[str] | None = Field(default=None, max_length=20)
    learning_interests: list[str] | None = Field(default=None, max_length=30)
    pomodoro_config: PomodoroConfig | None = None
    notification_config: NotificationConfig | None = None

    @field_validator("timezone")
    @classmethod
    def validate_tz(cls, v: str | None) -> str | None:
        if v is not None and not is_valid_timezone(v):
            raise ValueError(f"Invalid IANA timezone: {v}")
        return v


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    email: EmailStr
    full_name: str
    avatar_url: str | None
    institution: str | None
    degree: str | None
    branch: str | None
    current_semester: str | None
    is_active: bool
    is_verified: bool
    onboarding_completed: bool
    created_at: datetime
    preferences: UserPreferenceOut | None = None


class UserProfileUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=1, max_length=120)
    institution: str | None = Field(default=None, max_length=200)
    degree: str | None = Field(default=None, max_length=120)
    branch: str | None = Field(default=None, max_length=120)
    current_semester: str | None = Field(default=None, max_length=60)


class StarterSubjectInput(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    code: str | None = Field(default=None, max_length=40)
    color: str = Field(default="#4F46E5", pattern=r"^#[0-9A-Fa-f]{6}$")


class OnboardingRequest(BaseModel):
    full_name: str = Field(min_length=1, max_length=120)
    institution: str | None = Field(default=None, max_length=200)
    degree: str | None = Field(default=None, max_length=120)
    branch: str | None = Field(default=None, max_length=120)
    current_semester: str | None = Field(default=None, max_length=60)
    timezone: str = "Asia/Kolkata"
    theme: Literal["system", "light", "dark"] = "system"
    daily_study_target_minutes: int = Field(default=240, ge=15, le=960)
    work_start_time: str = Field(default="09:00", pattern=r"^\d{2}:\d{2}$")
    work_end_time: str = Field(default="22:00", pattern=r"^\d{2}:\d{2}$")
    career_goals: list[str] = Field(default_factory=list, max_length=20)
    learning_interests: list[str] = Field(default_factory=list, max_length=30)
    subjects: list[StarterSubjectInput] = Field(default_factory=list, max_length=20)

    @field_validator("timezone")
    @classmethod
    def validate_tz(cls, v: str) -> str:
        if not is_valid_timezone(v):
            raise ValueError(f"Invalid IANA timezone: {v}")
        return v
