from fastapi.testclient import TestClient

from tests.conftest import register_user


def test_health_and_readiness(client: TestClient) -> None:
    health = client.get("/api/v1/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"

    ready = client.get("/api/v1/ready")
    assert ready.status_code == 200
    assert ready.json()["database"] == "ok"


def test_register_sets_defaults_and_rejects_duplicate(client: TestClient) -> None:
    data = register_user(client, email="student@example.com", full_name="Priya Verma")
    assert data["user"]["email"] == "student@example.com"
    assert data["user"]["preferences"]["timezone"] == "Asia/Kolkata"
    assert data["user"]["onboarding_completed"] is False
    assert "access_token" in data
    assert "csrf_token" in data

    dup = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Priya Two",
            "email": "student@example.com",
            "password": "AnotherStrongPassword1!",
        },
    )
    assert dup.status_code == 409
    assert dup.json()["error"]["code"] == "EMAIL_ALREADY_EXISTS"


def test_login_refresh_and_logout_lifecycle(client: TestClient) -> None:
    register_user(client, email="rohan@example.com", password="SecurePassword123")

    bad_login = client.post(
        "/api/v1/auth/login",
        json={"email": "rohan@example.com", "password": "WrongPassword"},
    )
    assert bad_login.status_code == 401
    assert bad_login.json()["error"]["code"] == "INVALID_CREDENTIALS"

    login = client.post(
        "/api/v1/auth/login",
        json={"email": "rohan@example.com", "password": "SecurePassword123"},
    )
    assert login.status_code == 200
    csrf_token = login.json()["csrf_token"]
    access_token = login.json()["access_token"]

    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {access_token}"})
    assert me.status_code == 200
    assert me.json()["email"] == "rohan@example.com"

    # Refresh rotates token and issues a new access token
    refreshed = client.post("/api/v1/auth/refresh", headers={"X-CSRF-Token": csrf_token})
    assert refreshed.status_code == 200
    assert refreshed.json()["access_token"]

    # Logout revokes session
    logout = client.post("/api/v1/auth/logout")
    assert logout.status_code == 204

    after_logout = client.post("/api/v1/auth/refresh", headers={"X-CSRF-Token": refreshed.json()["csrf_token"]})
    assert after_logout.status_code == 401


def test_password_reset_flow(client: TestClient) -> None:
    register_user(client, email="reset@example.com", password="OldPassword123!")

    req = client.post("/api/v1/auth/password-reset/request", json={"email": "reset@example.com"})
    assert req.status_code == 200
    reset_token = req.json()["reset_token_preview"]
    assert reset_token is not None

    confirm = client.post(
        "/api/v1/auth/password-reset/confirm",
        json={"token": reset_token, "new_password": "NewPassword456!"},
    )
    assert confirm.status_code == 200

    # Reusing the same reset token must fail
    reuse = client.post(
        "/api/v1/auth/password-reset/confirm",
        json={"token": reset_token, "new_password": "AnotherPassword789!"},
    )
    assert reuse.status_code == 400

    # Old password fails, new password succeeds
    old_login = client.post(
        "/api/v1/auth/login",
        json={"email": "reset@example.com", "password": "OldPassword123!"},
    )
    assert old_login.status_code == 401

    new_login = client.post(
        "/api/v1/auth/login",
        json={"email": "reset@example.com", "password": "NewPassword456!"},
    )
    assert new_login.status_code == 200


def test_protected_route_requires_auth(client: TestClient) -> None:
    resp = client.get("/api/v1/dashboard/summary")
    assert resp.status_code == 401
