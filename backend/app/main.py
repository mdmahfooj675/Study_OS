import logging
import time
from pathlib import Path
from uuid import uuid4

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from app.api.v1.router import api_router
from app.core.config import settings
from app.core.exceptions import register_exception_handlers
from app.core.logging import configure_logging
from app.core.rate_limit import rate_limiter


logger = logging.getLogger("studyos.http")


def create_app() -> FastAPI:
    configure_logging(debug=settings.debug)

    app = FastAPI(
        title=settings.app_name,
        description="Personal Learning, Academic Management & Productivity Operating System",
        version="0.1.0",
        docs_url="/api/docs" if settings.docs_enabled else None,
        redoc_url="/api/redoc" if settings.docs_enabled else None,
        openapi_url="/api/openapi.json" if settings.docs_enabled else None,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "X-CSRF-Token", "X-Request-ID"],
    )

    @app.middleware("http")
    async def request_context_and_security_headers(request: Request, call_next):
        request_id = request.headers.get("x-request-id") or str(uuid4())
        request.state.request_id = request_id
        start = time.perf_counter()

        # Global API rate limit (exempt health/readiness probes)
        if request.url.path.startswith("/api/v1/") and request.url.path not in (
            "/api/v1/health",
            "/api/v1/ready",
        ):
            forwarded = request.headers.get("x-forwarded-for")
            client_ip = (
                forwarded.split(",")[0].strip()
                if forwarded
                else (request.client.host if request.client else "unknown")
            )
            allowed, retry_after = rate_limiter.is_allowed(
                f"global:{client_ip}",
                limit=settings.rate_limit_per_minute,
                window_seconds=60,
            )
            if not allowed:
                return JSONResponse(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    headers={"Retry-After": str(retry_after), "X-Request-ID": request_id},
                    content={
                        "error": {
                            "code": "RATE_LIMITED",
                            "message": f"Too many requests. Please retry in {retry_after}s.",
                            "details": {"retry_after_seconds": retry_after},
                            "request_id": request_id,
                        }
                    },
                )

        response = await call_next(request)
        duration_ms = round((time.perf_counter() - start) * 1000, 1)

        response.headers["X-Request-ID"] = request_id
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"

        forwarded_proto = request.headers.get("x-forwarded-proto", "")
        if settings.environment == "production" or request.url.scheme == "https" or forwarded_proto == "https":
            response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"

        if request.url.path != "/api/v1/health":
            logger.info(
                "%s %s -> %s (%.1fms) rid=%s",
                request.method,
                request.url.path,
                response.status_code,
                duration_ms,
                request_id,
            )
        return response

    register_exception_handlers(app)
    app.include_router(api_router)

    if settings.storage_backend == "local":
        uploads_path = Path(settings.uploads_dir)
        (uploads_path / "avatars").mkdir(parents=True, exist_ok=True)
        app.mount("/uploads", StaticFiles(directory=str(uploads_path)), name="uploads")

    return app


app = create_app()
