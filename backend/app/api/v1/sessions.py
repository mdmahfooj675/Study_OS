from uuid import UUID

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.auth import User
from app.schemas.session import (
    InterruptionCreate,
    InterruptionOut,
    SessionManualCreate,
    SessionStartRequest,
    SessionStopRequest,
    SessionUpdateRequest,
    StudySessionOut,
)
from app.services.session_service import SessionService


router = APIRouter(prefix="/sessions", tags=["Study Timer & Sessions"])


@router.get("/active", response_model=StudySessionOut | None)
def get_active_session(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StudySessionOut | None:
    return SessionService(db, current_user).get_active_session()


@router.post("/start", response_model=StudySessionOut, status_code=status.HTTP_201_CREATED)
def start_session(
    payload: SessionStartRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StudySessionOut:
    return SessionService(db, current_user).start_session(payload)


@router.post("/manual", response_model=StudySessionOut, status_code=status.HTTP_201_CREATED)
def add_manual_session(
    payload: SessionManualCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StudySessionOut:
    return SessionService(db, current_user).add_manual_session(payload)


@router.get("", response_model=list[StudySessionOut])
def list_sessions(
    limit: int = Query(default=50, ge=1, le=200),
    subject_id: UUID | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[StudySessionOut]:
    return SessionService(db, current_user).list_sessions(limit=limit, subject_id=subject_id)


@router.post("/{session_id}/pause", response_model=StudySessionOut)
def pause_session(
    session_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StudySessionOut:
    return SessionService(db, current_user).pause_session(session_id)


@router.post("/{session_id}/resume", response_model=StudySessionOut)
def resume_session(
    session_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StudySessionOut:
    return SessionService(db, current_user).resume_session(session_id)


@router.post("/{session_id}/stop", response_model=StudySessionOut)
def stop_session(
    session_id: UUID,
    payload: SessionStopRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StudySessionOut:
    return SessionService(db, current_user).stop_session(session_id, payload)


@router.post("/{session_id}/interruptions", response_model=InterruptionOut, status_code=status.HTTP_201_CREATED)
def log_interruption(
    session_id: UUID,
    payload: InterruptionCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> InterruptionOut:
    return SessionService(db, current_user).log_interruption(session_id, payload)


@router.patch("/{session_id}", response_model=StudySessionOut)
def update_session(
    session_id: UUID,
    payload: SessionUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StudySessionOut:
    return SessionService(db, current_user).update_session(session_id, payload)


@router.delete("/{session_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_session(
    session_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    SessionService(db, current_user).delete_session(session_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
