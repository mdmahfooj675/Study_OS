from pathlib import Path
from uuid import uuid4

from fastapi import UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.exceptions import AppError
from app.models.academics import Semester, Subject
from app.models.auth import User, UserPreference
from app.repositories.user_repo import UserRepository
from app.schemas.user import OnboardingRequest, UserPreferenceUpdate, UserProfileUpdate


ALLOWED_AVATAR_TYPES = {
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/webp": ".webp",
}


class UserService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.repo = UserRepository(db)

    def _ensure_preferences(self, user: User) -> UserPreference:
        if user.preferences is None:
            pref = UserPreference(user_id=user.id, timezone=settings.default_timezone)
            self.db.add(pref)
            self.db.flush()
            user.preferences = pref
        return user.preferences

    def update_profile(self, user: User, payload: UserProfileUpdate) -> User:
        data = payload.model_dump(exclude_unset=True)
        for field, value in data.items():
            setattr(user, field, value.strip() if isinstance(value, str) else value)
        self.db.commit()
        refreshed = self.repo.get_by_id(user.id)
        assert refreshed is not None
        return refreshed

    def update_preferences(self, user: User, payload: UserPreferenceUpdate) -> UserPreference:
        pref = self._ensure_preferences(user)
        data = payload.model_dump(exclude_unset=True)
        for field, value in data.items():
            if field in ("pomodoro_config", "notification_config") and isinstance(value, dict):
                current = dict(getattr(pref, field) or {})
                current.update(value)
                setattr(pref, field, current)
            else:
                setattr(pref, field, value)
        self.db.commit()
        self.db.refresh(pref)
        return pref

    def complete_onboarding(self, user: User, payload: OnboardingRequest) -> User:
        user.full_name = payload.full_name.strip()
        user.institution = payload.institution.strip() if payload.institution else None
        user.degree = payload.degree.strip() if payload.degree else None
        user.branch = payload.branch.strip() if payload.branch else None
        user.current_semester = payload.current_semester.strip() if payload.current_semester else None
        user.onboarding_completed = True

        pref = self._ensure_preferences(user)
        pref.timezone = payload.timezone
        pref.theme = payload.theme
        pref.daily_study_target_minutes = payload.daily_study_target_minutes
        pref.work_start_time = payload.work_start_time
        pref.work_end_time = payload.work_end_time
        pref.career_goals = [g.strip() for g in payload.career_goals if g.strip()]
        pref.learning_interests = [i.strip() for i in payload.learning_interests if i.strip()]

        if payload.subjects:
            semester: Semester | None = None
            if user.current_semester:
                semester = self.db.scalar(
                    select(Semester).where(
                        Semester.user_id == user.id,
                        Semester.name == user.current_semester,
                    )
                )
                if semester is None:
                    semester = Semester(
                        user_id=user.id,
                        name=user.current_semester,
                        is_current=True,
                    )
                    self.db.add(semester)
                    self.db.flush()

            existing_names = {
                name.lower()
                for name in self.db.scalars(
                    select(Subject.name).where(
                        Subject.user_id == user.id,
                        Subject.deleted_at.is_(None),
                    )
                ).all()
            }
            for subj in payload.subjects:
                clean_name = subj.name.strip()
                if clean_name.lower() in existing_names:
                    continue
                self.db.add(
                    Subject(
                        user_id=user.id,
                        semester_id=semester.id if semester else None,
                        name=clean_name,
                        code=subj.code.strip() if subj.code else None,
                        color=subj.color,
                    )
                )
                existing_names.add(clean_name.lower())

        self.db.commit()
        refreshed = self.repo.get_by_id(user.id)
        assert refreshed is not None
        return refreshed

    async def save_avatar(self, user: User, file: UploadFile) -> User:
        ext = ALLOWED_AVATAR_TYPES.get(file.content_type or "")
        if not ext:
            raise AppError(
                code="INVALID_IMAGE_TYPE",
                message="Avatar must be a PNG, JPEG, or WebP image.",
                status_code=status.HTTP_400_BAD_REQUEST,
            )

        content = await file.read()
        if not content:
            raise AppError(
                code="EMPTY_FILE",
                message="Uploaded file is empty.",
                status_code=status.HTTP_400_BAD_REQUEST,
            )
        if len(content) > settings.max_avatar_bytes:
            raise AppError(
                code="FILE_TOO_LARGE",
                message="Avatar image must be smaller than 2 MB.",
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            )

        avatars_dir = Path(settings.uploads_dir) / "avatars"
        avatars_dir.mkdir(parents=True, exist_ok=True)
        filename = f"{user.id}-{uuid4().hex[:8]}{ext}"
        destination = avatars_dir / filename
        destination.write_bytes(content)

        user.avatar_url = f"/uploads/avatars/{filename}"
        self.db.commit()
        refreshed = self.repo.get_by_id(user.id)
        assert refreshed is not None
        return refreshed
