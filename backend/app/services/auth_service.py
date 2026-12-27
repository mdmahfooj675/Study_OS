import logging
from dataclasses import dataclass
from datetime import timedelta

from fastapi import status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.exceptions import AppError
from app.core.security import (
    create_access_token,
    generate_opaque_token,
    hash_password,
    hash_token,
    utc_now,
    verify_password,
    verify_token_hash,
)
from app.models.auth import User
from app.repositories.auth_repo import AuthRepository
from app.repositories.user_repo import UserRepository
from app.utils.timezone import ensure_utc


logger = logging.getLogger("studyos.auth")


@dataclass
class SessionBundle:
    access_token: str
    access_expires_at: object
    refresh_token: str
    csrf_token: str
    user: User


class AuthService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.users = UserRepository(db)
        self.tokens = AuthRepository(db)

    def _issue_session(
        self,
        user: User,
        user_agent: str | None = None,
        ip_address: str | None = None,
    ) -> SessionBundle:
        access_token, access_expires_at = create_access_token(user.id)
        raw_refresh = generate_opaque_token(48)
        raw_csrf = generate_opaque_token(24)
        refresh_expires_at = utc_now() + timedelta(days=settings.refresh_token_expire_days)

        self.tokens.create_refresh_token(
            user_id=user.id,
            token_hash=hash_token(raw_refresh),
            csrf_token_hash=hash_token(raw_csrf),
            expires_at=refresh_expires_at,
            user_agent=user_agent,
            ip_address=ip_address,
        )
        return SessionBundle(
            access_token=access_token,
            access_expires_at=access_expires_at,
            refresh_token=raw_refresh,
            csrf_token=raw_csrf,
            user=user,
        )

    def register(
        self,
        full_name: str,
        email: str,
        password: str,
        user_agent: str | None = None,
        ip_address: str | None = None,
    ) -> SessionBundle:
        existing = self.users.get_by_email(email)
        if existing:
            raise AppError(
                code="EMAIL_ALREADY_EXISTS",
                message="An account with this email already exists.",
                status_code=status.HTTP_409_CONFLICT,
            )

        user = self.users.create_with_preferences(
            email=email,
            password_hash=hash_password(password),
            full_name=full_name,
            default_timezone=settings.default_timezone,
        )
        self.users.update_last_login(user, utc_now())
        bundle = self._issue_session(user, user_agent=user_agent, ip_address=ip_address)
        self.db.commit()
        user = self.users.get_by_id(user.id)
        assert user is not None
        bundle.user = user
        return bundle

    def login(
        self,
        email: str,
        password: str,
        user_agent: str | None = None,
        ip_address: str | None = None,
    ) -> SessionBundle:
        user = self.users.get_by_email(email)
        if not user or not verify_password(password, user.password_hash):
            raise AppError(
                code="INVALID_CREDENTIALS",
                message="Invalid email or password.",
                status_code=status.HTTP_401_UNAUTHORIZED,
            )
        if not user.is_active:
            raise AppError(
                code="ACCOUNT_DISABLED",
                message="This account has been deactivated.",
                status_code=status.HTTP_403_FORBIDDEN,
            )

        self.users.update_last_login(user, utc_now())
        bundle = self._issue_session(user, user_agent=user_agent, ip_address=ip_address)
        self.db.commit()
        return bundle

    def refresh(
        self,
        raw_refresh_token: str | None,
        raw_csrf_token: str | None,
        user_agent: str | None = None,
        ip_address: str | None = None,
    ) -> SessionBundle:
        if not raw_refresh_token:
            raise AppError(
                code="MISSING_REFRESH_TOKEN",
                message="Session expired. Please sign in again.",
                status_code=status.HTTP_401_UNAUTHORIZED,
            )

        record = self.tokens.get_refresh_token_by_hash(hash_token(raw_refresh_token))
        if not record:
            raise AppError(
                code="INVALID_REFRESH_TOKEN",
                message="Invalid session. Please sign in again.",
                status_code=status.HTTP_401_UNAUTHORIZED,
            )

        now = utc_now()
        if record.revoked_at is not None or ensure_utc(record.expires_at) <= now:
            # Possible token reuse: revoke active sessions for safety.
            if record.revoked_at is not None:
                self.tokens.revoke_all_user_refresh_tokens(record.user_id, now)
                self.db.commit()
            raise AppError(
                code="REFRESH_TOKEN_EXPIRED",
                message="Session expired. Please sign in again.",
                status_code=status.HTTP_401_UNAUTHORIZED,
            )

        if not raw_csrf_token or not verify_token_hash(raw_csrf_token, record.csrf_token_hash):
            raise AppError(
                code="INVALID_CSRF_TOKEN",
                message="Invalid CSRF token.",
                status_code=status.HTTP_403_FORBIDDEN,
            )

        user = self.users.get_by_id(record.user_id)
        if not user or not user.is_active:
            raise AppError(
                code="ACCOUNT_DISABLED",
                message="User account is unavailable.",
                status_code=status.HTTP_401_UNAUTHORIZED,
            )

        # Rotate refresh token
        record.revoked_at = now
        bundle = self._issue_session(user, user_agent=user_agent, ip_address=ip_address)
        self.db.commit()
        return bundle

    def logout(self, raw_refresh_token: str | None) -> None:
        if not raw_refresh_token:
            return
        record = self.tokens.get_refresh_token_by_hash(hash_token(raw_refresh_token))
        if record and record.revoked_at is None:
            record.revoked_at = utc_now()
            self.db.commit()

    def request_password_reset(self, email: str) -> str | None:
        user = self.users.get_by_email(email)
        if not user:
            return None

        raw_token = generate_opaque_token(32)
        expires_at = utc_now() + timedelta(minutes=settings.password_reset_expire_minutes)
        self.tokens.create_password_reset_token(
            user_id=user.id,
            token_hash=hash_token(raw_token),
            expires_at=expires_at,
        )
        self.db.commit()
        logger.info("Password reset token generated for user_id=%s", user.id)
        if settings.resend_api_key and settings.email_from:
            from app.services.email_service import send_password_reset_email
            send_password_reset_email(user.email, raw_token)
        # Only return preview token in non-production environments so local flows work without SMTP.
        if settings.environment in ("development", "test"):
            return raw_token
        return None

    def confirm_password_reset(self, raw_token: str, new_password: str) -> None:
        record = self.tokens.get_password_reset_by_hash(hash_token(raw_token))
        now = utc_now()
        if not record or record.used_at is not None or ensure_utc(record.expires_at) <= now:
            raise AppError(
                code="INVALID_RESET_TOKEN",
                message="Password reset link is invalid or has expired.",
                status_code=status.HTTP_400_BAD_REQUEST,
            )

        user = self.users.get_by_id(record.user_id)
        if not user:
            raise AppError(
                code="INVALID_RESET_TOKEN",
                message="Password reset link is invalid or has expired.",
                status_code=status.HTTP_400_BAD_REQUEST,
            )

        user.password_hash = hash_password(new_password)
        record.used_at = now
        self.tokens.revoke_all_user_refresh_tokens(user.id, now)
        self.db.commit()
