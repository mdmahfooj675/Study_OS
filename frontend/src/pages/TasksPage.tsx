import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Circle,
  Copy,
  GripVertical,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { TaskFormModal } from "@/components/tasks/TaskFormModal";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";
import {
  academicsService,
  taskService,
  type TaskItem,
  type TaskPayload,
} from "@/services/phase2";
import { cn, formatMinutes } from "@/utils";

function isOverdue(task: TaskItem): boolean {
  if (!task.due_at || task.status === "completed" || task.status === "cancelled") {
    return false;
  }
  return new Date(task.due_at).getTime() < new Date().setHours(0, 0, 0, 0);
}

export function TasksPage() {
  const queryClient = useQueryClient();

  const [dueFilter, setDueFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [subjectFilter, setSubjectFilter] = useState("");
  const [sortBy, setSortBy] = useState("position");
  const [search, setSearch] = useState("");

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [carryOpen, setCarryOpen] = useState(false);
  const [carryTargetDate, setCarryTargetDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );

  const { data: subjects = [] } = useQuery({
    queryKey: ["subjects"],
    queryFn: () => academicsService.listSubjects(),
    staleTime: 2 * 60_000,
  });

  const { data, isLoading } = useQuery({
    queryKey: [
      "tasks",
      { dueFilter, statusFilter, priorityFilter, subjectFilter, sortBy, search },
    ],
    queryFn: () =>
      taskService.list({
        due: dueFilter !== "all" ? dueFilter : undefined,
        status: statusFilter !== "all" ? statusFilter : undefined,
        priority: priorityFilter !== "all" ? priorityFilter : undefined,
        subject_id: subjectFilter || undefined,
        sort: sortBy,
        search: search.trim() || undefined,
      }),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["tasks"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
  };

  const toggleCompleteMutation = useMutation({
    mutationFn: (task: TaskItem) =>
      taskService.update(task.id, {
        status: task.status === "completed" ? "pending" : "completed",
      }),
    onSuccess: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => taskService.remove(id),
    onSuccess: () => {
      setSelectedIds([]);
      invalidate();
    },
  });

  const duplicateMutation = useMutation({
    mutationFn: (id: string) => taskService.duplicate(id),
    onSuccess: invalidate,
  });

  const bulkMutation = useMutation({
    mutationFn: (args: {
      ids: string[];
      action: "complete" | "pending" | "delete" | "set_priority";
      priority?: "high" | "medium" | "low";
    }) => taskService.bulk(args.ids, args.action, args.priority),
    onSuccess: () => {
      setSelectedIds([]);
      invalidate();
    },
  });

  const carryMutation = useMutation({
    mutationFn: (args: { ids: string[]; targetDate: string }) =>
      taskService.carryForward(args.ids, args.targetDate),
    onSuccess: () => {
      setSelectedIds([]);
      setCarryOpen(false);
      invalidate();
    },
  });

  const handleSaveTask = async (payload: TaskPayload, taskId?: string) => {
    if (taskId) {
      await taskService.update(taskId, payload);
    } else {
      await taskService.create(payload);
    }
    invalidate();
  };

  const items = data?.items || [];
  const counts = data?.counts || {
    all: 0,
    pending: 0,
    in_progress: 0,
    completed: 0,
    cancelled: 0,
    today: 0,
    overdue: 0,
    week: 0,
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleDrop = async (targetId: string) => {
    if (!dragId || dragId === targetId || sortBy !== "position") {
      setDragId(null);
      return;
    }
    const order = items.map((t) => t.id);
    const fromIdx = order.indexOf(dragId);
    const toIdx = order.indexOf(targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    order.splice(fromIdx, 1);
    order.splice(toIdx, 0, dragId);
    setDragId(null);
    await taskService.reorder(order);
    invalidate();
  };

  const overdueTaskIds = items.filter(isOverdue).map((t) => t.id);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Tasks</h1>
          <p className="mt-1 text-xs text-secondary">
            Manage daily and weekly tasks with drag-and-drop ordering, filters, and bulk actions.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {counts.overdue > 0 && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setDueFilter("overdue");
                setCarryOpen(true);
              }}
            >
              <CalendarClock className="h-3.5 w-3.5 text-amber-500" />
              Carry Forward ({counts.overdue})
            </Button>
          )}
          <Button
            size="sm"
            onClick={() => {
              setEditingTask(null);
              setModalOpen(true);
            }}
          >
            <Plus className="h-3.5 w-3.5" />
            New Task
          </Button>
        </div>
      </div>

      {/* View tabs */}
      <div className="flex flex-wrap items-center gap-1.5">
        {[
          { id: "all", label: "All", count: counts.all },
          { id: "today", label: "Today", count: counts.today },
          { id: "week", label: "This Week", count: counts.week },
          { id: "overdue", label: "Overdue", count: counts.overdue },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setDueFilter(tab.id)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
              dueFilter === tab.id
                ? "border-accent bg-accent-soft text-accent"
                : "border-border bg-surface text-secondary hover:bg-elevated hover:text-foreground"
            )}
          >
            <span>{tab.label}</span>
            <span className="rounded-full bg-elevated px-1.5 py-0.5 font-mono text-[10px] text-muted">
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {/* Filters & Search */}
      <Card className="p-3">
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted" />
            <Input
              className="pl-9"
              placeholder="Search tasks..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 rounded-lg border border-border bg-surface px-3 text-xs text-foreground"
          >
            <option value="all">All Statuses</option>
            <option value="pending">Pending ({counts.pending})</option>
            <option value="in_progress">In Progress ({counts.in_progress})</option>
            <option value="completed">Completed ({counts.completed})</option>
            <option value="cancelled">Cancelled ({counts.cancelled})</option>
          </select>
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="h-9 rounded-lg border border-border bg-surface px-3 text-xs text-foreground"
          >
            <option value="all">All Priorities</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="h-9 rounded-lg border border-border bg-surface px-3 text-xs text-foreground"
          >
            <option value="">All Subjects</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="h-9 rounded-lg border border-border bg-surface px-3 text-xs text-foreground"
          >
            <option value="position">Sort: Custom Order</option>
            <option value="due_at">Sort: Deadline</option>
            <option value="priority">Sort: Priority</option>
            <option value="created_at">Sort: Newest</option>
          </select>
        </div>
      </Card>

      {/* Bulk actions bar */}
      {selectedIds.length > 0 && (
        <Card className="flex flex-wrap items-center justify-between gap-2 border-accent/40 bg-accent-soft/40 px-4 py-2.5">
          <span className="text-xs font-medium text-foreground">
            {selectedIds.length} task{selectedIds.length > 1 ? "s" : ""} selected
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => bulkMutation.mutate({ ids: selectedIds, action: "complete" })}
            >
              Mark Complete
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => bulkMutation.mutate({ ids: selectedIds, action: "pending" })}
            >
              Mark Pending
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                bulkMutation.mutate({
                  ids: selectedIds,
                  action: "set_priority",
                  priority: "high",
                })
              }
            >
              High Priority
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setCarryOpen(true)}>
              Carry Forward
            </Button>
            <Button
              size="sm"
              variant="danger"
              onClick={() => bulkMutation.mutate({ ids: selectedIds, action: "delete" })}
            >
              Delete
            </Button>
          </div>
        </Card>
      )}

      {/* Carry Forward Confirmation */}
      {carryOpen && (
        <Card className="flex flex-col gap-3 border-amber-500/40 bg-amber-500/5 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
            <div>
              <div className="text-xs font-semibold text-foreground">
                Carry forward incomplete tasks
              </div>
              <p className="text-[11px] text-secondary">
                Confirm moving{" "}
                {selectedIds.length > 0 ? selectedIds.length : overdueTaskIds.length}{" "}
                task(s) to the date below. Nothing changes without your confirmation.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Input
              type="date"
              className="w-40"
              value={carryTargetDate}
              onChange={(e) => setCarryTargetDate(e.target.value)}
            />
            <Button
              size="sm"
              disabled={
                (selectedIds.length === 0 && overdueTaskIds.length === 0) ||
                carryMutation.isPending
              }
              onClick={() =>
                carryMutation.mutate({
                  ids: selectedIds.length > 0 ? selectedIds : overdueTaskIds,
                  targetDate: carryTargetDate,
                })
              }
            >
              Confirm
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setCarryOpen(false)}>
              Cancel
            </Button>
          </div>
        </Card>
      )}

      {/* Task List */}
      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="space-y-3 p-4 animate-pulse">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-14 rounded-lg bg-elevated" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-12 text-center">
            <CheckCircle2 className="h-8 w-8 text-muted/60" />
            <p className="mt-3 text-sm font-semibold text-foreground">No matching tasks</p>
            <p className="mt-1 text-xs text-muted">
              Create a new task or adjust your filters to see existing items.
            </p>
            <Button
              size="sm"
              className="mt-4"
              onClick={() => {
                setEditingTask(null);
                setModalOpen(true);
              }}
            >
              <Plus className="h-3.5 w-3.5" />
              Create first task
            </Button>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {items.map((task) => {
              const overdue = isOverdue(task);
              const selected = selectedIds.includes(task.id);
              return (
                <li
                  key={task.id}
                  draggable={sortBy === "position"}
                  onDragStart={() => setDragId(task.id)}
                  onDragOver={(e) => {
                    if (sortBy === "position") e.preventDefault();
                  }}
                  onDrop={() => void handleDrop(task.id)}
                  className={cn(
                    "group flex items-start gap-3 px-4 py-3 transition-colors hover:bg-elevated/40",
                    selected && "bg-accent-soft/25",
                    dragId === task.id && "opacity-50"
                  )}
                >
                  <div className="mt-1 flex items-center gap-2">
                    <GripVertical
                      className={cn(
                        "hidden h-4 w-4 text-muted/50 sm:block",
                        sortBy === "position" ? "cursor-grab" : "opacity-20"
                      )}
                    />
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={() => toggleSelect(task.id)}
                      className="h-3.5 w-3.5 rounded border-border accent-accent"
                      aria-label={`Select ${task.title}`}
                    />
                    <button
                      type="button"
                      onClick={() => toggleCompleteMutation.mutate(task)}
                      className="text-muted hover:text-accent"
                      aria-label={`Toggle ${task.title}`}
                    >
                      {task.status === "completed" ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                      ) : (
                        <Circle className="h-4 w-4" />
                      )}
                    </button>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={cn(
                          "text-sm font-medium text-foreground",
                          task.status === "completed" && "line-through text-muted"
                        )}
                      >
                        {task.title}
                      </span>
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
                      {task.status === "in_progress" && (
                        <Badge variant="accent">In Progress</Badge>
                      )}
                      {overdue && <Badge variant="danger">Overdue</Badge>}
                      {task.subject_name && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-border bg-canvas px-2 py-0.5 text-[11px] text-secondary">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: task.subject_color || "#4F46E5" }}
                          />
                          {task.subject_name}
                        </span>
                      )}
                    </div>
                    {task.description && (
                      <p className="mt-1 line-clamp-1 text-xs text-muted">
                        {task.description}
                      </p>
                    )}
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-muted">
                      {task.due_at && (
                        <span className={cn(overdue && "font-medium text-danger")}>
                          Due: {new Date(task.due_at).toLocaleString("en-IN", {
                            day: "numeric",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      )}
                      {task.estimated_minutes && (
                        <span>Est: {formatMinutes(task.estimated_minutes)}</span>
                      )}
                      {task.actual_minutes > 0 && (
                        <span>Actual: {formatMinutes(task.actual_minutes)}</span>
                      )}
                      {task.category && <span>{task.category}</span>}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTask(task);
                        setModalOpen(true);
                      }}
                      title="Edit"
                      className="rounded-md p-1.5 text-muted hover:bg-elevated hover:text-foreground"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => duplicateMutation.mutate(task.id)}
                      title="Duplicate"
                      className="rounded-md p-1.5 text-muted hover:bg-elevated hover:text-foreground"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteMutation.mutate(task.id)}
                      title="Delete"
                      className="rounded-md p-1.5 text-muted hover:bg-elevated hover:text-danger"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <TaskFormModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingTask(null);
        }}
        onSubmit={handleSaveTask}
        editingTask={editingTask}
      />
    </div>
  );
}
