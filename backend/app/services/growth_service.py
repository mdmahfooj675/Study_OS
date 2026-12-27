from collections import Counter, defaultdict
from datetime import timedelta
from uuid import UUID

from fastapi import status
from sqlalchemy import delete, func, insert, or_, select
from sqlalchemy.orm import Session

from app.core.exceptions import AppError
from app.core.security import utc_now
from app.models.academics import Subject
from app.models.auth import User
from app.services.ownership import ensure_owned_entity
from app.models.growth import (
    CodingAttempt,
    CodingProblem,
    Note,
    NoteTag,
    Project,
    ProjectMilestone,
    ProjectTask,
    Skill,
    SkillProgress,
    SkillTopic,
    note_tag_links,
)
from app.schemas.growth import (
    CodingAnalyticsOut,
    CodingAttemptCreate,
    CodingAttemptOut,
    CodingProblemCreate,
    CodingProblemOut,
    CodingProblemUpdate,
    NoteCreate,
    NoteOut,
    NoteUpdate,
    ProjectCreate,
    ProjectMilestoneCreate,
    ProjectMilestoneOut,
    ProjectOut,
    ProjectTaskCreate,
    ProjectTaskOut,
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
from app.utils.timezone import local_now, to_local_date


class GrowthService:
    def __init__(self, db: Session, user: User) -> None:
        self.db = db
        self.user = user
        self.tz_name = user.preferences.timezone if user.preferences else "Asia/Kolkata"

    # ===================== SKILLS =====================
    def _get_skill(self, skill_id: UUID) -> Skill:
        skill = self.db.scalar(
            select(Skill).where(
                Skill.id == skill_id,
                Skill.user_id == self.user.id,
                Skill.deleted_at.is_(None),
            )
        )
        if not skill:
            raise AppError("SKILL_NOT_FOUND", "Skill not found.", status.HTTP_404_NOT_FOUND)
        return skill

    def _hydrate_skill(self, skill: Skill) -> SkillOut:
        topics = list(
            self.db.scalars(
                select(SkillTopic)
                .where(SkillTopic.skill_id == skill.id, SkillTopic.user_id == self.user.id)
                .order_by(SkillTopic.position.asc(), SkillTopic.created_at.asc())
            ).all()
        )
        progress = list(
            self.db.scalars(
                select(SkillProgress)
                .where(SkillProgress.skill_id == skill.id, SkillProgress.user_id == self.user.id)
                .order_by(SkillProgress.logged_date.desc(), SkillProgress.created_at.desc())
                .limit(10)
            ).all()
        )
        return SkillOut(
            **{
                "id": skill.id,
                "name": skill.name,
                "category": skill.category,
                "proficiency": skill.proficiency,
                "status": skill.status,
                "start_date": skill.start_date,
                "next_objective": skill.next_objective,
                "resources": skill.resources or [],
                "practice_minutes": skill.practice_minutes,
                "topics": [SkillTopicOut.model_validate(t) for t in topics],
                "recent_progress": [SkillProgressOut.model_validate(p) for p in progress],
                "completed_topics": sum(1 for t in topics if t.status == "completed"),
                "total_topics": len(topics),
                "created_at": skill.created_at,
            }
        )

    def list_skills(self, category: str | None = None) -> list[SkillOut]:
        stmt = select(Skill).where(Skill.user_id == self.user.id, Skill.deleted_at.is_(None))
        if category:
            stmt = stmt.where(Skill.category == category)
        stmt = stmt.order_by(Skill.category.asc(), Skill.name.asc())
        return [self._hydrate_skill(s) for s in self.db.scalars(stmt).all()]

    def create_skill(self, payload: SkillCreate) -> SkillOut:
        skill = Skill(
            user_id=self.user.id,
            name=payload.name.strip(),
            category=payload.category.strip(),
            proficiency=payload.proficiency,
            status=payload.status,
            start_date=payload.start_date or local_now(self.tz_name).date(),
            next_objective=payload.next_objective.strip() if payload.next_objective else None,
            resources=payload.resources,
        )
        self.db.add(skill)
        self.db.commit()
        self.db.refresh(skill)
        return self._hydrate_skill(skill)

    def update_skill(self, skill_id: UUID, payload: SkillUpdate) -> SkillOut:
        skill = self._get_skill(skill_id)
        for field, value in payload.model_dump(exclude_unset=True).items():
            setattr(skill, field, value.strip() if isinstance(value, str) else value)
        self.db.commit()
        self.db.refresh(skill)
        return self._hydrate_skill(skill)

    def delete_skill(self, skill_id: UUID) -> None:
        skill = self._get_skill(skill_id)
        skill.deleted_at = utc_now()
        self.db.commit()

    def add_skill_topic(self, skill_id: UUID, payload: SkillTopicCreate) -> SkillTopicOut:
        skill = self._get_skill(skill_id)
        max_pos = self.db.scalar(
            select(func.coalesce(func.max(SkillTopic.position), -1)).where(
                SkillTopic.skill_id == skill.id, SkillTopic.user_id == self.user.id
            )
        )
        topic = SkillTopic(
            user_id=self.user.id,
            skill_id=skill.id,
            title=payload.title.strip(),
            status=payload.status,
            position=int(max_pos or -1) + 1,
        )
        self.db.add(topic)
        self.db.commit()
        self.db.refresh(topic)
        return SkillTopicOut.model_validate(topic)

    def update_skill_topic(self, topic_id: UUID, payload: SkillTopicUpdate) -> SkillTopicOut:
        topic = self.db.scalar(
            select(SkillTopic).where(
                SkillTopic.id == topic_id, SkillTopic.user_id == self.user.id
            )
        )
        if not topic:
            raise AppError("SKILL_TOPIC_NOT_FOUND", "Skill topic not found.", 404)
        for field, value in payload.model_dump(exclude_unset=True).items():
            setattr(topic, field, value.strip() if isinstance(value, str) else value)
        self.db.commit()
        self.db.refresh(topic)
        return SkillTopicOut.model_validate(topic)

    def delete_skill_topic(self, topic_id: UUID) -> None:
        topic = self.db.scalar(
            select(SkillTopic).where(
                SkillTopic.id == topic_id, SkillTopic.user_id == self.user.id
            )
        )
        if not topic:
            raise AppError("SKILL_TOPIC_NOT_FOUND", "Skill topic not found.", 404)
        self.db.delete(topic)
        self.db.commit()

    def log_skill_progress(self, skill_id: UUID, payload: SkillProgressCreate) -> SkillProgressOut:
        skill = self._get_skill(skill_id)
        entry = SkillProgress(
            user_id=self.user.id,
            skill_id=skill.id,
            logged_date=payload.logged_date or local_now(self.tz_name).date(),
            minutes_practiced=payload.minutes_practiced,
            summary=payload.summary.strip() if payload.summary else None,
        )
        # Note: intentionally do NOT auto-upgrade proficiency based solely on hours.
        skill.practice_minutes += payload.minutes_practiced
        self.db.add(entry)
        self.db.commit()
        self.db.refresh(entry)
        return SkillProgressOut.model_validate(entry)

    # ===================== DSA / CODING =====================
    def _get_problem(self, problem_id: UUID) -> CodingProblem:
        prob = self.db.scalar(
            select(CodingProblem).where(
                CodingProblem.id == problem_id,
                CodingProblem.user_id == self.user.id,
                CodingProblem.deleted_at.is_(None),
            )
        )
        if not prob:
            raise AppError("PROBLEM_NOT_FOUND", "Coding problem not found.", 404)
        return prob

    def _hydrate_problem(self, prob: CodingProblem) -> CodingProblemOut:
        attempts = list(
            self.db.scalars(
                select(CodingAttempt)
                .where(
                    CodingAttempt.problem_id == prob.id,
                    CodingAttempt.user_id == self.user.id,
                )
                .order_by(CodingAttempt.attempt_number.desc())
            ).all()
        )
        return CodingProblemOut(
            id=prob.id,
            title=prob.title,
            platform=prob.platform,
            external_id=prob.external_id,
            url=prob.url,
            topic=prob.topic,
            difficulty=prob.difficulty,
            status=prob.status,
            time_complexity=prob.time_complexity,
            space_complexity=prob.space_complexity,
            code_notes=prob.code_notes,
            solved_at=prob.solved_at,
            attempt_count=len(attempts),
            total_time_minutes=sum(a.time_spent_minutes for a in attempts),
            attempts=[CodingAttemptOut.model_validate(a) for a in attempts],
            created_at=prob.created_at,
        )

    def list_problems(
        self,
        *,
        difficulty: str | None = None,
        status_filter: str | None = None,
        platform: str | None = None,
        topic: str | None = None,
        search: str | None = None,
    ) -> list[CodingProblemOut]:
        stmt = select(CodingProblem).where(
            CodingProblem.user_id == self.user.id,
            CodingProblem.deleted_at.is_(None),
        )
        if difficulty and difficulty != "all":
            stmt = stmt.where(CodingProblem.difficulty == difficulty)
        if status_filter and status_filter != "all":
            stmt = stmt.where(CodingProblem.status == status_filter)
        if platform and platform != "all":
            stmt = stmt.where(CodingProblem.platform == platform)
        if topic and topic != "all":
            stmt = stmt.where(CodingProblem.topic == topic)
        if search and search.strip():
            like = f"%{search.strip()}%"
            stmt = stmt.where(
                or_(CodingProblem.title.ilike(like), CodingProblem.topic.ilike(like))
            )
        stmt = stmt.order_by(CodingProblem.created_at.desc())
        return [self._hydrate_problem(p) for p in self.db.scalars(stmt).all()]

    def create_problem(self, payload: CodingProblemCreate) -> CodingProblemOut:
        now = utc_now()
        prob = CodingProblem(
            user_id=self.user.id,
            title=payload.title.strip(),
            platform=payload.platform.strip(),
            external_id=payload.external_id.strip() if payload.external_id else None,
            url=payload.url.strip() if payload.url else None,
            topic=payload.topic.strip() if payload.topic else None,
            difficulty=payload.difficulty,
            status=payload.status,
            time_complexity=payload.time_complexity,
            space_complexity=payload.space_complexity,
            code_notes=payload.code_notes,
            solved_at=now if payload.status == "solved" else None,
        )
        self.db.add(prob)
        self.db.flush()

        # Log initial attempt automatically
        attempt = CodingAttempt(
            user_id=self.user.id,
            problem_id=prob.id,
            attempt_number=1,
            attempted_at=now,
            time_spent_minutes=payload.time_spent_minutes or 0,
            hints_used=payload.hints_used,
            solved=payload.status == "solved",
            approach=payload.approach,
            mistakes=payload.mistakes,
        )
        self.db.add(attempt)
        self.db.commit()
        self.db.refresh(prob)
        return self._hydrate_problem(prob)

    def update_problem(self, problem_id: UUID, payload: CodingProblemUpdate) -> CodingProblemOut:
        prob = self._get_problem(problem_id)
        data = payload.model_dump(exclude_unset=True)
        for field, value in data.items():
            setattr(prob, field, value.strip() if isinstance(value, str) else value)
        if "status" in data:
            if prob.status == "solved" and prob.solved_at is None:
                prob.solved_at = utc_now()
            elif prob.status == "attempted":
                prob.solved_at = None
        self.db.commit()
        self.db.refresh(prob)
        return self._hydrate_problem(prob)

    def delete_problem(self, problem_id: UUID) -> None:
        prob = self._get_problem(problem_id)
        prob.deleted_at = utc_now()
        self.db.commit()

    def add_attempt(self, problem_id: UUID, payload: CodingAttemptCreate) -> CodingProblemOut:
        prob = self._get_problem(problem_id)
        max_num = self.db.scalar(
            select(func.coalesce(func.max(CodingAttempt.attempt_number), 0)).where(
                CodingAttempt.problem_id == prob.id,
                CodingAttempt.user_id == self.user.id,
            )
        )
        now = utc_now()
        attempt = CodingAttempt(
            user_id=self.user.id,
            problem_id=prob.id,
            attempt_number=int(max_num or 0) + 1,
            attempted_at=now,
            time_spent_minutes=payload.time_spent_minutes,
            hints_used=payload.hints_used,
            solved=payload.solved,
            approach=payload.approach,
            mistakes=payload.mistakes,
        )
        self.db.add(attempt)
        if payload.solved:
            prob.status = "solved"
            if prob.solved_at is None:
                prob.solved_at = now
        self.db.commit()
        self.db.refresh(prob)
        return self._hydrate_problem(prob)

    def coding_analytics(self) -> CodingAnalyticsOut:
        problems = list(
            self.db.scalars(
                select(CodingProblem).where(
                    CodingProblem.user_id == self.user.id,
                    CodingProblem.deleted_at.is_(None),
                )
            ).all()
        )
        attempts = list(
            self.db.scalars(
                select(CodingAttempt).where(CodingAttempt.user_id == self.user.id)
            ).all()
        )
        solved = [p for p in problems if p.status == "solved"]
        diff_counts = {"easy": 0, "medium": 0, "hard": 0}
        topic_counter: Counter[str] = Counter()
        plat_counter: Counter[str] = Counter()
        attempts_by_prob: dict[UUID, int] = defaultdict(int)

        for p in problems:
            if p.status == "solved" and p.difficulty in diff_counts:
                diff_counts[p.difficulty] += 1
            if p.topic:
                topic_counter[p.topic] += 1
            plat_counter[p.platform] += 1

        for a in attempts:
            attempts_by_prob[a.problem_id] += 1

        timed = [a.time_spent_minutes for a in attempts if a.time_spent_minutes > 0]
        avg_time = round(sum(timed) / len(timed), 1) if timed else 0.0

        # 84-day GitHub-style coding heatmap
        today = local_now(self.tz_name).date()
        count_by_date: dict = defaultdict(int)
        for a in attempts:
            count_by_date[to_local_date(a.attempted_at, self.tz_name)] += 1

        heatmap = []
        for offset in range(83, -1, -1):
            d = today - timedelta(days=offset)
            c = count_by_date.get(d, 0)
            level = 0 if c == 0 else (1 if c == 1 else (2 if c == 2 else (3 if c <= 4 else 4)))
            heatmap.append({"date": d.isoformat(), "count": c, "level": level})

        return CodingAnalyticsOut(
            total_attempted=len(problems),
            total_solved=len(solved),
            needs_revision=sum(1 for p in problems if p.status == "needs_revision"),
            reattempted=sum(1 for c in attempts_by_prob.values() if c > 1),
            avg_time_minutes=avg_time,
            difficulty_counts=diff_counts,
            topic_counts=[{"topic": k, "count": v} for k, v in topic_counter.most_common(10)],
            platform_counts=[{"platform": k, "count": v} for k, v in plat_counter.most_common(8)],
            heatmap=heatmap,
        )

    # ===================== PROJECTS =====================
    def _get_project(self, project_id: UUID) -> Project:
        proj = self.db.scalar(
            select(Project).where(
                Project.id == project_id,
                Project.user_id == self.user.id,
                Project.deleted_at.is_(None),
            )
        )
        if not proj:
            raise AppError("PROJECT_NOT_FOUND", "Project not found.", 404)
        return proj

    def _hydrate_project(self, proj: Project) -> ProjectOut:
        milestones = list(
            self.db.scalars(
                select(ProjectMilestone)
                .where(ProjectMilestone.project_id == proj.id, ProjectMilestone.user_id == self.user.id)
                .order_by(ProjectMilestone.due_date.asc().nulls_last(), ProjectMilestone.created_at.asc())
            ).all()
        )
        tasks = list(
            self.db.scalars(
                select(ProjectTask)
                .where(ProjectTask.project_id == proj.id, ProjectTask.user_id == self.user.id)
                .order_by(ProjectTask.position.asc(), ProjectTask.created_at.asc())
            ).all()
        )
        return ProjectOut(
            id=proj.id,
            name=proj.name,
            description=proj.description,
            category=proj.category,
            tech_stack=proj.tech_stack or [],
            github_url=proj.github_url,
            live_url=proj.live_url,
            start_date=proj.start_date,
            deadline=proj.deadline,
            status=proj.status,
            completion_pct=proj.completion_pct,
            objectives=proj.objectives,
            milestones=[ProjectMilestoneOut.model_validate(m) for m in milestones],
            tasks=[ProjectTaskOut.model_validate(t) for t in tasks],
            created_at=proj.created_at,
            updated_at=proj.updated_at,
        )

    def _recalc_project_completion(self, proj: Project) -> None:
        tasks = list(
            self.db.scalars(
                select(ProjectTask).where(
                    ProjectTask.project_id == proj.id, ProjectTask.user_id == self.user.id
                )
            ).all()
        )
        if tasks:
            done = sum(1 for t in tasks if t.status == "completed")
            proj.completion_pct = round((done / len(tasks)) * 100)

    def list_projects(self) -> list[ProjectOut]:
        projs = list(
            self.db.scalars(
                select(Project)
                .where(Project.user_id == self.user.id, Project.deleted_at.is_(None))
                .order_by(Project.updated_at.desc())
            ).all()
        )
        return [self._hydrate_project(p) for p in projs]

    def create_project(self, payload: ProjectCreate) -> ProjectOut:
        proj = Project(
            user_id=self.user.id,
            name=payload.name.strip(),
            description=payload.description.strip() if payload.description else None,
            category=payload.category.strip() if payload.category else None,
            tech_stack=[t.strip() for t in payload.tech_stack if t.strip()],
            github_url=payload.github_url.strip() if payload.github_url else None,
            live_url=payload.live_url.strip() if payload.live_url else None,
            start_date=payload.start_date or local_now(self.tz_name).date(),
            deadline=payload.deadline,
            status=payload.status,
            objectives=payload.objectives,
        )
        self.db.add(proj)
        self.db.commit()
        self.db.refresh(proj)
        return self._hydrate_project(proj)

    def update_project(self, project_id: UUID, payload: ProjectUpdate) -> ProjectOut:
        proj = self._get_project(project_id)
        for field, value in payload.model_dump(exclude_unset=True).items():
            setattr(proj, field, value.strip() if isinstance(value, str) else value)
        self.db.commit()
        self.db.refresh(proj)
        return self._hydrate_project(proj)

    def delete_project(self, project_id: UUID) -> None:
        proj = self._get_project(project_id)
        proj.deleted_at = utc_now()
        self.db.commit()

    def add_milestone(self, project_id: UUID, payload: ProjectMilestoneCreate) -> ProjectOut:
        proj = self._get_project(project_id)
        self.db.add(
            ProjectMilestone(
                user_id=self.user.id,
                project_id=proj.id,
                title=payload.title.strip(),
                due_date=payload.due_date,
            )
        )
        self.db.commit()
        return self._hydrate_project(proj)

    def toggle_milestone(self, milestone_id: UUID) -> ProjectOut:
        m = self.db.scalar(
            select(ProjectMilestone).where(
                ProjectMilestone.id == milestone_id,
                ProjectMilestone.user_id == self.user.id,
            )
        )
        if not m:
            raise AppError("MILESTONE_NOT_FOUND", "Milestone not found.", 404)
        m.completed_at = None if m.completed_at else utc_now()
        self.db.commit()
        return self._hydrate_project(self._get_project(m.project_id))

    def add_project_task(self, project_id: UUID, payload: ProjectTaskCreate) -> ProjectOut:
        proj = self._get_project(project_id)
        if payload.milestone_id is not None:
            ms = ensure_owned_entity(
                self.db,
                ProjectMilestone,
                payload.milestone_id,
                self.user.id,
                "MILESTONE_NOT_FOUND",
                "Selected milestone does not exist.",
                check_soft_delete=False,
            )
            if ms is not None and ms.project_id != proj.id:
                raise AppError("MILESTONE_PROJECT_MISMATCH", "Milestone does not belong to this project.", 400)
        max_pos = self.db.scalar(
            select(func.coalesce(func.max(ProjectTask.position), -1)).where(
                ProjectTask.project_id == proj.id, ProjectTask.user_id == self.user.id
            )
        )
        self.db.add(
            ProjectTask(
                user_id=self.user.id,
                project_id=proj.id,
                milestone_id=payload.milestone_id,
                title=payload.title.strip(),
                status=payload.status,
                position=int(max_pos or -1) + 1,
            )
        )
        self.db.flush()
        self._recalc_project_completion(proj)
        self.db.commit()
        return self._hydrate_project(proj)

    def update_project_task(self, task_id: UUID, payload: ProjectTaskUpdate) -> ProjectOut:
        t = self.db.scalar(
            select(ProjectTask).where(
                ProjectTask.id == task_id, ProjectTask.user_id == self.user.id
            )
        )
        if not t:
            raise AppError("PROJECT_TASK_NOT_FOUND", "Project task not found.", 404)
        for field, value in payload.model_dump(exclude_unset=True).items():
            setattr(t, field, value.strip() if isinstance(value, str) else value)
        self.db.flush()
        proj = self._get_project(t.project_id)
        self._recalc_project_completion(proj)
        self.db.commit()
        return self._hydrate_project(proj)

    def delete_project_task(self, task_id: UUID) -> ProjectOut:
        t = self.db.scalar(
            select(ProjectTask).where(
                ProjectTask.id == task_id, ProjectTask.user_id == self.user.id
            )
        )
        if not t:
            raise AppError("PROJECT_TASK_NOT_FOUND", "Project task not found.", 404)
        pid = t.project_id
        self.db.delete(t)
        self.db.flush()
        proj = self._get_project(pid)
        self._recalc_project_completion(proj)
        self.db.commit()
        return self._hydrate_project(proj)

    # ===================== NOTES =====================
    def _get_note(self, note_id: UUID) -> Note:
        note = self.db.scalar(
            select(Note).where(
                Note.id == note_id,
                Note.user_id == self.user.id,
                Note.deleted_at.is_(None),
            )
        )
        if not note:
            raise AppError("NOTE_NOT_FOUND", "Note not found.", 404)
        return note

    def _sync_note_tags(self, note_id: UUID, tag_names: list[str]) -> None:
        self.db.execute(delete(note_tag_links).where(note_tag_links.c.note_id == note_id))
        clean = list(dict.fromkeys(t.strip().lower() for t in tag_names if t.strip()))
        for name in clean[:15]:
            tag = self.db.scalar(
                select(NoteTag).where(NoteTag.user_id == self.user.id, NoteTag.name == name)
            )
            if not tag:
                tag = NoteTag(user_id=self.user.id, name=name)
                self.db.add(tag)
                self.db.flush()
            self.db.execute(insert(note_tag_links).values(note_id=note_id, tag_id=tag.id))

    def _hydrate_note(self, note: Note) -> NoteOut:
        tag_rows = self.db.scalars(
            select(NoteTag.name)
            .join(note_tag_links, note_tag_links.c.tag_id == NoteTag.id)
            .where(note_tag_links.c.note_id == note.id)
            .order_by(NoteTag.name.asc())
        ).all()
        return NoteOut(
            id=note.id,
            title=note.title,
            category=note.category,
            content_markdown=note.content_markdown,
            is_pinned=note.is_pinned,
            is_favorite=note.is_favorite,
            subject_id=note.subject_id,
            skill_id=note.skill_id,
            project_id=note.project_id,
            tags=list(tag_rows),
            created_at=note.created_at,
            updated_at=note.updated_at,
        )

    def list_notes(
        self,
        *,
        category: str | None = None,
        tag: str | None = None,
        search: str | None = None,
        favorites_only: bool = False,
    ) -> list[NoteOut]:
        stmt = select(Note).where(Note.user_id == self.user.id, Note.deleted_at.is_(None))
        if category and category != "all":
            stmt = stmt.where(Note.category == category)
        if favorites_only:
            stmt = stmt.where(Note.is_favorite.is_(True))
        if search and search.strip():
            like = f"%{search.strip()}%"
            stmt = stmt.where(
                or_(Note.title.ilike(like), Note.content_markdown.ilike(like))
            )
        if tag and tag.strip():
            stmt = (
                stmt.join(note_tag_links, note_tag_links.c.note_id == Note.id)
                .join(NoteTag, NoteTag.id == note_tag_links.c.tag_id)
                .where(NoteTag.name == tag.strip().lower(), NoteTag.user_id == self.user.id)
            )
        stmt = stmt.order_by(Note.is_pinned.desc(), Note.updated_at.desc())
        return [self._hydrate_note(n) for n in self.db.scalars(stmt).all()]

    def _validate_note_links(
        self,
        subject_id: UUID | None,
        skill_id: UUID | None,
        project_id: UUID | None,
    ) -> None:
        ensure_owned_entity(self.db, Subject, subject_id, self.user.id, "SUBJECT_NOT_FOUND", "Selected subject not found.")
        ensure_owned_entity(self.db, Skill, skill_id, self.user.id, "SKILL_NOT_FOUND", "Selected skill not found.")
        ensure_owned_entity(self.db, Project, project_id, self.user.id, "PROJECT_NOT_FOUND", "Selected project not found.")

    def create_note(self, payload: NoteCreate) -> NoteOut:
        self._validate_note_links(payload.subject_id, payload.skill_id, payload.project_id)
        note = Note(
            user_id=self.user.id,
            title=payload.title.strip(),
            category=payload.category.strip(),
            content_markdown=payload.content_markdown,
            is_pinned=payload.is_pinned,
            is_favorite=payload.is_favorite,
            subject_id=payload.subject_id,
            skill_id=payload.skill_id,
            project_id=payload.project_id,
        )
        self.db.add(note)
        self.db.flush()
        if payload.tags:
            self._sync_note_tags(note.id, payload.tags)
        self.db.commit()
        self.db.refresh(note)
        return self._hydrate_note(note)

    def update_note(self, note_id: UUID, payload: NoteUpdate) -> NoteOut:
        note = self._get_note(note_id)
        data = payload.model_dump(exclude_unset=True)
        tags = data.pop("tags", None)
        if any(k in data for k in ("subject_id", "skill_id", "project_id")):
            self._validate_note_links(
                data.get("subject_id", note.subject_id),
                data.get("skill_id", note.skill_id),
                data.get("project_id", note.project_id),
            )
        for field, value in data.items():
            setattr(note, field, value.strip() if field in ("title", "category") and isinstance(value, str) else value)
        if tags is not None:
            self._sync_note_tags(note.id, tags)
        self.db.commit()
        self.db.refresh(note)
        return self._hydrate_note(note)

    def delete_note(self, note_id: UUID) -> None:
        note = self._get_note(note_id)
        note.deleted_at = utc_now()
        self.db.commit()

    def get_note(self, note_id: UUID) -> NoteOut:
        return self._hydrate_note(self._get_note(note_id))

    def list_tags(self) -> list[str]:
        return list(
            self.db.scalars(
                select(NoteTag.name)
                .where(NoteTag.user_id == self.user.id)
                .order_by(NoteTag.name.asc())
            ).all()
        )
