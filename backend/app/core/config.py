from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent.parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    app_name: str = "STUDY OS"
    environment: Literal["development", "test", "staging", "production"] = "development"
    debug: bool = True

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
    default_timezone: str = "Asia/Kolkata"

    database_url: str = f"sqlite:///{(BASE_DIR / 'studyos_dev.db').as_posix()}"
    redis_url: str = ""
    rate_limit_per_minute: int = 120
    auth_rate_limit_per_minute: int = 20

    uploads_dir: str = str(BASE_DIR / "uploads")
    max_avatar_bytes: int = 2 * 1024 * 1024  # 2 MB

    # Optional server-side integrations (never exposed to frontend)
    llm_provider: str = ""
    llm_api_key: str = ""
    llm_model: str = ""
    sentry_dsn: str = ""

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @field_validator("secret_key")
    @classmethod
    def ensure_strong_secret_in_prod(cls, v: str, info) -> str:
        env = info.data.get("environment", "development")
        if env == "production" and "dev-only" in v:
            raise ValueError("A strong SECRET_KEY must be configured in production.")
        return v


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
