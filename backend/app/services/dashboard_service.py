from collections import defaultdict
from datetime import date, datetime, timedelta
from uuid import UUID

from sqlalchemy.orm import Session

from app.models.auth import User
from app.repositories.dashboard_repo import DashboardRepository
from app.schemas.dashboard import (
    ActivityItem,
    DailyChartPoint,
    DashboardSummaryResponse,
    GoalProgressItem,
    HeatmapPoint,
    ProductivityCards,
    QuickTaskOut,
    SubjectDistributionPoint,
    TodayOverview,
)
from app.utils.timezone import ensure_utc, local_now, to_local_date


def _greeting_for_hour(hour: int, full_name: str) -> str:
    first_name = full_name.strip().split()[0] if full_name.strip() else "Student"
    if hour < 12:
        return f"Good morning, {first_name}"
    if hour < 17:
        return f"Good afternoon, {first_name}"
    return f"Good evening, {first_name}"


def _compute_streaks(active_dates: set[date], today: date) -> tuple[int, int]:
    if not active_dates:
        return 0, 0

    sorted_dates = sorted(active_dates)
    best = 1
    current_run = 1
    for i in range(1, len(sorted_dates)):
        if (sorted_dates[i] - sorted_dates[i - 1]).days == 1:
            current_run += 1
            best = max(best, current_run)
        else:
            current_run = 1

    active_streak = 0
    cursor = today if today in active_dates else today - timedelta(days=1)
    while cursor in active_dates:
        active_streak += 1
        cursor -= timedelta(days=1)

    return active_streak, best


def _intensity(minutes: int, problems: int) -> int:
    score = minutes + (problems * 30)
    if score <= 0:
        return 0
    if score < 30:
        return 1
    if score < 90:
        return 2
    if score < 180:
        return 3
    return 4


class DashboardService:
    def __init__(self, db: Session, user: User) -> None:
        self.db = db
        self.user = user
        self.repo = DashboardRepository(db, user.id)
        self.tz_name = user.preferences.timezone if user.preferences else "Asia/Kolkata"
        self.daily_target = (
            user.preferences.daily_study_target_minutes if user.preferences else 240
        )

    def build_summary(self, reference_date: date | None = None) -> DashboardSummaryResponse:
        now_local = local_now(self.tz_name)
        today = reference_date or now_local.date()
        greeting = _greeting_for_hour(now_local.hour, self.user.full_name)

        # Fetch last 180 days of sessions for heatmap, trends, and streaks.
        since_dt = ensure_utc(datetime.combine(today - timedelta(days=180), datetime.min.time()))
        assert since_dt is not None

        tasks = self.repo.list_tasks()
        sessions = self.repo.list_sessions_since(since_dt)
        subjects_map = self.repo.list_subjects_map()
        solved_problems = self.repo.list_solved_problems()
        active_skills = self.repo.count_active_skills()
        active_projects = self.repo.count_active_projects()
        goals = self.repo.list_active_goals(limit=5)
        recent_topics = self.repo.list_recent_completed_topics(limit=5)
        recent_notes = self.repo.list_recent_notes(limit=5)
        recent_projects = self.repo.list_recent_projects(limit=5)

        # --- Task Metrics (no fabricated values) ---
        planned_today = 0
        completed_today = 0
        pending_today = 0
        overdue_count = 0
        completed_by_date: dict[date, int] = defaultdict(int)
        upcoming_tasks = []

        for task in tasks:
            if task.completed_at is not None:
                c_date = to_local_date(task.completed_at, self.tz_name)
                completed_by_date[c_date] += 1

            due_local = to_local_date(task.due_at, self.tz_name) if task.due_at else None
            is_today_task = (due_local == today) or (task.start_date == today)
            if is_today_task and task.status != "cancelled":
                planned_today += 1
                if task.status == "completed":
                    completed_today += 1
                else:
                    pending_today += 1

            if task.status in ("pending", "in_progress"):
                if due_local is not None and due_local < today:
                    overdue_count += 1
                if len(upcoming_tasks) < 6:
                    upcoming_tasks.append(QuickTaskOut.model_validate(task))

        # --- Study Session Aggregation ---
        minutes_by_date: dict[date, int] = defaultdict(int)
        minutes_by_subject_week: dict[UUID | None, int] = defaultdict(int)
        week_start = today - timedelta(days=6)
        month_start = today - timedelta(days=29)

        for sess in sessions:
            s_date = to_local_date(sess.started_at, self.tz_name)
            mins = max(0, sess.duration_seconds // 60)
            minutes_by_date[s_date] += mins
            if week_start <= s_date <= today:
                minutes_by_subject_week[sess.subject_id] += mins

        # --- Coding Problems Aggregation ---
        problems_by_date: dict[date, int] = defaultdict(int)
        for prob in solved_problems:
            if prob.solved_at is not None:
                p_date = to_local_date(prob.solved_at, self.tz_name)
                problems_by_date[p_date] += 1

        study_minutes_today = minutes_by_date.get(today, 0)
        study_minutes_week = sum(
            minutes_by_date.get(today - timedelta(days=offset), 0) for offset in range(7)
        )
        remaining_target = max(0, self.daily_target - study_minutes_today)
        completion_pct = (
            round((completed_today / planned_today) * 100.0, 1) if planned_today > 0 else 0.0
        )

        active_dates = {
            d for d, m in minutes_by_date.items() if m > 0
        } | {
            d for d, c in problems_by_date.items() if c > 0
        } | {
            d for d, c in completed_by_date.items() if c > 0
        }
        active_streak, best_streak = _compute_streaks(active_dates, today)

        # --- Charts ---
        weekly_study: list[DailyChartPoint] = []
        for offset in range(6, -1, -1):
            d = today - timedelta(days=offset)
            mins = minutes_by_date.get(d, 0)
            weekly_study.append(
                DailyChartPoint(
                    date=d,
                    label=d.strftime("%a"),
                    minutes=mins,
                    hours=round(mins / 60.0, 2),
                    tasks_completed=completed_by_date.get(d, 0),
                )
            )

        monthly_trend: list[DailyChartPoint] = []
        for offset in range(29, -1, -1):
            d = today - timedelta(days=offset)
            mins = minutes_by_date.get(d, 0)
            monthly_trend.append(
                DailyChartPoint(
                    date=d,
                    label=d.strftime("%d %b"),
                    minutes=mins,
                    hours=round(mins / 60.0, 2),
                    tasks_completed=completed_by_date.get(d, 0),
                )
            )

        subject_distribution: list[SubjectDistributionPoint] = []
        total_subject_mins = sum(minutes_by_subject_week.values())
        if total_subject_mins > 0:
            for subj_id, mins in sorted(
                minutes_by_subject_week.items(), key=lambda item: item[1], reverse=True
            ):
                if subj_id and subj_id in subjects_map:
                    name = subjects_map[subj_id].name
                    color = subjects_map[subj_id].color
                else:
                    name = "General Study"
                    color = "#64748B"
                subject_distribution.append(
                    SubjectDistributionPoint(
                        subject_id=subj_id,
                        name=name,
                        color=color,
                        minutes=mins,
                        percentage=round((mins / total_subject_mins) * 100.0, 1),
                    )
                )

        goal_progress: list[GoalProgressItem] = []
        for g in goals:
            pct = (
                min(100.0, round((g.current_value / g.target_value) * 100.0, 1))
                if g.target_value > 0
                else 0.0
            )
            goal_progress.append(
                GoalProgressItem(
                    id=g.id,
                    title=g.title,
                    category=g.category,
                    current_value=g.current_value,
                    target_value=g.target_value,
                    unit=g.unit,
                    percentage=pct,
                    deadline=g.deadline,
                )
            )

        heatmap: list[HeatmapPoint] = []
        for offset in range(83, -1, -1):  # Last 12 weeks (84 days)
            d = today - timedelta(days=offset)
            mins = minutes_by_date.get(d, 0)
            probs = problems_by_date.get(d, 0)
            heatmap.append(
                HeatmapPoint(
                    date=d,
                    minutes=mins,
                    problems_solved=probs,
                    intensity=_intensity(mins, probs),
                )
            )

        # --- Recent Activity Feed ---
        activities: list[ActivityItem] = []
        for task in tasks:
            if task.status == "completed" and task.completed_at:
                activities.append(
                    ActivityItem(
                        id=f"task-{task.id}",
                        type="task",
                        title=task.title,
                        subtitle="Task completed",
                        occurred_at=ensure_utc(task.completed_at) or task.updated_at,
                    )
                )
        for sess in sessions[:6]:
            mins = max(1, sess.duration_seconds // 60)
            subj_name = subjects_map[sess.subject_id].name if sess.subject_id in subjects_map else None
            activities.append(
                ActivityItem(
                    id=f"session-{sess.id}",
                    type="session",
                    title=sess.description or (f"Studied {subj_name}" if subj_name else "Study session"),
                    subtitle=f"{mins} min · {sess.session_type.replace('_', ' ').title()}",
                    occurred_at=ensure_utc(sess.ended_at or sess.started_at) or sess.started_at,
                )
            )
        for topic in recent_topics:
            if topic.completed_at:
                activities.append(
                    ActivityItem(
                        id=f"topic-{topic.id}",
                        type="topic",
                        title=topic.name,
                        subtitle="Topic completed",
                        occurred_at=ensure_utc(topic.completed_at) or topic.updated_at,
                    )
                )
        for prob in solved_problems[:5]:
            if prob.solved_at:
                activities.append(
                    ActivityItem(
                        id=f"problem-{prob.id}",
                        type="problem",
                        title=prob.title,
                        subtitle=f"{prob.platform} · {prob.difficulty.title()}",
                        occurred_at=ensure_utc(prob.solved_at) or prob.updated_at,
                    )
                )
        for note in recent_notes:
            activities.append(
                ActivityItem(
                    id=f"note-{note.id}",
                    type="note",
                    title=note.title,
                    subtitle=note.category,
                    occurred_at=ensure_utc(note.created_at) or note.created_at,
                )
            )
        for proj in recent_projects:
            activities.append(
                ActivityItem(
                    id=f"project-{proj.id}",
                    type="project",
                    title=proj.name,
                    subtitle=f"{proj.status.title()} · {proj.completion_pct}%",
                    occurred_at=ensure_utc(proj.updated_at) or proj.updated_at,
                )
            )

        activities.sort(key=lambda item: item.occurred_at, reverse=True)

        return DashboardSummaryResponse(
            overview=TodayOverview(
                greeting=greeting,
                date=today,
                timezone=self.tz_name,
                planned_tasks=planned_today,
                completed_tasks=completed_today,
                pending_tasks=pending_today,
                overdue_tasks=overdue_count,
                study_minutes_today=study_minutes_today,
                daily_target_minutes=self.daily_target,
                remaining_target_minutes=remaining_target,
                completion_percentage=completion_pct,
            ),
            cards=ProductivityCards(
                study_minutes_today=study_minutes_today,
                study_minutes_week=study_minutes_week,
                coding_problems_solved=len(solved_problems),
                active_streak_days=active_streak,
                best_streak_days=best_streak,
                active_skills=active_skills,
                active_projects=active_projects,
            ),
            weekly_study=weekly_study,
            monthly_trend=monthly_trend,
            subject_distribution=subject_distribution,
            goal_progress=goal_progress,
            heatmap=heatmap,
            recent_activity=activities[:10],
            upcoming_tasks=upcoming_tasks,
        )
