from uuid import UUID

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.auth import User
from app.schemas.productivity import (
    CalendarEventCreate,
    CalendarEventUpdate,
    GoalCreate,
    GoalMilestoneCreate,
    GoalOut,
    GoalUpdate,
    NotificationListOut,
    RevisionCompleteRequest,
    RevisionOut,
    RevisionScheduleCreate,
    UnifiedCalendarItem,
)
from app.services.productivity_service import ProductivityService


router = APIRouter(tags=["Goals, Calendar, Revisions & Notifications"])


# --- Goals ---
@router.get("/goals", response_model=list[GoalOut])
def list_goals(
    category: str | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[GoalOut]:
    return ProductivityService(db, current_user).list_goals(category=category)


@router.post("/goals", response_model=GoalOut, status_code=status.HTTP_201_CREATED)
def create_goal(
    payload: GoalCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> GoalOut:
    return ProductivityService(db, current_user).create_goal(payload)


@router.patch("/goals/{goal_id}", response_model=GoalOut)
def update_goal(
    goal_id: UUID,
    payload: GoalUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> GoalOut:
    return ProductivityService(db, current_user).update_goal(goal_id, payload)


@router.delete("/goals/{goal_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_goal(
    goal_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    ProductivityService(db, current_user).delete_goal(goal_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/goals/{goal_id}/milestones", response_model=GoalOut)
def add_goal_milestone(
    goal_id: UUID,
    payload: GoalMilestoneCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> GoalOut:
    return ProductivityService(db, current_user).add_goal_milestone(goal_id, payload)


@router.post("/goal-milestones/{milestone_id}/toggle", response_model=GoalOut)
def toggle_goal_milestone(
    milestone_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> GoalOut:
    return ProductivityService(db, current_user).toggle_goal_milestone(milestone_id)


# --- Calendar ---
@router.get("/calendar/events", response_model=list[UnifiedCalendarItem])
def list_calendar_events(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[UnifiedCalendarItem]:
    return ProductivityService(db, current_user).list_unified_calendar()


@router.post("/calendar/events", response_model=UnifiedCalendarItem, status_code=status.HTTP_201_CREATED)
def create_calendar_event(
    payload: CalendarEventCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UnifiedCalendarItem:
    return ProductivityService(db, current_user).create_event(payload)


@router.patch("/calendar/events/{event_id}", response_model=UnifiedCalendarItem)
def update_calendar_event(
    event_id: UUID,
    payload: CalendarEventUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UnifiedCalendarItem:
    return ProductivityService(db, current_user).update_event(event_id, payload)


@router.delete("/calendar/events/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_calendar_event(
    event_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    ProductivityService(db, current_user).delete_event(event_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# --- Spaced Repetition ---
@router.get("/revisions/due", response_model=list[RevisionOut])
def list_revisions(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[RevisionOut]:
    return ProductivityService(db, current_user).list_revisions()


@router.post("/topics/{topic_id}/revisions/schedule", response_model=list[RevisionOut])
def schedule_revisions(
    topic_id: UUID,
    payload: RevisionScheduleCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[RevisionOut]:
    return ProductivityService(db, current_user).schedule_revisions(topic_id, payload)


@router.post("/revisions/{revision_id}/complete", response_model=RevisionOut)
def complete_revision(
    revision_id: UUID,
    payload: RevisionCompleteRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> RevisionOut:
    return ProductivityService(db, current_user).complete_revision(revision_id, payload)


# --- Notifications ---
@router.get("/notifications", response_model=NotificationListOut)
def list_notifications(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> NotificationListOut:
    return ProductivityService(db, current_user).list_notifications()


@router.post("/notifications/{notification_id}/read", status_code=status.HTTP_204_NO_CONTENT)
def mark_notification_read(
    notification_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    ProductivityService(db, current_user).mark_notification_read(notification_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/notifications/read-all", status_code=status.HTTP_204_NO_CONTENT)
def mark_all_notifications_read(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    ProductivityService(db, current_user).mark_all_read()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
