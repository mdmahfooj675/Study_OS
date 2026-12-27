import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Circle, Plus, Target, Trash2, X } from "lucide-react";
import { Badge, Button, Card, Input, Label } from "@/components/ui/primitives";
import { productivityService, type GoalItem } from "@/services/phase5";
import { cn } from "@/utils";

const CATEGORIES: GoalItem["category"][] = [
  "daily",
  "weekly",
  "monthly",
  "semester",
  "yearly",
  "career",
  "personal",
];

export function GoalsPage() {
  const queryClient = useQueryClient();
  const [catFilter, setCatFilter] = useState("all");
  const [modalOpen, setModalOpen] = useState(false);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<GoalItem["category"]>("monthly");
  const [targetValue, setTargetValue] = useState("30");
  const [unit, setUnit] = useState("problems");
  const [deadline, setDeadline] = useState("");
  const [milestoneInputs, setMilestoneInputs] = useState<Record<string, string>>({});

  const { data: goals = [], isLoading } = useQuery({
    queryKey: ["goals", catFilter],
    queryFn: () => productivityService.listGoals(catFilter),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["goals"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    queryClient.invalidateQueries({ queryKey: ["calendar-events"] });
  };

  const createMutation = useMutation({
    mutationFn: () =>
      productivityService.createGoal({
        title: title.trim(),
        description: description.trim() || null,
        category,
        target_value: Math.max(1, Number(targetValue) || 1),
        current_value: 0,
        unit: unit.trim() || "items",
        deadline: deadline || null,
      }),
    onSuccess: () => {
      setTitle("");
      setDescription("");
      setDeadline("");
      setModalOpen(false);
      invalidate();
    },
  });

  const updateMutation = useMutation({
    mutationFn: (args: { id: string; payload: Partial<GoalItem> }) =>
      productivityService.updateGoal(args.id, args.payload),
    onSuccess: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => productivityService.deleteGoal(id),
    onSuccess: invalidate,
  });

  const addMsMutation = useMutation({
    mutationFn: (args: { goalId: string; title: string }) =>
      productivityService.addMilestone(args.goalId, args.title),
    onSuccess: (_, vars) => {
      setMilestoneInputs((prev) => ({ ...prev, [vars.goalId]: "" }));
      invalidate();
    },
  });

  const toggleMsMutation = useMutation({
    mutationFn: (id: string) => productivityService.toggleMilestone(id),
    onSuccess: invalidate,
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Goals & Milestones
          </h1>
          <p className="mt-1 text-xs text-secondary">
            Set daily, weekly, monthly, semester, yearly, and career goals with measurable progress.
          </p>
        </div>
        <Button size="sm" onClick={() => setModalOpen(true)}>
          <Plus className="h-3.5 w-3.5" />
          New Goal
        </Button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {["all", ...CATEGORIES].map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCatFilter(cat)}
            className={cn(
              "rounded-lg border px-3 py-1.5 text-xs font-medium capitalize transition-colors",
              catFilter === cat
                ? "border-accent bg-accent-soft text-accent"
                : "border-border bg-surface text-secondary hover:bg-elevated"
            )}
          >
            {cat}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="h-44 animate-pulse rounded-xl bg-elevated" />
      ) : goals.length === 0 ? (
        <Card className="flex flex-col items-center justify-center p-12 text-center">
          <Target className="h-8 w-8 text-muted/60" />
          <p className="mt-3 text-sm font-semibold text-foreground">No goals created yet</p>
          <p className="mt-1 max-w-sm text-xs text-muted">
            Example: Solve 30 DSA problems this month, complete Java OOP, or build two portfolio projects.
          </p>
          <Button size="sm" className="mt-4" onClick={() => setModalOpen(true)}>
            Create your first goal
          </Button>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {goals.map((g) => (
            <Card key={g.id} className="space-y-4 p-5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-semibold text-foreground">{g.title}</h2>
                    <Badge variant={g.status === "completed" ? "success" : "accent"} className="capitalize">
                      {g.status}
                    </Badge>
                    <Badge className="capitalize">{g.category}</Badge>
                  </div>
                  {g.description && (
                    <p className="mt-1 text-xs text-secondary">{g.description}</p>
                  )}
                  {g.deadline && (
                    <p className="mt-1 text-[11px] text-muted">Deadline: {g.deadline}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => deleteMutation.mutate(g.id)}
                  className="rounded-md p-1.5 text-muted hover:bg-elevated hover:text-danger"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono text-secondary">
                    {g.current_value} / {g.target_value} {g.unit}
                  </span>
                  <span className="font-mono font-semibold text-accent">{g.progress_pct}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-elevated">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all",
                      g.status === "completed" ? "bg-emerald-500" : "bg-accent"
                    )}
                    style={{ width: `${g.progress_pct}%` }}
                  />
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      updateMutation.mutate({
                        id: g.id,
                        payload: { current_value: Math.min(g.target_value, g.current_value + 1) },
                      })
                    }
                  >
                    +1 {g.unit}
                  </Button>
                  {g.current_value > 0 && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        updateMutation.mutate({
                          id: g.id,
                          payload: { current_value: Math.max(0, g.current_value - 1), status: "active" },
                        })
                      }
                    >
                      -1
                    </Button>
                  )}
                </div>
              </div>

              {/* Milestones */}
              <div className="space-y-2 border-t border-border pt-3">
                <form
                  onSubmit={(e: FormEvent) => {
                    e.preventDefault();
                    const text = (milestoneInputs[g.id] || "").trim();
                    if (text) addMsMutation.mutate({ goalId: g.id, title: text });
                  }}
                  className="flex gap-2"
                >
                  <Input
                    className="h-8 text-xs"
                    placeholder="Add milestone..."
                    value={milestoneInputs[g.id] || ""}
                    onChange={(e) =>
                      setMilestoneInputs((prev) => ({ ...prev, [g.id]: e.target.value }))
                    }
                  />
                  <Button type="submit" size="sm" variant="secondary">
                    Add
                  </Button>
                </form>
                {g.milestones.length > 0 && (
                  <ul className="space-y-1.5">
                    {g.milestones.map((m) => (
                      <li key={m.id} className="flex items-center gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => toggleMsMutation.mutate(m.id)}
                          className="text-muted hover:text-accent"
                        >
                          {m.is_completed ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                          ) : (
                            <Circle className="h-4 w-4" />
                          )}
                        </button>
                        <span className={cn(m.is_completed && "line-through text-muted")}>
                          {m.title}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-border bg-surface p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold text-foreground">Create Goal</h2>
              <button onClick={() => setModalOpen(false)} className="text-muted">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (title.trim()) createMutation.mutate();
              }}
              className="space-y-3"
            >
              <div className="space-y-1.5">
                <Label>Goal Title *</Label>
                <Input
                  autoFocus
                  placeholder="e.g., Solve 30 DSA problems this month"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Description</Label>
                <Input
                  placeholder="Why this matters..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Category</Label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as GoalItem["category"])}
                    className="flex h-9 w-full rounded-lg border border-border bg-surface px-3 text-sm capitalize text-foreground"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label>Deadline</Label>
                  <Input
                    type="date"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Target Value</Label>
                  <Input
                    type="number"
                    min={1}
                    value={targetValue}
                    onChange={(e) => setTargetValue(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Unit</Label>
                  <Input
                    placeholder="problems, hours, modules"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="ghost" onClick={() => setModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={createMutation.isPending}>
                  Create Goal
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
