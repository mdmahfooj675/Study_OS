import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.core.config import Settings, normalize_database_url, settings
from app.services.storage_service import detect_verified_image_ext, store_avatar
from app.core.exceptions import AppError
from tests.conftest import register_user


def test_postgres_url_normalization_for_psycopg3() -> None:
    assert (
        normalize_database_url("postgres://user:p%40ss@ep-cool.neon.tech/studyos?sslmode=require")
        == "postgresql+psycopg://user:p%40ss@ep-cool.neon.tech/studyos?sslmode=require"
    )
    assert (
        normalize_database_url("postgresql://user:pass@localhost:5432/studyos")
        == "postgresql+psycopg://user:pass@localhost:5432/studyos"
    )
    assert (
        normalize_database_url("postgresql+psycopg://user:pass@localhost:5432/studyos")
        == "postgresql+psycopg://user:pass@localhost:5432/studyos"
    )


def test_production_settings_validators() -> None:
    with pytest.raises(ValidationError):
        Settings(
            environment="production",
            secret_key="dev-only-insecure-secret-key-change-me-in-production-64chars!",
            cookie_secure=True,
        )
    with pytest.raises(ValidationError):
        Settings(
            environment="production",
            secret_key="a" * 48,
            cookie_secure=False,
        )
    prod = Settings(environment="production", secret_key="a" * 48, cookie_secure=True)
    assert prod.docs_enabled is False
    assert prod.debug is False


def test_refresh_requires_explicit_csrf_header_and_detects_token_reuse(client: TestClient) -> None:
    reg = register_user(client, email="csrf@example.com")
    csrf = reg["csrf_token"]
    old_refresh = client.cookies.get(settings.refresh_cookie_name)
    assert old_refresh is not None

    # Missing X-CSRF-Token header MUST fail even though studyos_csrf cookie is present
    missing_csrf = client.post("/api/v1/auth/refresh")
    assert missing_csrf.status_code == 403
    assert missing_csrf.json()["error"]["code"] == "INVALID_CSRF_TOKEN"

    # Wrong X-CSRF-Token MUST fail
    wrong_csrf = client.post("/api/v1/auth/refresh", headers={"X-CSRF-Token": "wrong-token"})
    assert wrong_csrf.status_code == 403

    # Valid refresh rotates refresh token
    rotated = client.post("/api/v1/auth/refresh", headers={"X-CSRF-Token": csrf})
    assert rotated.status_code == 200
    new_csrf = rotated.json()["csrf_token"]
    assert new_csrf != csrf

    # Reusing the OLD revoked refresh token fails AND revokes the new session too
    client.cookies.set(settings.refresh_cookie_name, old_refresh, path="/api/v1/auth")
    reuse = client.post("/api/v1/auth/refresh", headers={"X-CSRF-Token": csrf})
    assert reuse.status_code == 401


def test_cross_user_optional_foreign_key_isolation(client: TestClient) -> None:
    alice = register_user(client, email="fk_alice@example.com")
    bob = register_user(client, email="fk_bob@example.com")
    alice_h = {"Authorization": f"Bearer {alice['access_token']}"}
    bob_h = {"Authorization": f"Bearer {bob['access_token']}"}

    # Create Alice's private resources
    subj = client.post("/api/v1/subjects", headers=alice_h, json={"name": "Alice Subj"}).json()
    skill = client.post("/api/v1/skills", headers=alice_h, json={"name": "Alice Skill", "category": "CS"}).json()
    proj = client.post("/api/v1/projects", headers=alice_h, json={"name": "Alice Project"}).json()
    proj_with_ms = client.post(
        f"/api/v1/projects/{proj['id']}/milestones",
        headers=alice_h,
        json={"title": "Alice Milestone"},
    ).json()
    ms_id = proj_with_ms["milestones"][0]["id"]
    task = client.post("/api/v1/tasks", headers=alice_h, json={"title": "Alice Task"}).json()

    # Bob creates his own project to test milestone mismatch/ownership
    bob_proj = client.post("/api/v1/projects", headers=bob_h, json={"name": "Bob Project"}).json()

    # Bob CANNOT reference Alice's skill/project on tasks
    assert client.post("/api/v1/tasks", headers=bob_h, json={"title": "Sneak", "skill_id": skill["id"]}).status_code == 404
    assert client.post("/api/v1/tasks", headers=bob_h, json={"title": "Sneak", "project_id": proj["id"]}).status_code == 404

    # Bob CANNOT reference Alice's skill/project/task on study sessions
    assert client.post("/api/v1/sessions/start", headers=bob_h, json={"session_type": "focus", "skill_id": skill["id"]}).status_code == 404
    assert client.post("/api/v1/sessions/start", headers=bob_h, json={"session_type": "focus", "project_id": proj["id"]}).status_code == 404
    assert client.post("/api/v1/sessions/start", headers=bob_h, json={"session_type": "focus", "task_id": task["id"]}).status_code == 404

    # Bob CANNOT reference Alice's subject/skill/project on notes
    assert client.post("/api/v1/notes", headers=bob_h, json={"title": "Sneak", "subject_id": subj["id"]}).status_code == 404
    assert client.post("/api/v1/notes", headers=bob_h, json={"title": "Sneak", "skill_id": skill["id"]}).status_code == 404
    assert client.post("/api/v1/notes", headers=bob_h, json={"title": "Sneak", "project_id": proj["id"]}).status_code == 404

    # Bob CANNOT attach Alice's milestone to Bob's project task
    assert client.post(
        f"/api/v1/projects/{bob_proj['id']}/tasks",
        headers=bob_h,
        json={"title": "Sneak Task", "milestone_id": ms_id},
    ).status_code == 404


def test_avatar_magic_byte_validation_and_prod_guard(client: TestClient, monkeypatch) -> None:
    auth = register_user(client, email="avatar@example.com")
    headers = {"Authorization": f"Bearer {auth['access_token']}"}

    # Valid PNG signature passes magic-byte check
    valid_png = b"\x89PNG\r\n\x1a\n" + b"\x00" * 32
    assert detect_verified_image_ext(valid_png) == ".png"
    assert detect_verified_image_ext(b"<script>alert(1)</script>") is None

    # Spoofed Content-Type: image/png with HTML bytes MUST be rejected
    spoof = client.post(
        "/api/v1/users/me/avatar",
        headers=headers,
        files={"file": ("evil.png", b"<html><script>alert(1)</script></html>", "image/png")},
    )
    assert spoof.status_code == 400
    assert spoof.json()["error"]["code"] == "INVALID_IMAGE_TYPE"

    # In production without S3/R2, local avatar upload fails honestly with 503
    monkeypatch.setattr(settings, "environment", "production")
    monkeypatch.setattr(settings, "storage_backend", "local")
    monkeypatch.setattr(settings, "allow_local_uploads_in_prod", False)
    with pytest.raises(AppError) as exc_info:
        store_avatar(user_id=auth["user"]["id"], content=valid_png, content_type="image/png")
    assert exc_info.value.status_code == 503
    assert exc_info.value.code == "STORAGE_NOT_CONFIGURED"


def test_prod_hides_reset_token_sets_hsts_and_honest_ai_mode(client: TestClient, monkeypatch) -> None:
    auth = register_user(client, email="prodcheck@example.com")
    headers = {"Authorization": f"Bearer {auth['access_token']}"}

    monkeypatch.setattr(settings, "environment", "production")
    monkeypatch.setattr(settings, "llm_api_key", "fake-key-for-mode-test")

    reset = client.post("/api/v1/auth/password-reset/request", json={"email": "prodcheck@example.com"})
    assert reset.status_code == 200
    assert reset.json()["reset_token_preview"] is None
    assert "strict-transport-security" in {k.lower() for k in reset.headers.keys()}

    conv = client.post("/api/v1/ai/conversations", headers=headers, json={"title": "Check"}).json()
    reply = client.post(
        f"/api/v1/ai/conversations/{conv['id']}/messages",
        headers=headers,
        json={"content": "Give me my weekly review"},
    ).json()
    assert reply["assistant_message"]["context_sources"]["mode"] == "local_db_engine"
    assert reply["assistant_message"]["context_sources"]["llm_configured"] is True


def test_s3_avatar_upload_with_mocked_boto3(monkeypatch) -> None:
    from unittest.mock import MagicMock
    from uuid import uuid4

    valid_png = b"\x89PNG\r\n\x1a\n" + b"\x00" * 32
    mock_client = MagicMock()
    mock_boto3_client = MagicMock(return_value=mock_client)

    monkeypatch.setattr(settings, "storage_backend", "s3")
    monkeypatch.setattr(settings, "s3_endpoint_url", "https://example.r2.cloudflarestorage.com")
    monkeypatch.setattr(settings, "s3_bucket", "studyos-avatars")
    monkeypatch.setattr(settings, "s3_region", "auto")
    monkeypatch.setattr(settings, "s3_access_key_id", "test-access-key")
    monkeypatch.setattr(settings, "s3_secret_access_key", "test-secret-key")
    monkeypatch.setattr(settings, "s3_public_base_url", "https://cdn.example.com/")

    import boto3
    monkeypatch.setattr(boto3, "client", mock_boto3_client)

    uid = uuid4()
    url = store_avatar(user_id=uid, content=valid_png, content_type="image/png")

    assert url.startswith("https://cdn.example.com/avatars/")
    assert url.endswith(".png")
    mock_client.put_object.assert_called_once()
    kwargs = mock_client.put_object.call_args.kwargs
    assert kwargs["Bucket"] == "studyos-avatars"
    assert kwargs["ContentType"] == "image/png"
    assert kwargs["Body"] == valid_png
    assert kwargs["Key"].startswith(f"avatars/{uid}-")

    # Missing S3 env var fails safely with 503
    monkeypatch.setattr(settings, "s3_bucket", "")
    with pytest.raises(AppError) as exc_info:
        store_avatar(user_id=uid, content=valid_png, content_type="image/png")
    assert exc_info.value.status_code == 503
    assert exc_info.value.code == "STORAGE_NOT_CONFIGURED"


def test_user_repo_joinedload_uses_single_query(client: TestClient, db_session) -> None:
    from uuid import UUID
    from sqlalchemy import event
    from app.repositories.user_repo import UserRepository

    reg = register_user(client, email="joined@example.com")
    uid = UUID(reg["user"]["id"])
    db_session.expunge_all()

    statements: list[str] = []

    def _count_queries(_conn, _cursor, statement, _params, _context, _executemany):
        if statement.lstrip().upper().startswith("SELECT"):
            statements.append(statement)

    engine = db_session.get_bind()
    event.listen(engine, "before_cursor_execute", _count_queries)
    try:
        user_by_id = UserRepository(db_session).get_by_id(uid)
        assert user_by_id is not None
        assert user_by_id.preferences is not None
        assert user_by_id.preferences.timezone == "Asia/Kolkata"
        assert len(statements) == 1

        statements.clear()
        db_session.expunge_all()

        user_by_email = UserRepository(db_session).get_by_email("joined@example.com")
        assert user_by_email is not None
        assert user_by_email.preferences is not None
        assert len(statements) == 1
    finally:
        event.remove(engine, "before_cursor_execute", _count_queries)
