from uuid import UUID

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.auth import User
from app.schemas.academics import (
    AcademicYearCreate,
    AcademicYearOut,
    SemesterCreate,
    SemesterOut,
    SemesterUpdate,
    SubjectCreate,
    SubjectDetailOut,
    SubjectSummaryOut,
    SubjectUpdate,
    TopicCreate,
    TopicOut,
    TopicUpdate,
    UnitCreate,
    UnitOut,
    UnitUpdate,
)
from app.services.academics_service import AcademicsService


router = APIRouter(tags=["Academics & Syllabus"])


# --- Academic Years ---
@router.get("/academic-years", response_model=list[AcademicYearOut])
def list_academic_years(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[AcademicYearOut]:
    return [AcademicYearOut.model_validate(y) for y in AcademicsService(db, current_user).list_academic_years()]


@router.post("/academic-years", response_model=AcademicYearOut, status_code=status.HTTP_201_CREATED)
def create_academic_year(
    payload: AcademicYearCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AcademicYearOut:
    return AcademicYearOut.model_validate(AcademicsService(db, current_user).create_academic_year(payload))


# --- Semesters ---
@router.get("/semesters", response_model=list[SemesterOut])
def list_semesters(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[SemesterOut]:
    return AcademicsService(db, current_user).list_semesters()


@router.post("/semesters", response_model=SemesterOut, status_code=status.HTTP_201_CREATED)
def create_semester(
    payload: SemesterCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SemesterOut:
    return AcademicsService(db, current_user).create_semester(payload)


@router.patch("/semesters/{semester_id}", response_model=SemesterOut)
def update_semester(
    semester_id: UUID,
    payload: SemesterUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SemesterOut:
    return AcademicsService(db, current_user).update_semester(semester_id, payload)


@router.delete("/semesters/{semester_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_semester(
    semester_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    AcademicsService(db, current_user).delete_semester(semester_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# --- Subjects ---
@router.get("/subjects", response_model=list[SubjectSummaryOut])
def list_subjects(
    semester_id: UUID | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[SubjectSummaryOut]:
    return AcademicsService(db, current_user).list_subjects(semester_id=semester_id)


@router.post("/subjects", response_model=SubjectDetailOut, status_code=status.HTTP_201_CREATED)
def create_subject(
    payload: SubjectCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SubjectDetailOut:
    return AcademicsService(db, current_user).create_subject(payload)


@router.get("/subjects/{subject_id}", response_model=SubjectDetailOut)
def get_subject_detail(
    subject_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SubjectDetailOut:
    return AcademicsService(db, current_user).get_subject_detail(subject_id)


@router.patch("/subjects/{subject_id}", response_model=SubjectDetailOut)
def update_subject(
    subject_id: UUID,
    payload: SubjectUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SubjectDetailOut:
    return AcademicsService(db, current_user).update_subject(subject_id, payload)


@router.delete("/subjects/{subject_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_subject(
    subject_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    AcademicsService(db, current_user).delete_subject(subject_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# --- Units ---
@router.post("/subjects/{subject_id}/units", response_model=UnitOut, status_code=status.HTTP_201_CREATED)
def create_unit(
    subject_id: UUID,
    payload: UnitCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UnitOut:
    return AcademicsService(db, current_user).create_unit(subject_id, payload)


@router.patch("/units/{unit_id}", response_model=UnitOut)
def update_unit(
    unit_id: UUID,
    payload: UnitUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UnitOut:
    return AcademicsService(db, current_user).update_unit(unit_id, payload)


@router.delete("/units/{unit_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_unit(
    unit_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    AcademicsService(db, current_user).delete_unit(unit_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# --- Topics ---
@router.post("/subjects/{subject_id}/topics", response_model=TopicOut, status_code=status.HTTP_201_CREATED)
def create_topic(
    subject_id: UUID,
    payload: TopicCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TopicOut:
    return AcademicsService(db, current_user).create_topic(subject_id, payload)


@router.patch("/topics/{topic_id}", response_model=TopicOut)
def update_topic(
    topic_id: UUID,
    payload: TopicUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> TopicOut:
    return AcademicsService(db, current_user).update_topic(topic_id, payload)


@router.delete("/topics/{topic_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_topic(
    topic_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    AcademicsService(db, current_user).delete_topic(topic_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
