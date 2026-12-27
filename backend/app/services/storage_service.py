from pathlib import Path
from uuid import UUID, uuid4

from fastapi import status

from app.core.config import settings
from app.core.exceptions import AppError


def detect_verified_image_ext(content: bytes) -> str | None:
    """Verify actual image magic bytes instead of trusting client Content-Type."""
    if len(content) >= 8 and content[:8] == b"\x89PNG\r\n\x1a\n":
        return ".png"
    if len(content) >= 3 and content[:3] == b"\xff\xd8\xff":
        return ".jpg"
    if len(content) >= 12 and content[:4] == b"RIFF" and content[8:12] == b"WEBP":
        return ".webp"
    return None


def _upload_to_s3(filename: str, content: bytes, content_type: str) -> str:
    if not (
        settings.s3_endpoint_url
        and settings.s3_bucket
        and settings.s3_access_key_id
        and settings.s3_secret_access_key
        and settings.s3_public_base_url
    ):
        raise AppError(
            code="STORAGE_NOT_CONFIGURED",
            message="Persistent object storage is not fully configured on the server.",
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    try:
        import boto3
        from botocore.config import Config
        from botocore.exceptions import BotoCoreError, ClientError
    except ImportError as exc:
        raise AppError(
            code="STORAGE_DRIVER_MISSING",
            message="Object storage driver (boto3) is not installed on the server.",
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        ) from exc

    client = boto3.client(
        "s3",
        endpoint_url=settings.s3_endpoint_url,
        aws_access_key_id=settings.s3_access_key_id,
        aws_secret_access_key=settings.s3_secret_access_key,
        region_name=settings.s3_region or "auto",
        config=Config(signature_version="s3v4"),
    )
    key = f"avatars/{filename}"
    try:
        client.put_object(
            Bucket=settings.s3_bucket,
            Key=key,
            Body=content,
            ContentType=content_type,
            CacheControl="public, max-age=31536000, immutable",
        )
    except (BotoCoreError, ClientError) as exc:
        raise AppError(
            code="STORAGE_UPLOAD_FAILED",
            message="Failed to upload avatar to object storage. Please try again later.",
            status_code=status.HTTP_502_BAD_GATEWAY,
        ) from exc
    return f"{settings.s3_public_base_url.rstrip('/')}/{key}"


def store_avatar(user_id: UUID, content: bytes, content_type: str) -> str:
    """Validate magic bytes and store avatar via configured storage backend."""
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
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
        )

    ext = detect_verified_image_ext(content)
    if not ext:
        raise AppError(
            code="INVALID_IMAGE_TYPE",
            message="Uploaded file is not a valid PNG, JPEG, or WebP image.",
            status_code=status.HTTP_400_BAD_REQUEST,
        )

    verified_mime = {
        ".png": "image/png",
        ".jpg": "image/jpeg",
        ".webp": "image/webp",
    }[ext]
    filename = f"{user_id}-{uuid4().hex[:8]}{ext}"

    if settings.storage_backend == "s3":
        return _upload_to_s3(filename, content, verified_mime)

    # Prevent silent avatar data loss on ephemeral production hosts (e.g. Render).
    if settings.environment == "production" and not settings.allow_local_uploads_in_prod:
        raise AppError(
            code="STORAGE_NOT_CONFIGURED",
            message="Avatar uploads require persistent object storage (Cloudflare R2 / S3) in production.",
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        )

    avatars_dir = Path(settings.uploads_dir) / "avatars"
    avatars_dir.mkdir(parents=True, exist_ok=True)
    destination = avatars_dir / filename
    destination.write_bytes(content)
    return f"/uploads/avatars/{filename}"
