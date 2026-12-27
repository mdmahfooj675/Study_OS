import csv
import io
from datetime import date
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from fastapi.responses import JSONResponse, StreamingResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.academics import Subject, Topic
from app.models.auth import User
from app.models.growth import CodingProblem, Note, Project, Skill
from app.models.sessions import StudySession
from app.models.strategy import DailyReview, Goal
from app.models.tasks import Task
from app.schemas.intelligence import (
    AIApproveActionRequest,
    AIConversationCreate,
    AIConversationOut,
    AIMessageCreate,
    AIMessageOut,
    AnalyticsOverviewOut,
    WeeklyReviewOut,
    WeeklyReviewUpsert,
)
from app.services.intelligence_service import AIAssistantService, AnalyticsService


router = APIRouter(tags=["Analytics, AI Assistant & Exports"])


# --- Analytics ---
@router.get("/analytics/overview", response_model=AnalyticsOverviewOut)
def get_analytics_overview(
    days: int = Query(default=30, ge=7, le=365),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AnalyticsOverviewOut:
    return AnalyticsService(db, current_user).get_overview(period_days=days)


@router.get("/analytics/weekly-review", response_model=WeeklyReviewOut)
def get_weekly_review(
    week_start: date | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WeeklyReviewOut:
    return AnalyticsService(db, current_user).get_or_build_weekly_review(week_start)


@router.put("/analytics/weekly-review/{week_start}", response_model=WeeklyReviewOut)
def save_weekly_review(
    week_start: date,
    payload: WeeklyReviewUpsert,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WeeklyReviewOut:
    return AnalyticsService(db, current_user).save_weekly_review(week_start, payload.reflection)


# --- AI Learning Assistant ---
@router.get("/ai/conversations", response_model=list[AIConversationOut])
def list_ai_conversations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[AIConversationOut]:
    return [AIConversationOut.model_validate(c) for c in AIAssistantService(db, current_user).list_conversations()]


@router.post("/ai/conversations", response_model=AIConversationOut, status_code=201)
def create_ai_conversation(
    payload: AIConversationCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AIConversationOut:
    return AIConversationOut.model_validate(
        AIAssistantService(db, current_user).create_conversation(payload.title)
    )


@router.get("/ai/conversations/{conversation_id}/messages", response_model=list[AIMessageOut])
def list_ai_messages(
    conversation_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[AIMessageOut]:
    return [
        AIMessageOut.model_validate(m)
        for m in AIAssistantService(db, current_user).list_messages(conversation_id)
    ]


@router.post("/ai/conversations/{conversation_id}/messages")
def send_ai_message(
    conversation_id: UUID,
    payload: AIMessageCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    user_msg, assistant_msg = AIAssistantService(db, current_user).send_message(
        conversation_id, payload.content
    )
    return {
        "user_message": user_msg.model_dump(mode="json"),
        "assistant_message": assistant_msg.model_dump(mode="json"),
    }


@router.post("/ai/actions/approve")
def approve_ai_action(
    payload: AIApproveActionRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    return AIAssistantService(db, current_user).approve_action(payload)


# --- Data Export & Full Backup (Phase 7) ---
@router.get("/export/tasks.csv")
def export_tasks_csv(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StreamingResponse:
    rows = db.scalars(
        select(Task).where(Task.user_id == current_user.id, Task.deleted_at.is_(None))
    ).all()
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["id", "title", "status", "priority", "category", "due_at", "estimated_minutes", "actual_minutes", "completed_at"])
    for t in rows:
        writer.writerow([
            str(t.id), t.title, t.status, t.priority, t.category or "",
            t.due_at.isoformat() if t.due_at else "",
            t.estimated_minutes or "", t.actual_minutes,
            t.completed_at.isoformat() if t.completed_at else "",
        ])
    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="studyos_tasks.csv"'},
    )


@router.get("/export/sessions.csv")
def export_sessions_csv(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StreamingResponse:
    rows = db.scalars(
        select(StudySession).where(StudySession.user_id == current_user.id)
    ).all()
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["id", "session_type", "status", "started_at", "ended_at", "duration_minutes", "description"])
    for s in rows:
        writer.writerow([
            str(s.id), s.session_type, s.status,
            s.started_at.isoformat(),
            s.ended_at.isoformat() if s.ended_at else "",
            s.duration_seconds // 60,
            s.description or "",
        ])
    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="studyos_sessions.csv"'},
    )


@router.get("/export/full-json")
def export_full_json(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> JSONResponse:
    def _dump(rows, fields):
        out = []
        for r in rows:
            item = {}
            for f in fields:
                v = getattr(r, f)
                item[f] = v.isoformat() if hasattr(v, "isoformat") else (str(v) if isinstance(v, UUID) else v)
            out.append(item)
        return out

    data = {
        "user": {
            "email": current_user.email,
            "full_name": current_user.full_name,
            "institution": current_user.institution,
            "degree": current_user.degree,
            "branch": current_user.branch,
            "current_semester": current_user.current_semester,
        },
        "tasks": _dump(
            db.scalars(select(Task).where(Task.user_id == current_user.id, Task.deleted_at.is_(None))).all(),
            ["id", "title", "description", "priority", "status", "due_at", "estimated_minutes", "actual_minutes", "completed_at"],
        ),
        "subjects": _dump(
            db.scalars(select(Subject).where(Subject.user_id == current_user.id, Subject.deleted_at.is_(None))).all(),
            ["id", "name", "code", "color", "exam_date"],
        ),
        "topics": _dump(
            db.scalars(select(Topic).where(Topic.user_id == current_user.id, Topic.deleted_at.is_(None))).all(),
            ["id", "subject_id", "name", "status", "time_invested_minutes", "revision_count", "notes"],
        ),
        "study_sessions": _dump(
            db.scalars(select(StudySession).where(StudySession.user_id == current_user.id)).all(),
            ["id", "session_type", "status", "started_at", "ended_at", "duration_seconds", "description"],
        ),
        "skills": _dump(
            db.scalars(select(Skill).where(Skill.user_id == current_user.id, Skill.deleted_at.is_(None))).all(),
            ["id", "name", "category", "proficiency", "status", "practice_minutes"],
        ),
        "coding_problems": _dump(
            db.scalars(select(CodingProblem).where(CodingProblem.user_id == current_user.id, CodingProblem.deleted_at.is_(None))).all(),
            ["id", "title", "platform", "topic", "difficulty", "status", "solved_at"],
        ),
        "projects": _dump(
            db.scalars(select(Project).where(Project.user_id == current_user.id, Project.deleted_at.is_(None))).all(),
            ["id", "name", "category", "status", "tech_stack", "completion_pct", "github_url", "live_url"],
        ),
        "notes": _dump(
            db.scalars(select(Note).where(Note.user_id == current_user.id, Note.deleted_at.is_(None))).all(),
            ["id", "title", "category", "content_markdown", "is_pinned", "is_favorite"],
        ),
        "goals": _dump(
            db.scalars(select(Goal).where(Goal.user_id == current_user.id, Goal.deleted_at.is_(None))).all(),
            ["id", "title", "category", "target_value", "current_value", "unit", "deadline", "status"],
        ),
        "daily_reviews": _dump(
            db.scalars(select(DailyReview).where(DailyReview.user_id == current_user.id)).all(),
            ["review_date", "reflection", "mood_score", "focus_score"],
        ),
    }
    return JSONResponse(
        content=data,
        headers={"Content-Disposition": 'attachment; filename="studyos_backup.json"'},
    )
