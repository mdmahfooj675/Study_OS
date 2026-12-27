import { useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button, Input, Label } from "@/components/ui/primitives";
import { dashboardService } from "@/services/studyos";
import { useUIStore } from "@/store/uiStore";

export function QuickAddModal() {
  const { quickAddOpen, setQuickAddOpen } = useUIStore();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<"high" | "medium" | "low">("medium");
  const [estimatedMinutes, setEstimatedMinutes] = useState("45");
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: dashboardService.createQuickTask,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
      setTitle("");
      setPriority("medium");
      setEstimatedMinutes("45");
      setError(null);
      setQuickAddOpen(false);
    },
    onError: (err: Error) => {
      setError(err.message || "Could not create task.");
    },
  });

  if (!quickAddOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("Please enter a task title.");
      return;
    }
    const mins = Number(estimatedMinutes);
    mutation.mutate({
      title: title.trim(),
      priority,
      estimated_minutes: Number.isFinite(mins) && mins >= 5 ? Math.round(mins) : undefined,
      due_at: new Date().toISOString(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-add-title"
      onClick={() => setQuickAddOpen(false)}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-border bg-surface p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 id="quick-add-title" className="text-base font-semibold text-foreground">
              Quick Add Task
            </h2>
            <p className="text-xs text-muted">Saved directly to your STUDY OS workspace.</p>
          </div>
          <button
            type="button"
            onClick={() => setQuickAddOpen(false)}
            className="rounded-lg p-1.5 text-muted hover:bg-elevated hover:text-foreground"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="quick-task-title">Task Title</Label>
            <Input
              id="quick-task-title"
              autoFocus
              placeholder="e.g., Revise OS Deadlocks unit 3"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="quick-task-priority">Priority</Label>
              <select
                id="quick-task-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as "high" | "medium" | "low")}
                className="flex h-9 w-full rounded-lg border border-border bg-surface px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="quick-task-estimate">Est. Minutes</Label>
              <Input
                id="quick-task-estimate"
                type="number"
                min={5}
                max={960}
                value={estimatedMinutes}
                onChange={(e) => setEstimatedMinutes(e.target.value)}
              />
            </div>
          </div>

          {error && (
            <p className="rounded-lg bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <Button variant="ghost" onClick={() => setQuickAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? "Saving..." : "Add Task"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
