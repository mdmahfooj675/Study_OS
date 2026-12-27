from datetime import datetime
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.models.auth import User, UserPreference


class UserRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_by_id(self, user_id: UUID) -> User | None:
        # User.preferences is a strict 1:1 relationship (user_id UNIQUE, uselist=False),
        # so joinedload safely fetches both in a single LEFT OUTER JOIN round-trip.
        stmt = (
            select(User)
            .options(joinedload(User.preferences))
            .where(User.id == user_id)
        )
        return self.db.scalar(stmt)

    def get_by_email(self, email: str) -> User | None:
        stmt = (
            select(User)
            .options(joinedload(User.preferences))
            .where(User.email == email.lower().strip())
        )
        return self.db.scalar(stmt)

    def create_with_preferences(
        self,
        email: str,
        password_hash: str,
        full_name: str,
        default_timezone: str,
    ) -> User:
        user = User(
            email=email.lower().strip(),
            password_hash=password_hash,
            full_name=full_name.strip(),
        )
        pref = UserPreference(timezone=default_timezone)
        user.preferences = pref
        self.db.add(user)
        self.db.flush()
        return user

    def update_last_login(self, user: User, when: datetime) -> None:
        user.last_login_at = when
        self.db.add(user)
