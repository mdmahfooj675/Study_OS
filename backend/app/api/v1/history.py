from datetime import date, timedelta

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.auth import User
from app.schemas.history import (
    DailyReviewOut,
    DailyReviewUpsert,
    HistoryDayResponse,
    HistoryMonthResponse,
    HistorySearchItem,
    HistoryWeekResponse,
)
from app.services.history_service import HistoryService
from app.utils.timezone import local_now


router = APIRouter(prefix="/history", tags=["Learning History & Journal"])


@router.get("/day/{target_date}", response_model=HistoryDayResponse)
def get_history_day(
    target_date: date,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> HistoryDayResponse:
    return HistoryService(db, current_user).get_day(target_date)


@router.put("/reviews/daily/{target_date}", response_model=DailyReviewOut)
def upsert_daily_review(
    target_date: date,
    payload: DailyReviewUpsert,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DailyReviewOut:
    return HistoryService(db, current_user).upsert_daily_review(target_date, payload)


@router.get("/month", response_model=HistoryMonthResponse)
def get_history_month(
    year: int = Query(ge=2000, le=2100),
    month: int = Query(ge=1, le=12),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> HistoryMonthResponse:
    return HistoryService(db, current_user).get_month(year, month)


@router.get("/week", response_model=HistoryWeekResponse)
def get_history_week(
    start: date | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> HistoryWeekResponse:
    tz = current_user.preferences.timezone if current_user.preferences else "Asia/Kolkata"
    if start is None:
        today = local_now(tz).date()
        start = today - timedelta(days=today.weekday())
    return HistoryService(db, current_user).get_week(start)


@router.get("/search", response_model=list[HistorySearchItem])
def search_history(
    q: str = Query(min_length=1, max_length=120),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[HistorySearchItem]:
    return HistoryService(db, current_user).search(q)
