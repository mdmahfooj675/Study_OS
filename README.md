# STUDY OS

> **Learn Better. Track Progress. Build Your Future.**

Personal Learning, Academic Management & Productivity Operating System built with **React + TypeScript + Vite + Tailwind CSS + FullCalendar + Recharts** and **FastAPI + SQLAlchemy 2.0 + Alembic + PostgreSQL**.

## Implemented Modules (15 / 15 Live)

- **Dashboard**: Real database-computed KPI cards, daily study target progress, weekly bar chart, subject distribution donut, 12-week heatmap, pending tasks, and recent activity feed.
- **My Day**: Focused daily planner, fast add, overdue carry-forward (with explicit confirmation), exam countdowns.
- **Tasks**: Full CRUD, drag-and-drop ordering, search, filters, sorting, duplicate, recurrence, bulk actions.
- **Subjects & Syllabus**: Semesters, subjects, units accordion, topics status (`Not Started` / `Learning` / `Completed` / `Needs Revision`), revision counter, time invested, auto syllabus completion %.
- **Study Timer & Focus**: Persistent Pomodoro & Stopwatch (survives refresh, idempotent `client_token`), interruptions, manual entry, auto-credits topic time.
- **Learning History & Daily Journal**: Reconstruct any past day, Weekly summary, Calendar Month, Search history, and daily reflections (Mood & Focus 1–5).
- **Skills**: Custom categories, topics checklist, practice hours logger, manual proficiency tracking.
- **DSA Tracker**: Multi-platform problem log, attempts, complexity notes, Easy/Medium/Hard analytics, and 12-week contribution heatmap.
- **Projects**: Tech stack, GitHub/Live URLs, milestones, and tasks with auto-calculated completion %.
- **Notes & Knowledge Base**: Markdown editor, categories, tags, search, pin/favorite, `.md` export.
- **Goals & Milestones**: Daily/Weekly/Monthly/Semester/Yearly/Career/Personal goals with progress bars and milestones.
- **Calendar & Spaced Repetition**: FullCalendar v7 (Month/Week/Day/List, Breezy Indigo Light/Dark theme) unified schedule + Day 1/3/7/14/30 revision scheduler.
- **Analytics**: 7D/30D/90D/1Y comparison charts, planned vs actual time, subject/skill/project breakdowns, CSV & Print/PDF export.
- **AI Learning Assistant**: Persisted chat grounded strictly in real database records (zero fabricated history; optional server-side `LLM_API_KEY` support) with approval-gated task proposals.
- **Settings & Backup**: Profile, avatar upload, academic info, `Asia/Kolkata` timezone, theme toggle, **Tasks CSV / Sessions CSV / Full JSON Backup exports**.

## Quick Start (Local Without Docker)

```bash
# Terminal 1 — Backend
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt -r requirements-dev.txt
alembic upgrade head
uvicorn app.main:app --reload --port 8000

# Terminal 2 — Frontend
cd frontend
npm install
npm run dev
```

- Frontend: http://localhost:5173
- Backend API: http://localhost:8000
- OpenAPI Docs: http://localhost:8000/api/docs

## Quick Start (Docker Compose + PostgreSQL 16 + Redis 7)

```bash
cp .env.example .env
docker compose up --build
```

## Verification

- Backend tests (`pytest`): **22 passed** (auth, data isolation, tasks, academics, timer, history, skills, DSA, projects, notes, goals, calendar, spaced repetition, analytics, AI approval gate, CSV/JSON exports).
- Frontend checks: `npm run typecheck`, `npm run test -- --run` (**3 passed**), and `npm run build` all pass cleanly.

## Documentation

- [Architecture](docs/architecture.md)
- [Database Schema (31 Tables)](docs/database-schema.md)
- [API Documentation](docs/api-documentation.md)
- [Design System](docs/design-system.md)
- [Deployment Guide](docs/deployment.md)
