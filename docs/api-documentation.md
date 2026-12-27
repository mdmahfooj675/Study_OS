# STUDY OS — API Documentation

Interactive OpenAPI/Swagger documentation is served by FastAPI at:
- Swagger UI: `http://localhost:8000/api/docs`
- ReDoc: `http://localhost:8000/api/redoc`
- OpenAPI JSON: `http://localhost:8000/api/openapi.json`

## Conventions
- Version prefix: `/api/v1`
- Authentication: `Authorization: Bearer <access_token>` (15 min TTL)
- Refresh rotation: `POST /api/v1/auth/refresh` using `HttpOnly` cookie + `X-CSRF-Token` header
- Standard error envelope:
```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Human readable message",
    "details": {},
    "request_id": "uuid"
  }
}
```

## Phase 1 Endpoints (Implemented)
- `GET /api/v1/health` — Service liveness
- `GET /api/v1/ready` — Database readiness check
- `POST /api/v1/auth/register` — Account creation + session tokens
- `POST /api/v1/auth/login` — Email/password login
- `POST /api/v1/auth/refresh` — Rotate refresh token
- `POST /api/v1/auth/logout` — Revoke refresh token
- `POST /api/v1/auth/password-reset/request` — Request reset token
- `POST /api/v1/auth/password-reset/confirm` — Reset password & revoke sessions
- `GET /api/v1/auth/me` — Current user + preferences
- `GET /api/v1/users/me` — Profile details
- `PATCH /api/v1/users/me` — Update profile
- `GET /api/v1/users/me/preferences` — Read preferences
- `PATCH /api/v1/users/me/preferences` — Update preferences
- `POST /api/v1/users/me/onboarding` — Complete onboarding (profile + prefs + optional subjects)
- `POST /api/v1/users/me/avatar` — Upload validated profile avatar
- `GET /api/v1/dashboard/summary` — Real DB-aggregated dashboard metrics, charts, and activity feed
- `GET /api/v1/tasks/quick`, `POST /api/v1/tasks/quick` — Quick-add task endpoints wired to the `tasks` table (expanded in Phase 2)
