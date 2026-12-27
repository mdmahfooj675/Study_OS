import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Circle,
  Play,
  Plus,
  Sun,
} from "lucide-react";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";
import { academicsService, taskService, type TaskItem } from "@/services/phase2";
import { useAuthStore } from "@/store/authStore";
import { cn, formatMinutes, formatReadableDate } from "@/utils";

export function MyDayPage() {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();
  const [quickTitle, setQuickTitle] = useState("");
  const [quickPriority, setQuickPriority] = useState<"high" | "medium" | "low">("medium");
  const todayIso = new Date().toISOString().slice(0, 10);

  const { data: todayData, isLoading: loadingToday } = useQuery({
    queryKey: ["tasks", "my-day-today"],
    queryFn: () => taskService.list({ due: "today", sort: "position" }),
  });

  const { data: overdueData } = useQuery({
    queryKey: ["tasks", "my-day-overdue"],
    queryFn: () => taskService.list({ due: "overdue", sort: "due_at" }),
  });

  const { data: upcomingData } = useQuery({
    queryKey: ["tasks", "my-day-upcoming"],
    queryFn: () => taskService.list({ due: "upcoming", sort: "due_at" }),
  });

  const { data: subjects = [] } = useQuery({
    queryKey: ["subjects"],
    queryFn: () => academicsService.listSubjects(),
    staleTime: 2 * 60_000,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["tasks"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
  };

  const addMutation = useMutation({
    mutationFn: () =>
      taskService.create({
        title: quickTitle.trim(),
        priority: quickPriority,
        start_date: todayIso,
        due_at: new Date(`${todayIso}T18:00:00`).toISOString(),
        estimated_minutes: 45,
      }),
    onSuccess: () => {
      setQuickTitle("");
      invalidate();
    },
  });

  const statusMutation = useMutation({
    mutationFn: (args: { id: string; status: TaskItem["status"] }) =>
      taskService.update(args.id, { status: args.status }),
    onSuccess: invalidate,
  });

  const carryAllMutation = useMutation({
    mutationFn: (ids: string[]) => taskService.carryForward(ids, todayIso),
    onSuccess: invalidate,
  });

  const handleAdd = (e: FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    addMutation.mutate();
  };

  const todayTasks = todayData?.items || [];
  const overdueTasks = overdueData?.items || [];
  const upcomingTasks = (upcomingData?.items || []).slice(0, 5);
  const doneCount = todayTasks.filter((t) => t.status === "completed").length;
  const pct = todayTasks.length > 0 ? Math.round((doneCount / todayTasks.length) * 100) : 0;
  const estTotalMins = todayTasks.reduce((sum, t) => sum + (t.estimated_minutes || 0), 0);

  const upcomingExams = subjects
    .filter((s) => s.exam_date && s.exam_date >= todayIso)
    .sort((a, b) => (a.exam_date || "").localeCompare(b.exam_date || ""))
    .slice(0, 4);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Sun className="h-5 w-5 text-amber-500" />
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">My Day</h1>
          </div>
          <p className="mt-1 text-xs text-secondary">
            {formatReadableDate(todayIso, user?.preferences?.timezone || "Asia/Kolkata")} ·{" "}
            {doneCount}/{todayTasks.length} completed · {formatMinutes(estTotalMins)} planned
          </p>
        </div>
        <Link to="/tasks">
          <Button variant="secondary" size="sm">
            All Tasks
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </Link>
      </div>

      {/* Progress strip */}
      <Card className="p-4">
        <div className="mb-2 flex items-center justify-between text-xs">
          <span className="font-medium text-foreground">Today's Execution Progress</span>
          <span className="font-mono font-semibold text-accent">{pct}%</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-elevated">
          <div
            className="h-full rounded-full bg-accent transition-all"
            style={{ width: `${pct}%` }}
          />
        </div>
      </Card>

      {/* Overdue banner with explicit confirmation */}
      {overdueTasks.length > 0 && (
        <Card className="flex flex-col gap-3 border-amber-500/40 bg-amber-500/5 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
            <div>
              <div className="text-xs font-semibold text-foreground">
                {overdueTasks.length} overdue task{overdueTasks.length > 1 ? "s" : ""} from previous days
              </div>
              <p className="text-[11px] text-secondary">
                Move them to today only when you confirm. Incomplete tasks are never silently dropped.
              </p>
            </div>
          </div>
          <Button
            size="sm"
            variant="secondary"
            disabled={carryAllMutation.isPending}
            onClick={() => carryAllMutation.mutate(overdueTasks.map((t) => t.id))}
          >
            <CalendarClock className="h-3.5 w-3.5 text-amber-500" />
            Move All to Today
          </Button>
        </Card>
      )}

      {/* Fast Add */}
      <Card className="p-3">
        <form onSubmit={handleAdd} className="flex flex-col gap-2 sm:flex-row">
          <Input
            placeholder="Plan something for today..."
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            className="flex-1"
          />
          <select
            value={quickPriority}
            onChange={(e) => setQuickPriority(e.target.value as "high" | "medium" | "low")}
            className="h-9 rounded-lg border border-border bg-surface px-3 text-xs text-foreground"
          >
            <option value="high">High priority</option>
            <option value="medium">Medium priority</option>
            <option value="low">Low priority</option>
          </select>
          <Button type="submit" disabled={addMutation.isPending}>
            <Plus className="h-4 w-4" />
            Add to My Day
          </Button>
        </form>
      </Card>

      <div className="grid gap-5 lg:grid-cols-3">
        {/* Today's list */}
        <Card className="overflow-hidden lg:col-span-2">
          <div className="border-b border-border px-4 py-3">
            <h2 className="text-sm font-semibold text-foreground">Planned for Today</h2>
          </div>
          {loadingToday ? (
            <div className="space-y-3 p-4 animate-pulse">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-12 rounded-lg bg-elevated" />
              ))}
            </div>
          ) : todayTasks.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-10 text-center">
              <Sun className="h-8 w-8 text-muted/60" />
              <p className="mt-2 text-sm font-medium text-foreground">Your day is open</p>
              <p className="mt-1 text-xs text-muted">
                Add your top 3 priorities above to stay focused today.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {todayTasks.map((task) => (
                <li
                  key={task.id}
                  className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-elevated/40"
                >
                  <button
                    type="button"
                    onClick={() =>
                      statusMutation.mutate({
                        id: task.id,
                        status: task.status === "completed" ? "pending" : "completed",
                      })
                    }
                    className="text-muted hover:text-accent"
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
                        "truncate text-sm font-medium text-foreground",
                        task.status === "completed" && "line-through text-muted"
                      )}
                    >
                      {task.title}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-muted">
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
                      {task.subject_name && <span>{task.subject_name}</span>}
                      {task.estimated_minutes && <span>{formatMinutes(task.estimated_minutes)}</span>}
                    </div>
                  </div>
                  {task.status !== "completed" && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        statusMutation.mutate({
                          id: task.id,
                          status: task.status === "in_progress" ? "pending" : "in_progress",
                        })
                      }
                    >
                      <Play className="h-3 w-3" />
                      {task.status === "in_progress" ? "Active" : "Start"}
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* Side panel: Exams + Upcoming */}
        <div className="space-y-4">
          <Card className="p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-foreground">Upcoming Exams</h2>
              <Link to="/subjects" className="text-xs font-medium text-accent hover:underline">
                Subjects
              </Link>
            </div>
            {upcomingExams.length === 0 ? (
              <p className="text-xs text-muted">
                No exam dates set. Add them in Subjects to track countdowns.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {upcomingExams.map((subj) => {
                  const daysLeft = Math.max(
                    0,
                    Math.ceil(
                      (new Date(subj.exam_date!).getTime() - new Date(todayIso).getTime()) /
                        (1000 * 60 * 60 * 24)
                    )
                  );
                  return (
                    <li key={subj.id} className="flex items-center justify-between text-xs">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: subj.color }}
                        />
                        <span className="truncate font-medium text-foreground">{subj.name}</span>
                      </div>
                      <Badge variant={daysLeft <= 7 ? "danger" : "neutral"}>
                        {daysLeft}d left
                      </Badge>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card className="p-4">
            <h2 className="mb-3 text-sm font-semibold text-foreground">Coming Up Next</h2>
            {upcomingTasks.length === 0 ? (
              <p className="text-xs text-muted">No upcoming tasks scheduled.</p>
            ) : (
              <ul className="space-y-2">
                {upcomingTasks.map((t) => (
                  <li key={t.id} className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate text-foreground">{t.title}</span>
                    {t.due_at && (
                      <span className="shrink-0 text-[11px] text-muted">
                        {new Date(t.due_at).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                        })}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
