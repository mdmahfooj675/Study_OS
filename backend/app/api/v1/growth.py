from uuid import UUID

from fastapi import APIRouter, Depends, Query, Response, status
from fastapi.responses import PlainTextResponse
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.auth import User
from app.schemas.growth import (
    CodingAnalyticsOut,
    CodingAttemptCreate,
    CodingProblemCreate,
    CodingProblemOut,
    CodingProblemUpdate,
    NoteCreate,
    NoteOut,
    NoteUpdate,
    ProjectCreate,
    ProjectMilestoneCreate,
    ProjectOut,
    ProjectTaskCreate,
    ProjectTaskUpdate,
    ProjectUpdate,
    SkillCreate,
    SkillOut,
    SkillProgressCreate,
    SkillProgressOut,
    SkillTopicCreate,
    SkillTopicOut,
    SkillTopicUpdate,
    SkillUpdate,
)
from app.services.growth_service import GrowthService


router = APIRouter(tags=["Technical Growth"])


# --- Skills ---
@router.get("/skills", response_model=list[SkillOut])
def list_skills(
    category: str | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[SkillOut]:
    return GrowthService(db, current_user).list_skills(category=category)


@router.post("/skills", response_model=SkillOut, status_code=status.HTTP_201_CREATED)
def create_skill(
    payload: SkillCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SkillOut:
    return GrowthService(db, current_user).create_skill(payload)


@router.patch("/skills/{skill_id}", response_model=SkillOut)
def update_skill(
    skill_id: UUID,
    payload: SkillUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SkillOut:
    return GrowthService(db, current_user).update_skill(skill_id, payload)


@router.delete("/skills/{skill_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_skill(
    skill_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    GrowthService(db, current_user).delete_skill(skill_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/skills/{skill_id}/topics", response_model=SkillTopicOut, status_code=status.HTTP_201_CREATED)
def add_skill_topic(
    skill_id: UUID,
    payload: SkillTopicCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SkillTopicOut:
    return GrowthService(db, current_user).add_skill_topic(skill_id, payload)


@router.patch("/skill-topics/{topic_id}", response_model=SkillTopicOut)
def update_skill_topic(
    topic_id: UUID,
    payload: SkillTopicUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SkillTopicOut:
    return GrowthService(db, current_user).update_skill_topic(topic_id, payload)


@router.delete("/skill-topics/{topic_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_skill_topic(
    topic_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    GrowthService(db, current_user).delete_skill_topic(topic_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/skills/{skill_id}/progress", response_model=SkillProgressOut, status_code=status.HTTP_201_CREATED)
def log_skill_progress(
    skill_id: UUID,
    payload: SkillProgressCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SkillProgressOut:
    return GrowthService(db, current_user).log_skill_progress(skill_id, payload)


# --- DSA / Coding Problems ---
@router.get("/coding-problems/analytics", response_model=CodingAnalyticsOut)
def get_coding_analytics(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CodingAnalyticsOut:
    return GrowthService(db, current_user).coding_analytics()


@router.get("/coding-problems", response_model=list[CodingProblemOut])
def list_coding_problems(
    difficulty: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    platform: str | None = Query(default=None),
    topic: str | None = Query(default=None),
    search: str | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[CodingProblemOut]:
    return GrowthService(db, current_user).list_problems(
        difficulty=difficulty,
        status_filter=status_filter,
        platform=platform,
        topic=topic,
        search=search,
    )


@router.post("/coding-problems", response_model=CodingProblemOut, status_code=status.HTTP_201_CREATED)
def create_coding_problem(
    payload: CodingProblemCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CodingProblemOut:
    return GrowthService(db, current_user).create_problem(payload)


@router.patch("/coding-problems/{problem_id}", response_model=CodingProblemOut)
def update_coding_problem(
    problem_id: UUID,
    payload: CodingProblemUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CodingProblemOut:
    return GrowthService(db, current_user).update_problem(problem_id, payload)


@router.delete("/coding-problems/{problem_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_coding_problem(
    problem_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    GrowthService(db, current_user).delete_problem(problem_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/coding-problems/{problem_id}/attempts", response_model=CodingProblemOut)
def add_coding_attempt(
    problem_id: UUID,
    payload: CodingAttemptCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CodingProblemOut:
    return GrowthService(db, current_user).add_attempt(problem_id, payload)


# --- Projects ---
@router.get("/projects", response_model=list[ProjectOut])
def list_projects(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[ProjectOut]:
    return GrowthService(db, current_user).list_projects()


@router.post("/projects", response_model=ProjectOut, status_code=status.HTTP_201_CREATED)
def create_project(
    payload: ProjectCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ProjectOut:
    return GrowthService(db, current_user).create_project(payload)


@router.patch("/projects/{project_id}", response_model=ProjectOut)
def update_project(
    project_id: UUID,
    payload: ProjectUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ProjectOut:
    return GrowthService(db, current_user).update_project(project_id, payload)


@router.delete("/projects/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_project(
    project_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    GrowthService(db, current_user).delete_project(project_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/projects/{project_id}/milestones", response_model=ProjectOut)
def add_project_milestone(
    project_id: UUID,
    payload: ProjectMilestoneCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ProjectOut:
    return GrowthService(db, current_user).add_milestone(project_id, payload)


@router.post("/project-milestones/{milestone_id}/toggle", response_model=ProjectOut)
def toggle_project_milestone(
    milestone_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ProjectOut:
    return GrowthService(db, current_user).toggle_milestone(milestone_id)


@router.post("/projects/{project_id}/tasks", response_model=ProjectOut)
def add_project_task(
    project_id: UUID,
    payload: ProjectTaskCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ProjectOut:
    return GrowthService(db, current_user).add_project_task(project_id, payload)


@router.patch("/project-tasks/{task_id}", response_model=ProjectOut)
def update_project_task(
    task_id: UUID,
    payload: ProjectTaskUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ProjectOut:
    return GrowthService(db, current_user).update_project_task(task_id, payload)


@router.delete("/project-tasks/{task_id}", response_model=ProjectOut)
def delete_project_task(
    task_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ProjectOut:
    return GrowthService(db, current_user).delete_project_task(task_id)


# --- Notes ---
@router.get("/note-tags", response_model=list[str])
def list_note_tags(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[str]:
    return GrowthService(db, current_user).list_tags()


@router.get("/notes", response_model=list[NoteOut])
def list_notes(
    category: str | None = Query(default=None),
    tag: str | None = Query(default=None),
    search: str | None = Query(default=None),
    favorites: bool = Query(default=False),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[NoteOut]:
    return GrowthService(db, current_user).list_notes(
        category=category, tag=tag, search=search, favorites_only=favorites
    )


@router.post("/notes", response_model=NoteOut, status_code=status.HTTP_201_CREATED)
def create_note(
    payload: NoteCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> NoteOut:
    return GrowthService(db, current_user).create_note(payload)


@router.patch("/notes/{note_id}", response_model=NoteOut)
def update_note(
    note_id: UUID,
    payload: NoteUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> NoteOut:
    return GrowthService(db, current_user).update_note(note_id, payload)


@router.delete("/notes/{note_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_note(
    note_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    GrowthService(db, current_user).delete_note(note_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/notes/{note_id}/export")
def export_note_markdown(
    note_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PlainTextResponse:
    note = GrowthService(db, current_user).get_note(note_id)
    md = f"# {note.title}\n\n> Category: {note.category}\n> Tags: {', '.join(note.tags) or 'None'}\n\n{note.content_markdown}\n"
    safe_name = "".join(c if c.isalnum() or c in "-_ " else "_" for c in note.title).strip() or "note"
    return PlainTextResponse(
        content=md,
        media_type="text/markdown; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{safe_name}.md"'},
    )
