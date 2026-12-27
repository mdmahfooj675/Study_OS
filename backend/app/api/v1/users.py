from fastapi import APIRouter, Depends, File, UploadFile
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.auth import User
from app.schemas.user import (
    OnboardingRequest,
    UserOut,
    UserPreferenceOut,
    UserPreferenceUpdate,
    UserProfileUpdate,
)
from app.services.user_service import UserService


router = APIRouter(prefix="/users", tags=["Users & Preferences"])


@router.get("/me", response_model=UserOut)
def get_profile(current_user: User = Depends(get_current_user)) -> UserOut:
    return UserOut.model_validate(current_user)


@router.patch("/me", response_model=UserOut)
def update_profile(
    payload: UserProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserOut:
    updated = UserService(db).update_profile(current_user, payload)
    return UserOut.model_validate(updated)


@router.get("/me/preferences", response_model=UserPreferenceOut)
def get_preferences(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserPreferenceOut:
    pref = UserService(db)._ensure_preferences(current_user)
    db.commit()
    return UserPreferenceOut.model_validate(pref)


@router.patch("/me/preferences", response_model=UserPreferenceOut)
def update_preferences(
    payload: UserPreferenceUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserPreferenceOut:
    pref = UserService(db).update_preferences(current_user, payload)
    return UserPreferenceOut.model_validate(pref)


@router.post("/me/onboarding", response_model=UserOut)
def complete_onboarding(
    payload: OnboardingRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserOut:
    updated = UserService(db).complete_onboarding(current_user, payload)
    return UserOut.model_validate(updated)


@router.post("/me/avatar", response_model=UserOut)
async def upload_avatar(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserOut:
    updated = await UserService(db).save_avatar(current_user, file)
    return UserOut.model_validate(updated)
