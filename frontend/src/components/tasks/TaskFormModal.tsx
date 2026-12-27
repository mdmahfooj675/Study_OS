import { useEffect, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Button, Input, Label } from "@/components/ui/primitives";
import {
  academicsService,
  type TaskItem,
  type TaskPayload,
  type TaskPriority,
  type TaskStatus,
} from "@/services/phase2";

interface TaskFormModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (payload: TaskPayload, taskId?: string) => Promise<void>;
  editingTask?: TaskItem | null;
  defaultDueDate?: string;
}

function toDatetimeLocalValue(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function TaskFormModal({
  open,
  onClose,
  onSubmit,
  editingTask,
  defaultDueDate,
}: TaskFormModalProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [status, setStatus] = useState<TaskStatus>("pending");
  const [startDate, setStartDate] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [estimatedMinutes, setEstimatedMinutes] = useState("45");
  const [actualMinutes, setActualMinutes] = useState("0");
  const [recurrenceFreq, setRecurrenceFreq] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const { data: subjects = [] } = useQuery({
    queryKey: ["subjects"],
    queryFn: () => academicsService.listSubjects(),
    staleTime: 2 * 60_000,
    enabled: open,
  });

  useEffect(() => {
    if (!open) return;
    if (editingTask) {
      setTitle(editingTask.title);
      setDescription(editingTask.description || "");
      setCategory(editingTask.category || "");
      setSubjectId(editingTask.subject_id || "");
      setPriority(editingTask.priority);
      setStatus(editingTask.status);
      setStartDate(editingTask.start_date || "");
      setDueAt(toDatetimeLocalValue(editingTask.due_at));
      setEstimatedMinutes(
        editingTask.estimated_minutes ? String(editingTask.estimated_minutes) : ""
      );
      setActualMinutes(String(editingTask.actual_minutes || 0));
      setRecurrenceFreq(
        typeof editingTask.recurrence_rule?.frequency === "string"
          ? editingTask.recurrence_rule.frequency
          : ""
      );
      setNotes(editingTask.notes || "");
    } else {
      setTitle("");
      setDescription("");
      setCategory("");
      setSubjectId("");
      setPriority("medium");
      setStatus("pending");
      setStartDate(defaultDueDate || "");
      setDueAt(defaultDueDate ? `${defaultDueDate}T18:00` : "");
      setEstimatedMinutes("45");
      setActualMinutes("0");
      setRecurrenceFreq("");
      setNotes("");
    }
    setError(null);
  }, [open, editingTask, defaultDueDate]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("Task title is required.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const estNum = Number(estimatedMinutes);
      const actNum = Number(actualMinutes);
      await onSubmit(
        {
          title: title.trim(),
          description: description.trim() || null,
          category: category.trim() || null,
          subject_id: subjectId || null,
          priority,
          status,
          start_date: startDate || null,
          due_at: dueAt ? new Date(dueAt).toISOString() : null,
          estimated_minutes:
            estimatedMinutes && Number.isFinite(estNum) && estNum >= 5
              ? Math.round(estNum)
              : null,
          actual_minutes: Number.isFinite(actNum) && actNum >= 0 ? Math.round(actNum) : 0,
          recurrence_rule: recurrenceFreq ? { frequency: recurrenceFreq } : null,
          notes: notes.trim() || null,
        },
        editingTask?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save task.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-surface p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-foreground">
              {editingTask ? "Edit Task" : "Create Task"}
            </h2>
            <p className="text-xs text-muted">
              Tasks are never marked completed automatically when time elapses.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted hover:bg-elevated hover:text-foreground"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="task-title">Title *</Label>
            <Input
              id="task-title"
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Complete Unit 2 Memory Management notes"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="task-desc">Description</Label>
            <textarea
              id="task-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional context or checklist..."
              className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="task-subject">Subject</Label>
              <select
                id="task-subject"
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="flex h-9 w-full rounded-lg border border-border bg-surface px-3 text-sm text-foreground"
              >
                <option value="">None / General</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code ? `${s.code} · ${s.name}` : s.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="task-category">Category</Label>
              <Input
                id="task-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Study, Assignment, DSA..."
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="task-priority">Priority</Label>
              <select
                id="task-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="flex h-9 w-full rounded-lg border border-border bg-surface px-3 text-sm text-foreground"
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="task-status">Status</Label>
              <select
                id="task-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className="flex h-9 w-full rounded-lg border border-border bg-surface px-3 text-sm text-foreground"
              >
                <option value="pending">Pending</option>
                <option value="in_progress">In Progress</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="task-start">Start date</Label>
              <Input
                id="task-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="task-due">Due date & time</Label>
              <Input
                id="task-due"
                type="datetime-local"
                value={dueAt}
                onChange={(e) => setDueAt(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="task-est">Estimated minutes</Label>
              <Input
                id="task-est"
                type="number"
                min={5}
                max={1440}
                value={estimatedMinutes}
                onChange={(e) => setEstimatedMinutes(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="task-act">Actual minutes</Label>
              <Input
                id="task-act"
                type="number"
                min={0}
                max={10080}
                value={actualMinutes}
                onChange={(e) => setActualMinutes(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="task-recur">Recurrence (optional)</Label>
            <select
              id="task-recur"
              value={recurrenceFreq}
              onChange={(e) => setRecurrenceFreq(e.target.value)}
              className="flex h-9 w-full rounded-lg border border-border bg-surface px-3 text-sm text-foreground"
            >
              <option value="">Does not repeat</option>
              <option value="daily">Daily</option>
              <option value="weekdays">Weekdays</option>
              <option value="weekly">Weekly</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="task-notes">Notes</Label>
            <textarea
              id="task-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Links, page numbers, formulas..."
              className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-foreground placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
            />
          </div>

          {error && (
            <div className="rounded-lg border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : editingTask ? "Save Changes" : "Create Task"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
