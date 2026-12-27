from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent.parent.parent


def normalize_database_url(url: str) -> str:
    """Normalize PostgreSQL URLs to SQLAlchemy psycopg v3 driver scheme."""
    cleaned = url.strip()
    if cleaned.startswith("postgres://"):
        return "postgresql+psycopg://" + cleaned[len("postgres://") :]
    if cleaned.startswith("postgresql://"):
        return "postgresql+psycopg://" + cleaned[len("postgresql://") :]
    return cleaned


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    app_name: str = "STUDY OS"
    environment: Literal["development", "test", "staging", "production"] = "development"
    debug: bool = False
    enable_api_docs: bool | None = None

    secret_key: str = Field(
        default="dev-only-insecure-secret-key-change-me-in-production-64chars!",
        min_length=32,
    )
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 15
    refresh_token_expire_days: int = 14
    password_reset_expire_minutes: int = 30

    refresh_cookie_name: str = "studyos_refresh"
    csrf_cookie_name: str = "studyos_csrf"
    cookie_secure: bool = False
    cookie_samesite: Literal["lax", "strict", "none"] = "lax"

    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    frontend_url: str = "http://localhost:5173"
    default_timezone: str = "Asia/Kolkata"

    database_url: str = f"sqlite:///{(BASE_DIR / 'studyos_dev.db').as_posix()}"
    redis_url: str = ""
    rate_limit_per_minute: int = 120
    auth_rate_limit_per_minute: int = 20

    # Avatar / File Storage ("local" for dev, "s3" for Cloudflare R2 / AWS S3 / Supabase S3)
    storage_backend: Literal["local", "s3"] = "local"
    allow_local_uploads_in_prod: bool = False
    uploads_dir: str = str(BASE_DIR / "uploads")
    max_avatar_bytes: int = 2 * 1024 * 1024  # 2 MB
    s3_endpoint_url: str = ""
    s3_bucket: str = ""
    s3_region: str = "auto"
    s3_access_key_id: str = ""
    s3_secret_access_key: str = ""
    s3_public_base_url: str = ""

    # Password Reset Email (Resend HTTPS API)
    resend_api_key: str = ""
    email_from: str = ""

    # Optional server-side integrations (never exposed to frontend)
    llm_provider: str = ""
    llm_api_key: str = ""
    llm_model: str = ""
    sentry_dsn: str = ""

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def docs_enabled(self) -> bool:
        if self.enable_api_docs is not None:
            return self.enable_api_docs
        return self.environment != "production"

    @field_validator("database_url", mode="before")
    @classmethod
    def normalize_db_url(cls, v: str) -> str:
        if isinstance(v, str):
            return normalize_database_url(v)
        return v

    @field_validator("secret_key")
    @classmethod
    def ensure_strong_secret_in_prod(cls, v: str, info) -> str:
        env = info.data.get("environment", "development")
        if env == "production" and ("dev-only" in v or "replace-with" in v):
            raise ValueError("A strong SECRET_KEY must be configured in production.")
        return v

    @field_validator("cookie_secure")
    @classmethod
    def ensure_secure_cookies_in_prod(cls, v: bool, info) -> bool:
        env = info.data.get("environment", "development")
        if env == "production" and not v:
            raise ValueError("COOKIE_SECURE must be true in production.")
        return v


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
