from collections import defaultdict
from datetime import date, timedelta
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.exceptions import AppError
from app.core.security import utc_now
from app.models.academics import RevisionSchedule, Subject, Topic
from app.models.auth import User
from app.models.growth import CodingAttempt, CodingProblem, Project, Skill, SkillProgress
from app.models.sessions import StudySession
from app.models.strategy import AIConversation, AIMessage, Goal, WeeklyReview
from app.models.tasks import Task
from app.schemas.intelligence import (
    AIApproveActionRequest,
    AIMessageOut,
    AnalyticsOverviewOut,
    WeeklyReviewOut,
)
from app.utils.timezone import local_now, to_local_date


class AnalyticsService:
    def __init__(self, db: Session, user: User) -> None:
        self.db = db
        self.user = user
        self.tz_name = user.preferences.timezone if user.preferences else "Asia/Kolkata"

    def get_overview(self, period_days: int = 30) -> AnalyticsOverviewOut:
        safe_days = max(7, min(365, period_days))
        today = local_now(self.tz_name).date()
        start_date = today - timedelta(days=safe_days - 1)
        prev_end = start_date - timedelta(days=1)
        prev_start = prev_end - timedelta(days=safe_days - 1)

        subjects = {
            s.id: s
            for s in self.db.scalars(
                select(Subject).where(Subject.user_id == self.user.id, Subject.deleted_at.is_(None))
            ).all()
        }
        sessions = list(
            self.db.scalars(
                select(StudySession).where(
                    StudySession.user_id == self.user.id,
                    StudySession.status == "completed",
                )
            ).all()
        )
        tasks = list(
            self.db.scalars(
                select(Task).where(Task.user_id == self.user.id, Task.deleted_at.is_(None))
            ).all()
        )
        skills = list(
            self.db.scalars(
                select(Skill).where(Skill.user_id == self.user.id, Skill.deleted_at.is_(None))
            ).all()
        )
        skill_logs = list(
            self.db.scalars(
                select(SkillProgress).where(SkillProgress.user_id == self.user.id)
            ).all()
        )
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
        revisions = list(
            self.db.scalars(
                select(RevisionSchedule).where(RevisionSchedule.user_id == self.user.id)
            ).all()
        )
        goals = list(
            self.db.scalars(
                select(Goal).where(Goal.user_id == self.user.id, Goal.deleted_at.is_(None))
            ).all()
        )
        projects = list(
            self.db.scalars(
                select(Project).where(Project.user_id == self.user.id, Project.deleted_at.is_(None))
            ).all()
        )

        # Study sessions aggregation
        mins_by_day: dict[date, int] = defaultdict(int)
        mins_by_month: dict[str, int] = defaultdict(int)
        subj_mins: dict[UUID | None, int] = defaultdict(int)
        total_mins = 0
        prev_mins = 0
        active_dates: set[date] = set()

        for s in sessions:
            d = to_local_date(s.started_at, self.tz_name)
            m = max(0, s.duration_seconds // 60)
            month_key = d.strftime("%Y-%m")
            mins_by_month[month_key] += m
            if start_date <= d <= today:
                mins_by_day[d] += m
                subj_mins[s.subject_id] += m
                total_mins += m
                if m > 0:
                    active_dates.add(d)
            elif prev_start <= d <= prev_end:
                prev_mins += m

        delta_pct = (
            round(((total_mins - prev_mins) / prev_mins) * 100.0, 1)
            if prev_mins > 0
            else None
        )

        # Tasks aggregation
        period_tasks = []
        completed_by_day: dict[date, int] = defaultdict(int)
        for t in tasks:
            c_date = to_local_date(t.completed_at, self.tz_name) if t.completed_at else None
            cr_date = to_local_date(t.created_at, self.tz_name)
            if c_date and start_date <= c_date <= today:
                completed_by_day[c_date] += 1
                active_dates.add(c_date)
            if start_date <= cr_date <= today or (c_date and start_date <= c_date <= today):
                period_tasks.append(t)

        tasks_total = len(period_tasks)
        tasks_completed = sum(1 for t in period_tasks if t.status == "completed")
        planned_mins = sum(t.estimated_minutes or 0 for t in period_tasks)
        actual_mins = sum(t.actual_minutes or 0 for t in period_tasks)

        # Coding aggregation
        coding_solved = sum(
            1
            for p in problems
            if p.status == "solved"
            and p.solved_at
            and start_date <= to_local_date(p.solved_at, self.tz_name) <= today
        )
        coding_attempts = sum(
            1
            for a in attempts
            if start_date <= to_local_date(a.attempted_at, self.tz_name) <= today
        )
        for a in attempts:
            ad = to_local_date(a.attempted_at, self.tz_name)
            if start_date <= ad <= today:
                active_dates.add(ad)

        # Revisions
        rev_completed = sum(
            1
            for r in revisions
            if r.status == "completed"
            and r.completed_at
            and start_date <= to_local_date(r.completed_at, self.tz_name) <= today
        )
        rev_due = sum(1 for r in revisions if r.status == "due")

        # Daily series
        daily_series = []
        cursor = start_date
        while cursor <= today:
            daily_series.append(
                {
                    "date": cursor.isoformat(),
                    "label": cursor.strftime("%d %b"),
                    "minutes": mins_by_day.get(cursor, 0),
                    "hours": round(mins_by_day.get(cursor, 0) / 60.0, 2),
                    "tasks_completed": completed_by_day.get(cursor, 0),
                }
            )
            cursor += timedelta(days=1)

        # Last 6 months series
        monthly_series = []
        for offset in range(5, -1, -1):
            y = today.year
            m = today.month - offset
            while m <= 0:
                m += 12
                y -= 1
            key = f"{y:04d}-{m:02d}"
            label = date(y, m, 1).strftime("%b %y")
            monthly_series.append(
                {
                    "month": key,
                    "label": label,
                    "hours": round(mins_by_month.get(key, 0) / 60.0, 2),
                    "minutes": mins_by_month.get(key, 0),
                }
            )

        # Subject breakdown
        subject_breakdown = [
            {
                "name": subjects[sid].name if sid and sid in subjects else "General Study",
                "color": subjects[sid].color if sid and sid in subjects else "#64748B",
                "minutes": mins,
                "hours": round(mins / 60.0, 2),
            }
            for sid, mins in sorted(subj_mins.items(), key=lambda x: x[1], reverse=True)
        ]

        # Skill breakdown (total logged minutes)
        skill_mins_period: dict[UUID, int] = defaultdict(int)
        for sl in skill_logs:
            if start_date <= sl.logged_date <= today:
                skill_mins_period[sl.skill_id] += sl.minutes_practiced
        skill_breakdown = [
            {
                "name": sk.name,
                "category": sk.category,
                "proficiency": sk.proficiency,
                "period_minutes": skill_mins_period.get(sk.id, 0),
                "total_minutes": sk.practice_minutes,
            }
            for sk in sorted(skills, key=lambda x: x.practice_minutes, reverse=True)
        ]

        project_summary = [
            {
                "name": p.name,
                "status": p.status,
                "completion_pct": p.completion_pct,
            }
            for p in projects
        ]

        return AnalyticsOverviewOut(
            period_days=safe_days,
            start_date=start_date,
            end_date=today,
            total_study_minutes=total_mins,
            previous_period_study_minutes=prev_mins,
            study_delta_pct=delta_pct,
            daily_average_minutes=round(total_mins / safe_days, 1),
            active_days=len(active_dates),
            consistency_pct=round((len(active_dates) / safe_days) * 100.0, 1),
            tasks_total=tasks_total,
            tasks_completed=tasks_completed,
            task_completion_rate=(
                round((tasks_completed / tasks_total) * 100.0, 1) if tasks_total > 0 else 0.0
            ),
            planned_minutes=planned_mins,
            actual_minutes=actual_mins,
            coding_solved_period=coding_solved,
            coding_attempts_period=coding_attempts,
            revisions_completed=rev_completed,
            revisions_due=rev_due,
            goals_completed=sum(1 for g in goals if g.status == "completed"),
            goals_active=sum(1 for g in goals if g.status == "active"),
            daily_series=daily_series,
            monthly_series=monthly_series,
            subject_breakdown=subject_breakdown,
            skill_breakdown=skill_breakdown,
            project_summary=project_summary,
        )

    def get_or_build_weekly_review(self, week_start: date | None = None) -> WeeklyReviewOut:
        today = local_now(self.tz_name).date()
        ws = week_start or (today - timedelta(days=today.weekday()))
        overview = self.get_overview(period_days=7)
        snapshot = {
            "total_study_minutes": overview.total_study_minutes,
            "tasks_completed": overview.tasks_completed,
            "tasks_total": overview.tasks_total,
            "coding_solved": overview.coding_solved_period,
            "revisions_completed": overview.revisions_completed,
            "consistency_pct": overview.consistency_pct,
        }
        review = self.db.scalar(
            select(WeeklyReview).where(
                WeeklyReview.user_id == self.user.id,
                WeeklyReview.week_start == ws,
            )
        )
        return WeeklyReviewOut(
            week_start=ws,
            reflection=review.reflection if review else None,
            summary_snapshot=snapshot,
            updated_at=review.updated_at if review else None,
        )

    def save_weekly_review(self, week_start: date, reflection: str | None) -> WeeklyReviewOut:
        out = self.get_or_build_weekly_review(week_start)
        review = self.db.scalar(
            select(WeeklyReview).where(
                WeeklyReview.user_id == self.user.id,
                WeeklyReview.week_start == week_start,
            )
        )
        if not review:
            review = WeeklyReview(
                user_id=self.user.id,
                week_start=week_start,
                reflection=reflection,
                summary_snapshot=out.summary_snapshot,
            )
            self.db.add(review)
        else:
            review.reflection = reflection
            review.summary_snapshot = out.summary_snapshot
        self.db.commit()
        self.db.refresh(review)
        return WeeklyReviewOut(
            week_start=review.week_start,
            reflection=review.reflection,
            summary_snapshot=review.summary_snapshot,
            updated_at=review.updated_at,
        )


class AIAssistantService:
    """Honest, DB-grounded Learning Assistant.

    Answers personal progress questions strictly from real database records.
    Never fabricates missing history. Proposed task actions ALWAYS require
    explicit user approval via `approve_action`.
    """

    def __init__(self, db: Session, user: User) -> None:
        self.db = db
        self.user = user
        self.tz_name = user.preferences.timezone if user.preferences else "Asia/Kolkata"

    def list_conversations(self) -> list[AIConversation]:
        return list(
            self.db.scalars(
                select(AIConversation)
                .where(AIConversation.user_id == self.user.id)
                .order_by(AIConversation.updated_at.desc())
            ).all()
        )

    def create_conversation(self, title: str) -> AIConversation:
        conv = AIConversation(user_id=self.user.id, title=title.strip())
        self.db.add(conv)
        self.db.commit()
        self.db.refresh(conv)
        return conv

    def list_messages(self, conversation_id: UUID) -> list[AIMessage]:
        conv = self.db.scalar(
            select(AIConversation).where(
                AIConversation.id == conversation_id,
                AIConversation.user_id == self.user.id,
            )
        )
        if not conv:
            raise AppError("CONVERSATION_NOT_FOUND", "Conversation not found.", 404)
        return list(
            self.db.scalars(
                select(AIMessage)
                .where(
                    AIMessage.conversation_id == conv.id,
                    AIMessage.user_id == self.user.id,
                )
                .order_by(AIMessage.created_at.asc())
            ).all()
        )

    def _answer_from_real_data(self, prompt: str) -> tuple[str, dict, list[dict]]:
        q = prompt.lower().strip()
        today = local_now(self.tz_name).date()
        yesterday = today - timedelta(days=1)

        subjects = list(
            self.db.scalars(
                select(Subject).where(Subject.user_id == self.user.id, Subject.deleted_at.is_(None))
            ).all()
        )
        subj_map = {s.id: s.name for s in subjects}
        topics = list(
            self.db.scalars(
                select(Topic).where(Topic.user_id == self.user.id, Topic.deleted_at.is_(None))
            ).all()
        )
        sessions = list(
            self.db.scalars(
                select(StudySession).where(
                    StudySession.user_id == self.user.id,
                    StudySession.status == "completed",
                )
            ).all()
        )
        tasks = list(
            self.db.scalars(
                select(Task).where(
                    Task.user_id == self.user.id,
                    Task.deleted_at.is_(None),
                )
            ).all()
        )
        skills = list(
            self.db.scalars(
                select(Skill).where(Skill.user_id == self.user.id, Skill.deleted_at.is_(None))
            ).all()
        )
        problems = list(
            self.db.scalars(
                select(CodingProblem).where(
                    CodingProblem.user_id == self.user.id,
                    CodingProblem.deleted_at.is_(None),
                )
            ).all()
        )
        revisions_due = list(
            self.db.scalars(
                select(RevisionSchedule).where(
                    RevisionSchedule.user_id == self.user.id,
                    RevisionSchedule.status == "due",
                )
            ).all()
        )

        # External LLM calls are not yet implemented; always report the real engine honestly.
        sources: dict = {
            "mode": "local_db_engine",
            "llm_configured": bool(settings.llm_api_key),
            "evaluated_on": today.isoformat(),
        }
        proposed: list[dict] = []

        # 1) Yesterday query
        if "yesterday" in q:
            y_sessions = [
                s for s in sessions if to_local_date(s.started_at, self.tz_name) == yesterday
            ]
            y_mins = sum(s.duration_seconds // 60 for s in y_sessions)
            y_tasks = [
                t
                for t in tasks
                if t.status == "completed"
                and t.completed_at
                and to_local_date(t.completed_at, self.tz_name) == yesterday
            ]
            sources["yesterday_sessions"] = len(y_sessions)
            sources["yesterday_tasks_completed"] = len(y_tasks)
            if not y_sessions and not y_tasks:
                return (
                    f"No study sessions or completed tasks are recorded for yesterday ({yesterday.isoformat()}). "
                    "I won't fabricate missing data — you can log past sessions manually in Study Timer or Learning History.",
                    sources,
                    [],
                )
            lines = [f"Here is your recorded activity for yesterday ({yesterday.isoformat()}):"]
            lines.append(f"- Study time: **{y_mins} minutes** across {len(y_sessions)} session(s).")
            if y_sessions:
                for s in y_sessions[:5]:
                    s_name = subj_map.get(s.subject_id, "General Study")
                    lines.append(f"  - {s_name}: {s.description or s.session_type} ({s.duration_seconds // 60}m)")
            lines.append(f"- Tasks completed: **{len(y_tasks)}**.")
            return "\n".join(lines), sources, []

        # 2) Pending topics query
        if "pending" in q and "topic" in q:
            matched_subj = next((s for s in subjects if s.name.lower() in q), None)
            pending_topics = [
                t
                for t in topics
                if t.status != "completed"
                and (matched_subj is None or t.subject_id == matched_subj.id)
            ]
            sources["pending_topics_count"] = len(pending_topics)
            if not pending_topics:
                label = f" in {matched_subj.name}" if matched_subj else ""
                return f"There are currently **0 pending topics**{label} in your syllabus.", sources, []
            header = f"Pending topics{f' in **{matched_subj.name}**' if matched_subj else ''} ({len(pending_topics)}):"
            bullets = [
                f"- {t.name} ({subj_map.get(t.subject_id, 'Subject')}, status: `{t.status}`)"
                for t in pending_topics[:15]
            ]
            return "\n".join([header, *bullets]), sources, []

        # 3) Coding activity query
        if "coding" in q or "dsa" in q or "problem" in q:
            cutoff = today - timedelta(days=29)
            recent_solved = [
                p
                for p in problems
                if p.status == "solved"
                and p.solved_at
                and to_local_date(p.solved_at, self.tz_name) >= cutoff
            ]
            needs_rev = [p for p in problems if p.status == "needs_revision"]
            sources["coding_solved_30d"] = len(recent_solved)
            if not problems:
                return (
                    "No coding problems have been logged in your DSA Tracker yet. "
                    "Add problems manually in the DSA Tracker to unlock consistency insights.",
                    sources,
                    [],
                )
            msg = (
                f"Over the last 30 days ({cutoff.isoformat()} to {today.isoformat()}):\n"
                f"- Problems solved: **{len(recent_solved)}** (Total logged: {len(problems)})\n"
                f"- Marked for revision: **{len(needs_rev)}**"
            )
            if needs_rev:
                proposed.append(
                    {
                        "type": "create_task",
                        "title": f"Revise DSA problem: {needs_rev[0].title}",
                        "priority": "high",
                        "estimated_minutes": 40,
                        "approved": False,
                    }
                )
                msg += "\n\nI proposed a revision task below — click **Approve** if you want it added to your tasks."
            return msg, sources, proposed

        # 4) Weekly review / hours / skill or subject match
        if "week" in q or "review" in q or "month" in q or "hours" in q or "invest" in q:
            days = 30 if "month" in q else 7
            cutoff = today - timedelta(days=days - 1)
            period_sessions = [
                s for s in sessions if to_local_date(s.started_at, self.tz_name) >= cutoff
            ]
            total_mins = sum(s.duration_seconds // 60 for s in period_sessions)
            matched_skill = next((sk for sk in skills if sk.name.lower() in q), None)
            if matched_skill:
                sources["skill"] = matched_skill.name
                return (
                    f"For **{matched_skill.name}** ({matched_skill.category}):\n"
                    f"- Total recorded practice: **{round(matched_skill.practice_minutes / 60, 1)} hrs** ({matched_skill.practice_minutes} min)\n"
                    f"- Current proficiency: `{matched_skill.proficiency}`\n"
                    f"- Completed topics: {matched_skill.next_objective or 'Set a next objective in Skills.'}",
                    sources,
                    [],
                )

            matched_subj = next((s for s in subjects if s.name.lower() in q), None)
            if matched_subj:
                sm = sum(
                    s.duration_seconds // 60
                    for s in period_sessions
                    if s.subject_id == matched_subj.id
                )
                sources["subject"] = matched_subj.name
                return (
                    f"In the last {days} days, you logged **{round(sm / 60, 1)} hrs ({sm} min)** "
                    f"on **{matched_subj.name}**.",
                    sources,
                    [],
                )

            ov = AnalyticsService(self.db, self.user).get_overview(period_days=days)
            sources["period_days"] = days
            return (
                f"**{days}-Day Study Summary** ({ov.start_date} to {ov.end_date}):\n"
                f"- Total study time: **{round(ov.total_study_minutes / 60, 1)} hrs** (avg {ov.daily_average_minutes}m/day)\n"
                f"- Tasks completed: **{ov.tasks_completed} / {ov.tasks_total}** ({ov.task_completion_rate}%)\n"
                f"- DSA solved: **{ov.coding_solved_period}**\n"
                f"- Active days: **{ov.active_days} / {days}** ({ov.consistency_pct}% consistency)\n"
                f"- Due revisions: **{ov.revisions_due}**",
                sources,
                [],
            )

        # 5) Default: Focus recommendation / Daily plan (with approval-gated proposals!)
        pending_tasks = [t for t in tasks if t.status in ("pending", "in_progress")]
        low_practice_skills = sorted(skills, key=lambda s: s.practice_minutes)[:2]
        lines = [
            f"Based strictly on your live STUDY OS data ({today.isoformat()}):",
            f"- Open tasks: **{len(pending_tasks)}**",
            f"- Due spaced revisions: **{len(revisions_due)}**",
            f"- Active skills tracked: **{len(skills)}**",
        ]
        if pending_tasks:
            top = sorted(
                pending_tasks,
                key=lambda t: ({"high": 0, "medium": 1, "low": 2}.get(t.priority, 2)),
            )[:3]
            lines.append("\n**Suggested priorities for tomorrow:**")
            for t in top:
                lines.append(f"- [{t.priority.upper()}] {t.title}")
        if low_practice_skills:
            sk = low_practice_skills[0]
            lines.append(
                f"\n**Skill balance tip:** `{sk.name}` has the lowest recorded practice ({sk.practice_minutes}m)."
            )
            proposed.append(
                {
                    "type": "create_task",
                    "title": f"Practice {sk.name} (45m focused block)",
                    "priority": "medium",
                    "estimated_minutes": 45,
                    "approved": False,
                }
            )
        if not pending_tasks and not revisions_due and not skills:
            lines.append(
                "\nYour workspace is fresh! Add tasks, subjects, or coding problems so I can generate tailored plans."
            )
        lines.append(
            "\n_Mode: Local Database Query Engine (answers strictly from your stored records)._"
        )
        return "\n".join(lines), sources, proposed

    def send_message(self, conversation_id: UUID, content: str) -> tuple[AIMessageOut, AIMessageOut]:
        conv = self.db.scalar(
            select(AIConversation).where(
                AIConversation.id == conversation_id,
                AIConversation.user_id == self.user.id,
            )
        )
        if not conv:
            raise AppError("CONVERSATION_NOT_FOUND", "Conversation not found.", 404)

        user_msg = AIMessage(
            user_id=self.user.id,
            conversation_id=conv.id,
            role="user",
            content=content.strip(),
            context_sources={},
            proposed_actions=[],
        )
        self.db.add(user_msg)
        self.db.flush()

        reply_text, sources, proposals = self._answer_from_real_data(content)
        assistant_msg = AIMessage(
            user_id=self.user.id,
            conversation_id=conv.id,
            role="assistant",
            content=reply_text,
            context_sources=sources,
            proposed_actions=proposals,
        )
        conv.updated_at = utc_now()
        self.db.add(assistant_msg)
        self.db.commit()
        self.db.refresh(user_msg)
        self.db.refresh(assistant_msg)
        return AIMessageOut.model_validate(user_msg), AIMessageOut.model_validate(assistant_msg)

    def approve_action(self, payload: AIApproveActionRequest) -> dict:
        msg = self.db.scalar(
            select(AIMessage).where(
                AIMessage.id == payload.message_id,
                AIMessage.user_id == self.user.id,
                AIMessage.role == "assistant",
            )
        )
        if not msg:
            raise AppError("MESSAGE_NOT_FOUND", "Assistant message not found.", 404)
        actions = list(msg.proposed_actions or [])
        if payload.action_index >= len(actions):
            raise AppError("ACTION_NOT_FOUND", "Proposed action not found.", 404)

        action = dict(actions[payload.action_index])
        if action.get("approved"):
            return {"status": "already_approved", "action": action}

        created_task_id = None
        if action.get("type") == "create_task":
            task = Task(
                user_id=self.user.id,
                title=str(action.get("title", "AI Suggested Task"))[:200],
                priority=str(action.get("priority", "medium")),
                status="pending",
                start_date=local_now(self.tz_name).date(),
                estimated_minutes=int(action.get("estimated_minutes", 45)),
            )
            self.db.add(task)
            self.db.flush()
            created_task_id = str(task.id)

        action["approved"] = True
        actions[payload.action_index] = action
        msg.proposed_actions = actions
        self.db.commit()
        return {"status": "approved", "created_task_id": created_task_id, "action": action}
