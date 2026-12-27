# STUDY OS — Architecture Overview

See the full blueprint for product architecture, module boundaries, security model, and system flow.

## Core Design Principles
1. **Modular Monolith Backend (FastAPI)** + **Feature-Sliced SPA (React + TypeScript + Vite)**.
2. **Strict User Isolation**: Every user-owned table carries a `user_id` UUID FK enforced inside repository queries.
3. **UTC Storage, User-Timezone Bucketing**: All timestamps stored in UTC; day/week/month aggregations computed in `user_preferences.timezone` (default `Asia/Kolkata`).
4. **Zero Fabricated Data**: Every dashboard KPI and chart is calculated live from PostgreSQL records.
5. **Human-in-the-Loop AI**: Backend-only LLM proxy reading real DB state; suggestions require explicit user approval before mutating records.

## System Components
- **Frontend**: React, TypeScript, Vite, Tailwind CSS, Radix UI primitives, Lucide React, React Router, TanStack Query, React Hook Form + Zod, Zustand, Recharts, FullCalendar.
- **Backend**: FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic, Argon2id (`argon2-cffi`), JWT (`PyJWT`), structured JSON logging, rate limiting.
- **Data & Async**: PostgreSQL 16 (production/Docker), Redis 7 + Celery worker/beat for reminders and periodic jobs.
- **Local Test Portability**: Portable SQLAlchemy `Uuid` and `JSON`/`JSONB` column variants allow automated unit/API tests to run on SQLite when PostgreSQL is unavailable locally, while production/Docker targets PostgreSQL 16 natively.
