from fastapi import APIRouter

from app.api.v1 import academics, auth, dashboard, growth, health, history, intelligence, productivity, sessions, tasks, tasks_quick, users


api_router = APIRouter(prefix="/api/v1")
api_router.include_router(health.router)
api_router.include_router(auth.router)
api_router.include_router(users.router)
api_router.include_router(dashboard.router)
# Register quick routes before /tasks/{task_id} so /tasks/quick matches cleanly
api_router.include_router(tasks_quick.router)
api_router.include_router(tasks.router)
api_router.include_router(academics.router)
api_router.include_router(sessions.router)
api_router.include_router(history.router)
api_router.include_router(growth.router)
api_router.include_router(productivity.router)
api_router.include_router(intelligence.router)
