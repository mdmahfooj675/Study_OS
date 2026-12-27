import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Circle,
  Clock,
  Code2,
  Flame,
  FolderKanban,
  NotebookPen,
  Plus,
  Sparkles,
  Target,
  Timer,
} from "lucide-react";
import {
  ActivityHeatmap,
  SubjectDistributionChart,
  WeeklyStudyChart,
} from "@/charts/DashboardCharts";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { dashboardService } from "@/services/studyos";
import { useUIStore } from "@/store/uiStore";
import {
  cn,
  formatHoursDecimal,
  formatMinutes,
  formatReadableDate,
  formatRelativeTime,
} from "@/utils";

export function DashboardPage() {
  const queryClient = useQueryClient();
  const setQuickAddOpen = useUIStore((s) => s.setQuickAddOpen);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["dashboard-summary"],
    queryFn: () => dashboardService.getSummary(),
  });

  const toggleTaskMutation = useMutation({
    mutationFn: (taskId: string) => dashboardService.toggleTask(taskId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-14 w-72 rounded-xl bg-elevated" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-xl bg-elevated" />
          ))}
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="h-72 rounded-xl bg-elevated lg:col-span-2" />
          <div className="h-72 rounded-xl bg-elevated" />
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <Card className="flex flex-col items-center justify-center p-10 text-center">
        <AlertCircle className="h-8 w-8 text-danger" />
        <h2 className="mt-3 text-base font-semibold text-foreground">
          Unable to load dashboard
        </h2>
        <p className="mt-1 text-xs text-secondary">
          {error instanceof Error ? error.message : "Please verify the backend API is running."}
        </p>
        <Button variant="secondary" size="sm" className="mt-4" onClick={() => refetch()}>
          Retry
        </Button>
      </Card>
    );
  }

  const {
    overview,
    cards,
    weekly_study,
    subject_distribution,
    goal_progress,
    heatmap,
    recent_activity,
    upcoming_tasks,
  } = data;

  const targetProgress =
    overview.daily_target_minutes > 0
      ? Math.min(100, Math.round((overview.study_minutes_today / overview.daily_target_minutes) * 100))
      : 0;

  return (
    <div className="space-y-6">
      {/* Header / Today's Overview */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            {overview.greeting}
          </h1>
          <p className="mt-1 text-xs text-secondary">
            {formatReadableDate(overview.date, overview.timezone)} · {overview.timezone}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => setQuickAddOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            Add Task
          </Button>
          <Link to="/timer">
            <Button size="sm">
              <Timer className="h-3.5 w-3.5" />
              Start Study Session
            </Button>
          </Link>
        </div>
      </div>

      {/* Productivity KPI Cards (100% DB-backed) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>Study Today</span>
            <Clock className="h-4 w-4 text-accent" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-foreground">
            {formatMinutes(cards.study_minutes_today)}
          </div>
          <div className="mt-2 space-y-1.5">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-elevated">
              <div
                className="h-full rounded-full bg-accent transition-all"
                style={{ width: `${targetProgress}%` }}
              />
            </div>
            <div className="flex justify-between text-[11px] text-muted">
              <span>Target: {formatMinutes(overview.daily_target_minutes)}</span>
              <span>{formatMinutes(overview.remaining_target_minutes)} left</span>
            </div>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>This Week</span>
            <BookOpen className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-foreground">
            {formatHoursDecimal(cards.study_minutes_week)}
          </div>
          <div className="mt-2 text-[11px] text-secondary">
            {overview.completed_tasks}/{overview.planned_tasks} planned today completed
            {overview.overdue_tasks > 0 && (
              <span className="ml-1.5 font-medium text-danger">
                · {overview.overdue_tasks} overdue
              </span>
            )}
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>DSA Problems Solved</span>
            <Code2 className="h-4 w-4 text-sky-500" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-foreground">
            {cards.coding_problems_solved}
          </div>
          <div className="mt-2 text-[11px] text-secondary">
            {cards.active_skills} active skills · {cards.active_projects} active projects
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>Learning Streak</span>
            <Flame className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-foreground">
            {cards.active_streak_days}{" "}
            <span className="font-sans text-sm font-normal text-muted">
              {cards.active_streak_days === 1 ? "day" : "days"}
            </span>
          </div>
          <div className="mt-2 text-[11px] text-secondary">
            Best streak: {cards.best_streak_days} days
          </div>
        </Card>
      </div>

      {/* Main Analytics + Today's Tasks */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-foreground">Weekly Study Hours</h2>
              <p className="text-xs text-muted">Actual completed study sessions over the last 7 days</p>
            </div>
            <Badge variant="accent">{overview.completion_percentage}% today</Badge>
          </div>
          <WeeklyStudyChart data={weekly_study} />
        </Card>

        <Card className="flex flex-col p-5">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-foreground">Pending Tasks</h2>
              <p className="text-xs text-muted">
                {overview.pending_tasks} remaining today
              </p>
            </div>
            <button
              type="button"
              onClick={() => setQuickAddOpen(true)}
              className="text-xs font-medium text-accent hover:underline"
            >
              + Add
            </button>
          </div>

          {upcoming_tasks.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center py-6 text-center">
              <CheckCircle2 className="h-7 w-7 text-muted/60" />
              <p className="mt-2 text-xs font-medium text-foreground">All clear for now</p>
              <p className="mt-0.5 text-[11px] text-muted">
                Add your first task to start tracking daily execution.
              </p>
              <Button
                variant="secondary"
                size="sm"
                className="mt-3"
                onClick={() => setQuickAddOpen(true)}
              >
                Create task
              </Button>
            </div>
          ) : (
            <ul className="space-y-2">
              {upcoming_tasks.map((task) => (
                <li
                  key={task.id}
                  className="flex items-start gap-2.5 rounded-lg border border-border bg-canvas/60 p-2.5 transition-colors hover:bg-elevated/60"
                >
                  <button
                    type="button"
                    onClick={() => toggleTaskMutation.mutate(task.id)}
                    className="mt-0.5 text-muted hover:text-accent"
                    aria-label={`Mark ${task.title} completed`}
                  >
                    {task.status === "completed" ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    ) : (
                      <Circle className="h-4 w-4" />
                    )}
                  </button>
                  <div className="min-w-0 flex-1">
                    <div
                      className={cn(
                        "truncate text-xs font-medium text-foreground",
                        task.status === "completed" && "line-through text-muted"
                      )}
                    >
                      {task.title}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-[11px] text-muted">
                      <Badge
                        variant={
                          task.priority === "high"
                            ? "danger"
                            : task.priority === "medium"
                            ? "warning"
                            : "neutral"
                        }
                      >
                        {task.priority}
                      </Badge>
                      {task.estimated_minutes && (
                        <span>{task.estimated_minutes}m est.</span>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Subject Distribution + Recent Activity */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-foreground">Subject-Wise Distribution</h2>
            <p className="text-xs text-muted">Time invested across subjects this week</p>
          </div>
          <SubjectDistributionChart data={subject_distribution} />
        </Card>

        <Card className="p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-foreground">Recent Activity</h2>
            <p className="text-xs text-muted">Latest tasks, sessions, problems, notes & projects</p>
          </div>
          {recent_activity.length === 0 ? (
            <div className="flex h-44 flex-col items-center justify-center text-center">
              <Sparkles className="h-6 w-6 text-muted/60" />
              <p className="mt-2 text-xs font-medium text-foreground">No recorded activity yet</p>
              <p className="mt-0.5 text-[11px] text-muted">
                Actions you take across STUDY OS will populate this timeline.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {recent_activity.slice(0, 6).map((item) => (
                <li key={item.id} className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="truncate text-xs font-medium text-foreground">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-muted">
                      {item.subtitle || item.type}
                    </div>
                  </div>
                  <span className="shrink-0 text-[11px] text-muted">
                    {formatRelativeTime(item.occurred_at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Heatmap & Goals */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-foreground">Learning Activity Heatmap</h2>
            <p className="text-xs text-muted">Combined study minutes and solved coding problems</p>
          </div>
          <ActivityHeatmap data={heatmap} />
        </Card>

        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-foreground">Active Goals</h2>
              <p className="text-xs text-muted">Tracked milestone progress</p>
            </div>
            <Link to="/goals" className="text-xs font-medium text-accent hover:underline">
              View all
            </Link>
          </div>
          {goal_progress.length === 0 ? (
            <div className="flex h-32 flex-col items-center justify-center text-center">
              <Target className="h-6 w-6 text-muted/60" />
              <p className="mt-2 text-xs font-medium text-foreground">No active goals</p>
              <p className="mt-0.5 text-[11px] text-muted">
                Goal tracking unlocks in Phase 5.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {goal_progress.map((g) => (
                <li key={g.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="truncate font-medium text-foreground">{g.title}</span>
                    <span className="font-mono text-[11px] text-secondary">{g.percentage}%</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-elevated">
                    <div
                      className="h-full rounded-full bg-emerald-500"
                      style={{ width: `${g.percentage}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Quick Actions */}
      <Card className="p-4">
        <div className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">
          Quick Actions
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          <button
            type="button"
            onClick={() => setQuickAddOpen(true)}
            className="flex items-center gap-2 rounded-lg border border-border bg-canvas px-3 py-2.5 text-xs font-medium text-foreground transition-colors hover:border-accent/40 hover:bg-accent-soft/40"
          >
            <Plus className="h-4 w-4 text-accent" />
            <span>Add Task</span>
          </button>
          {[
            { label: "Start Session", path: "/timer", icon: Timer },
            { label: "Log History", path: "/history", icon: BookOpen },
            { label: "Add Problem", path: "/dsa", icon: Code2 },
            { label: "Add Note", path: "/notes", icon: NotebookPen },
            { label: "New Project", path: "/projects", icon: FolderKanban },
          ].map(({ label, path, icon: Icon }) => (
            <Link
              key={label}
              to={path}
              className="flex items-center gap-2 rounded-lg border border-border bg-canvas px-3 py-2.5 text-xs font-medium text-foreground transition-colors hover:border-accent/40 hover:bg-accent-soft/40"
            >
              <Icon className="h-4 w-4 text-accent" />
              <span>{label}</span>
            </Link>
          ))}
        </div>
      </Card>
    </div>
  );
}
