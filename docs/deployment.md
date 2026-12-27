# STUDY OS — Deployment Guide

## Local Development (Docker Compose)
1. Copy `.env.example` to `.env` and set strong random values for `SECRET_KEY` and `POSTGRES_PASSWORD`.
2. Start all services:
   ```bash
   docker compose up --build
   ```
3. Services:
   - Frontend: `http://localhost:5173`
   - Backend API: `http://localhost:8000`
   - Swagger Docs: `http://localhost:8000/api/docs`
   - PostgreSQL 16: `localhost:5432`
   - Redis 7: `localhost:6379`

## Local Development (Without Docker)
### Backend
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt -r requirements-dev.txt
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```
### Frontend
```bash
cd frontend
npm install
npm run dev
```

## Production Targets
- **Frontend**: Vercel or Cloudflare Pages (`npm run build`, output `dist/`, env `VITE_API_BASE_URL`).
- **Backend**: Render, Railway, or Fly.io using `backend/Dockerfile` (`alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port $PORT`).
- **Database**: Managed PostgreSQL 16 with automated daily snapshots and PITR.
- **Redis**: Managed Redis for rate limiting and Celery workers.
- **Monitoring**: Configure `SENTRY_DSN` and scrape `/api/v1/health` + `/api/v1/ready`.
- **Secrets**: Never commit `.env` files or API keys. Keep LLM API keys strictly on the backend.
