from fastapi import APIRouter, Depends, Header, Request, Response, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import settings
from app.core.database import get_db
from app.core.exceptions import AppError
from app.core.rate_limit import rate_limiter
from app.models.auth import User
from app.schemas.auth import (
    AuthTokenResponse,
    LoginRequest,
    MessageResponse,
    PasswordResetConfirm,
    PasswordResetRequest,
    RegisterRequest,
)
from app.schemas.user import UserOut
from app.services.auth_service import AuthService, SessionBundle


router = APIRouter(prefix="/auth", tags=["Authentication"])


def _client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def _enforce_auth_rate_limit(request: Request, action: str) -> None:
    key = f"auth:{action}:{_client_ip(request)}"
    allowed, retry_after = rate_limiter.is_allowed(
        key, limit=settings.auth_rate_limit_per_minute, window_seconds=60
    )
    if not allowed:
        raise AppError(
            code="RATE_LIMITED",
            message=f"Too many requests. Please retry in {retry_after}s.",
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            details={"retry_after_seconds": retry_after},
        )


def _set_auth_cookies(response: Response, bundle: SessionBundle) -> None:
    max_age = settings.refresh_token_expire_days * 24 * 60 * 60
    response.set_cookie(
        key=settings.refresh_cookie_name,
        value=bundle.refresh_token,
        max_age=max_age,
        httponly=True,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
        path="/api/v1/auth",
    )
    response.set_cookie(
        key=settings.csrf_cookie_name,
        value=bundle.csrf_token,
        max_age=max_age,
        httponly=False,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
        path="/",
    )


def _clear_auth_cookies(response: Response) -> None:
    response.delete_cookie(key=settings.refresh_cookie_name, path="/api/v1/auth")
    response.delete_cookie(key=settings.csrf_cookie_name, path="/")


def _to_token_response(bundle: SessionBundle) -> AuthTokenResponse:
    return AuthTokenResponse(
        access_token=bundle.access_token,
        expires_at=bundle.access_expires_at,
        csrf_token=bundle.csrf_token,
        user=UserOut.model_validate(bundle.user),
    )


@router.post("/register", response_model=AuthTokenResponse, status_code=status.HTTP_201_CREATED)
def register(
    payload: RegisterRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> AuthTokenResponse:
    _enforce_auth_rate_limit(request, "register")
    bundle = AuthService(db).register(
        full_name=payload.full_name,
        email=str(payload.email),
        password=payload.password,
        user_agent=request.headers.get("user-agent"),
        ip_address=_client_ip(request),
    )
    _set_auth_cookies(response, bundle)
    return _to_token_response(bundle)


@router.post("/login", response_model=AuthTokenResponse)
def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> AuthTokenResponse:
    _enforce_auth_rate_limit(request, "login")
    bundle = AuthService(db).login(
        email=str(payload.email),
        password=payload.password,
        user_agent=request.headers.get("user-agent"),
        ip_address=_client_ip(request),
    )
    _set_auth_cookies(response, bundle)
    return _to_token_response(bundle)


@router.post("/refresh", response_model=AuthTokenResponse)
def refresh_session(
    request: Request,
    response: Response,
    x_csrf_token: str | None = Header(default=None, alias="X-CSRF-Token"),
    db: Session = Depends(get_db),
) -> AuthTokenResponse:
    raw_refresh = request.cookies.get(settings.refresh_cookie_name)
    # Require explicit X-CSRF-Token header (double-submit defense; never fall back to cookie alone).
    bundle = AuthService(db).refresh(
        raw_refresh_token=raw_refresh,
        raw_csrf_token=x_csrf_token,
        user_agent=request.headers.get("user-agent"),
        ip_address=_client_ip(request),
    )
    _set_auth_cookies(response, bundle)
    return _to_token_response(bundle)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> Response:
    raw_refresh = request.cookies.get(settings.refresh_cookie_name)
    AuthService(db).logout(raw_refresh)
    _clear_auth_cookies(response)
    response.status_code = status.HTTP_204_NO_CONTENT
    return response


@router.post("/password-reset/request", response_model=MessageResponse)
def request_password_reset(
    payload: PasswordResetRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> MessageResponse:
    _enforce_auth_rate_limit(request, "reset")
    preview = AuthService(db).request_password_reset(str(payload.email))
    return MessageResponse(
        message="If an account matches that email, password reset instructions have been issued.",
        reset_token_preview=preview,
    )


@router.post("/password-reset/confirm", response_model=MessageResponse)
def confirm_password_reset(
    payload: PasswordResetConfirm,
    request: Request,
    db: Session = Depends(get_db),
) -> MessageResponse:
    _enforce_auth_rate_limit(request, "reset_confirm")
    AuthService(db).confirm_password_reset(payload.token, payload.new_password)
    return MessageResponse(message="Password updated successfully. Please sign in again.")


@router.get("/me", response_model=UserOut)
def get_auth_me(current_user: User = Depends(get_current_user)) -> UserOut:
    return UserOut.model_validate(current_user)
