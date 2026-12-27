import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  ChevronDown,
  ChevronRight,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import { Badge, Button, Card, Input, Label } from "@/components/ui/primitives";
import {
  academicsService,
  type SubjectSummary,
  type Topic,
  type TopicStatus,
} from "@/services/phase2";
import { cn, formatMinutes } from "@/utils";

const TOPIC_STATUS_META: Record<
  TopicStatus,
  { label: string; variant: "neutral" | "accent" | "success" | "warning" }
> = {
  not_started: { label: "Not Started", variant: "neutral" },
  learning: { label: "Learning", variant: "accent" },
  completed: { label: "Completed", variant: "success" },
  needs_revision: { label: "Needs Revision", variant: "warning" },
};

const COLORS = ["#4F46E5", "#10B981", "#0EA5E9", "#F59E0B", "#EC4899", "#8B5CF6", "#14B8A6"];

function TopicRow({
  topic,
  onUpdate,
  onDelete,
}: {
  topic: Topic;
  onUpdate: (payload: {
    status?: TopicStatus;
    revision_count?: number;
    time_invested_minutes?: number;
    notes?: string;
  }) => void;
  onDelete: () => void;
}) {
  const [notesOpen, setNotesOpen] = useState(false);
  const [notesDraft, setNotesDraft] = useState(topic.notes || "");
  const [timeDraft, setTimeDraft] = useState(String(topic.time_invested_minutes || 0));

  return (
    <div className="rounded-lg border border-border bg-canvas/60 px-3 py-2.5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                "text-xs font-medium text-foreground",
                topic.status === "completed" && "text-emerald-600 dark:text-emerald-400"
              )}
            >
              {topic.name}
            </span>
            <Badge variant={TOPIC_STATUS_META[topic.status]?.variant || "neutral"}>
              {TOPIC_STATUS_META[topic.status]?.label || topic.status}
            </Badge>
            {topic.revision_count > 0 && (
              <span className="text-[11px] text-muted">
                Rev ×{topic.revision_count}
              </span>
            )}
            {topic.time_invested_minutes > 0 && (
              <span className="text-[11px] text-muted">
                {formatMinutes(topic.time_invested_minutes)}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <select
            value={topic.status}
            onChange={(e) => onUpdate({ status: e.target.value as TopicStatus })}
            className="h-7 rounded-md border border-border bg-surface px-2 text-[11px] text-foreground"
            aria-label={`Status for ${topic.name}`}
          >
            <option value="not_started">Not Started</option>
            <option value="learning">Learning</option>
            <option value="completed">Completed</option>
            <option value="needs_revision">Needs Revision</option>
          </select>
          <button
            type="button"
            title="Increment revision count"
            onClick={() => onUpdate({ revision_count: topic.revision_count + 1 })}
            className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-surface px-2 text-[11px] text-secondary hover:bg-elevated hover:text-foreground"
          >
            <RotateCcw className="h-3 w-3" />
            Revise
          </button>
          <button
            type="button"
            onClick={() => setNotesOpen((v) => !v)}
            className="inline-flex h-7 items-center rounded-md border border-border bg-surface px-2 text-[11px] text-secondary hover:bg-elevated hover:text-foreground"
          >
            {notesOpen ? "Hide" : "Notes"}
          </button>
          <button
            type="button"
            onClick={onDelete}
            title="Delete topic"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted hover:bg-elevated hover:text-danger"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {notesOpen && (
        <div className="mt-2.5 space-y-2 border-t border-border pt-2.5">
          <div className="flex items-center gap-2">
            <Label className="shrink-0">Time invested (min):</Label>
            <Input
              type="number"
              min={0}
              className="h-7 w-24 text-xs"
              value={timeDraft}
              onChange={(e) => setTimeDraft(e.target.value)}
            />
          </div>
          <textarea
            rows={2}
            value={notesDraft}
            onChange={(e) => setNotesDraft(e.target.value)}
            placeholder="Personal notes, formulas, links..."
            className="w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs text-foreground"
          />
          <div className="flex justify-end">
            <Button
              size="sm"
              onClick={() => {
                onUpdate({
                  notes: notesDraft,
                  time_invested_minutes: Math.max(0, Math.round(Number(timeDraft) || 0)),
                });
                setNotesOpen(false);
              }}
            >
              Save Notes
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export function SubjectsPage() {
  const queryClient = useQueryClient();
  const [selectedSemesterId, setSelectedSemesterId] = useState<string>("");
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);
  const [expandedUnits, setExpandedUnits] = useState<Record<string, boolean>>({});

  // Modals
  const [semModalOpen, setSemModalOpen] = useState(false);
  const [semName, setSemName] = useState("");
  const [semNum, setSemNum] = useState("");

  const [subjModalOpen, setSubjModalOpen] = useState(false);
  const [subjName, setSubjName] = useState("");
  const [subjCode, setSubjCode] = useState("");
  const [subjColor, setSubjColor] = useState(COLORS[0]);
  const [subjExamDate, setSubjExamDate] = useState("");
  const [subjSemesterId, setSubjSemesterId] = useState("");

  const [newUnitTitle, setNewUnitTitle] = useState("");
  const [newTopicName, setNewTopicName] = useState("");
  const [newTopicUnitId, setNewTopicUnitId] = useState("");

  const { data: semesters = [] } = useQuery({
    queryKey: ["semesters"],
    queryFn: () => academicsService.listSemesters(),
    staleTime: 2 * 60_000,
  });

  const { data: subjects = [], isLoading } = useQuery({
    queryKey: ["subjects", selectedSemesterId],
    queryFn: () => academicsService.listSubjects(selectedSemesterId || undefined),
    staleTime: 2 * 60_000,
  });

  const { data: subjectDetail } = useQuery({
    queryKey: ["subject-detail", selectedSubjectId],
    queryFn: () => academicsService.getSubject(selectedSubjectId!),
    enabled: Boolean(selectedSubjectId),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["semesters"] });
    queryClient.invalidateQueries({ queryKey: ["subjects"] });
    queryClient.invalidateQueries({ queryKey: ["subject-detail"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
  };

  const createSemMutation = useMutation({
    mutationFn: () =>
      academicsService.createSemester({
        name: semName.trim(),
        number: semNum ? Number(semNum) : undefined,
        is_current: semesters.length === 0,
      }),
    onSuccess: () => {
      setSemName("");
      setSemNum("");
      setSemModalOpen(false);
      invalidate();
    },
  });

  const createSubjMutation = useMutation({
    mutationFn: () =>
      academicsService.createSubject({
        name: subjName.trim(),
        code: subjCode.trim() || null,
        color: subjColor,
        exam_date: subjExamDate || null,
        semester_id: subjSemesterId || selectedSemesterId || null,
      }),
    onSuccess: (created) => {
      setSubjName("");
      setSubjCode("");
      setSubjExamDate("");
      setSubjModalOpen(false);
      setSelectedSubjectId(created.id);
      invalidate();
    },
  });

  const deleteSubjMutation = useMutation({
    mutationFn: (id: string) => academicsService.deleteSubject(id),
    onSuccess: () => {
      setSelectedSubjectId(null);
      invalidate();
    },
  });

  const createUnitMutation = useMutation({
    mutationFn: () =>
      academicsService.createUnit(selectedSubjectId!, { title: newUnitTitle.trim() }),
    onSuccess: (u) => {
      setNewUnitTitle("");
      setExpandedUnits((prev) => ({ ...prev, [u.id]: true }));
      invalidate();
    },
  });

  const deleteUnitMutation = useMutation({
    mutationFn: (unitId: string) => academicsService.deleteUnit(unitId),
    onSuccess: invalidate,
  });

  const createTopicMutation = useMutation({
    mutationFn: () =>
      academicsService.createTopic(selectedSubjectId!, {
        name: newTopicName.trim(),
        unit_id: newTopicUnitId || null,
      }),
    onSuccess: () => {
      setNewTopicName("");
      invalidate();
    },
  });

  const updateTopicMutation = useMutation({
    mutationFn: (args: {
      id: string;
      payload: {
        status?: TopicStatus;
        revision_count?: number;
        time_invested_minutes?: number;
        notes?: string;
      };
    }) => academicsService.updateTopic(args.id, args.payload),
    onSuccess: invalidate,
  });

  const deleteTopicMutation = useMutation({
    mutationFn: (id: string) => academicsService.deleteTopic(id),
    onSuccess: invalidate,
  });

  const handleAddUnit = (e: FormEvent) => {
    e.preventDefault();
    if (!newUnitTitle.trim() || !selectedSubjectId) return;
    createUnitMutation.mutate();
  };

  const handleAddTopic = (e: FormEvent) => {
    e.preventDefault();
    if (!newTopicName.trim() || !selectedSubjectId) return;
    createTopicMutation.mutate();
  };

  // --- Detail View ---
  if (selectedSubjectId && subjectDetail) {
    const daysToExam = subjectDetail.exam_date
      ? Math.ceil(
          (new Date(subjectDetail.exam_date).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
        )
      : null;

    return (
      <div className="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <button
              type="button"
              onClick={() => setSelectedSubjectId(null)}
              className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-secondary hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              All Subjects
            </button>
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className="h-3.5 w-3.5 rounded-full"
                style={{ backgroundColor: subjectDetail.color }}
              />
              <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                {subjectDetail.name}
              </h1>
              {subjectDetail.code && <Badge>{subjectDetail.code}</Badge>}
              {subjectDetail.semester_name && (
                <Badge variant="accent">{subjectDetail.semester_name}</Badge>
              )}
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-4 text-xs text-secondary">
              <span>
                {subjectDetail.completed_topics}/{subjectDetail.total_topics} topics completed
              </span>
              <span>{formatMinutes(subjectDetail.time_invested_minutes)} invested</span>
              {subjectDetail.exam_date && (
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" />
                  Exam: {subjectDetail.exam_date}
                  {daysToExam !== null && daysToExam >= 0 && ` (${daysToExam}d left)`}
                </span>
              )}
            </div>
          </div>

          <Button
            variant="danger"
            size="sm"
            onClick={() => deleteSubjMutation.mutate(subjectDetail.id)}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete Subject
          </Button>
        </div>

        {/* Completion bar */}
        <Card className="p-4">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-medium text-foreground">Syllabus Completion</span>
            <span className="font-mono font-semibold text-accent">
              {subjectDetail.syllabus_completion_pct}%
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-elevated">
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${subjectDetail.syllabus_completion_pct}%`,
                backgroundColor: subjectDetail.color,
              }}
            />
          </div>
          <div className="mt-2.5 flex flex-wrap gap-3 text-[11px] text-muted">
            <span>Learning: {subjectDetail.learning_topics}</span>
            <span>Completed: {subjectDetail.completed_topics}</span>
            <span>Needs Revision: {subjectDetail.needs_revision_topics}</span>
          </div>
        </Card>

        {/* Add Unit / Add Topic forms */}
        <div className="grid gap-3 lg:grid-cols-2">
          <Card className="p-3">
            <form onSubmit={handleAddUnit} className="flex gap-2">
              <Input
                placeholder="New unit (e.g., Unit 1: Process Management)"
                value={newUnitTitle}
                onChange={(e) => setNewUnitTitle(e.target.value)}
              />
              <Button type="submit" size="sm" disabled={createUnitMutation.isPending}>
                <Plus className="h-3.5 w-3.5" />
                Add Unit
              </Button>
            </form>
          </Card>

          <Card className="p-3">
            <form onSubmit={handleAddTopic} className="flex flex-col gap-2 sm:flex-row">
              <Input
                placeholder="New topic name..."
                value={newTopicName}
                onChange={(e) => setNewTopicName(e.target.value)}
                className="flex-1"
              />
              <select
                value={newTopicUnitId}
                onChange={(e) => setNewTopicUnitId(e.target.value)}
                className="h-8 rounded-lg border border-border bg-surface px-2.5 text-xs text-foreground"
              >
                <option value="">No unit</option>
                {subjectDetail.units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.title}
                  </option>
                ))}
              </select>
              <Button type="submit" size="sm" disabled={createTopicMutation.isPending}>
                <Plus className="h-3.5 w-3.5" />
                Add Topic
              </Button>
            </form>
          </Card>
        </div>

        {/* Units Accordion */}
        <div className="space-y-3">
          {subjectDetail.units.map((unit) => {
            const open = expandedUnits[unit.id] ?? true;
            return (
              <Card key={unit.id} className="overflow-hidden">
                <div className="flex items-center justify-between border-b border-border px-4 py-3">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedUnits((prev) => ({ ...prev, [unit.id]: !open }))
                    }
                    className="flex min-w-0 flex-1 items-center gap-2 text-left"
                  >
                    {open ? (
                      <ChevronDown className="h-4 w-4 text-muted" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-muted" />
                    )}
                    <span className="truncate text-sm font-semibold text-foreground">
                      {unit.title}
                    </span>
                    <Badge>
                      {unit.completed_topics}/{unit.total_topics} · {unit.completion_pct}%
                    </Badge>
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteUnitMutation.mutate(unit.id)}
                    title="Delete unit"
                    className="rounded-md p-1 text-muted hover:bg-elevated hover:text-danger"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                {open && (
                  <div className="space-y-2 p-3">
                    {unit.topics.length === 0 ? (
                      <p className="py-2 text-center text-xs text-muted">
                        No topics in this unit yet. Add one above.
                      </p>
                    ) : (
                      unit.topics.map((topic) => (
                        <TopicRow
                          key={topic.id}
                          topic={topic}
                          onUpdate={(payload) =>
                            updateTopicMutation.mutate({ id: topic.id, payload })
                          }
                          onDelete={() => deleteTopicMutation.mutate(topic.id)}
                        />
                      ))
                    )}
                  </div>
                )}
              </Card>
            );
          })}

          {subjectDetail.unassigned_topics.length > 0 && (
            <Card className="p-4">
              <h3 className="mb-3 text-sm font-semibold text-foreground">General Topics</h3>
              <div className="space-y-2">
                {subjectDetail.unassigned_topics.map((topic) => (
                  <TopicRow
                    key={topic.id}
                    topic={topic}
                    onUpdate={(payload) =>
                      updateTopicMutation.mutate({ id: topic.id, payload })
                    }
                    onDelete={() => deleteTopicMutation.mutate(topic.id)}
                  />
                ))}
              </div>
            </Card>
          )}
        </div>
      </div>
    );
  }

  // --- Subjects Overview Grid ---
  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Subjects & Syllabus
          </h1>
          <p className="mt-1 text-xs text-secondary">
            Track semesters, units, topics, exam dates, revisions, and syllabus completion %.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => setSemModalOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            New Semester
          </Button>
          <Button size="sm" onClick={() => setSubjModalOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            New Subject
          </Button>
        </div>
      </div>

      {/* Semester filter pills */}
      {semesters.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedSemesterId("")}
            className={cn(
              "rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
              selectedSemesterId === ""
                ? "border-accent bg-accent-soft text-accent"
                : "border-border bg-surface text-secondary hover:bg-elevated"
            )}
          >
            All Semesters
          </button>
          {semesters.map((sem) => (
            <button
              key={sem.id}
              type="button"
              onClick={() => setSelectedSemesterId(sem.id)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
                selectedSemesterId === sem.id
                  ? "border-accent bg-accent-soft text-accent"
                  : "border-border bg-surface text-secondary hover:bg-elevated"
              )}
            >
              <span>{sem.name}</span>
              <span className="rounded-full bg-elevated px-1.5 py-0.5 font-mono text-[10px] text-muted">
                {sem.subject_count}
              </span>
            </button>
          ))}
        </div>
      )}

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 animate-pulse">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-44 rounded-xl bg-elevated" />
          ))}
        </div>
      ) : subjects.length === 0 ? (
        <Card className="flex flex-col items-center justify-center p-12 text-center">
          <BookOpen className="h-8 w-8 text-muted/60" />
          <p className="mt-3 text-sm font-semibold text-foreground">No subjects added yet</p>
          <p className="mt-1 max-w-sm text-xs text-muted">
            Add subjects like Artificial Intelligence, Operating Systems, or OOP to organize units and track syllabus progress.
          </p>
          <Button size="sm" className="mt-4" onClick={() => setSubjModalOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            Add your first subject
          </Button>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {subjects.map((subj: SubjectSummary) => (
            <Card
              key={subj.id}
              onClick={() => setSelectedSubjectId(subj.id)}
              className="group cursor-pointer overflow-hidden transition-colors hover:border-accent/50"
            >
              <div className="h-1.5 w-full" style={{ backgroundColor: subj.color }} />
              <div className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="truncate text-sm font-semibold text-foreground group-hover:text-accent">
                      {subj.name}
                    </h2>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
                      {subj.code && <span>{subj.code}</span>}
                      {subj.semester_name && <span>· {subj.semester_name}</span>}
                    </div>
                  </div>
                  <Badge variant="accent">{subj.syllabus_completion_pct}%</Badge>
                </div>

                <div className="h-1.5 w-full overflow-hidden rounded-full bg-elevated">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${subj.syllabus_completion_pct}%`,
                      backgroundColor: subj.color,
                    }}
                  />
                </div>

                <div className="flex items-center justify-between text-[11px] text-secondary">
                  <span>
                    {subj.unit_count} units · {subj.completed_topics}/{subj.total_topics} topics
                  </span>
                  {subj.exam_date && (
                    <span className="text-muted">Exam {subj.exam_date}</span>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Semester Modal */}
      {semModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setSemModalOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-border bg-surface p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold text-foreground">New Semester</h2>
              <button onClick={() => setSemModalOpen(false)} className="text-muted">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (semName.trim()) createSemMutation.mutate();
              }}
              className="space-y-3"
            >
              <div className="space-y-1.5">
                <Label>Semester Name *</Label>
                <Input
                  autoFocus
                  placeholder="e.g., Semester 5"
                  value={semName}
                  onChange={(e) => setSemName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Number (optional)</Label>
                <Input
                  type="number"
                  min={1}
                  max={20}
                  value={semNum}
                  onChange={(e) => setSemNum(e.target.value)}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="ghost" onClick={() => setSemModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={createSemMutation.isPending}>
                  Create
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Subject Modal */}
      {subjModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setSubjModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-border bg-surface p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold text-foreground">New Subject</h2>
              <button onClick={() => setSubjModalOpen(false)} className="text-muted">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (subjName.trim()) createSubjMutation.mutate();
              }}
              className="space-y-3"
            >
              <div className="space-y-1.5">
                <Label>Subject Name *</Label>
                <Input
                  autoFocus
                  placeholder="e.g., Artificial Intelligence"
                  value={subjName}
                  onChange={(e) => setSubjName(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Code</Label>
                  <Input
                    placeholder="e.g., CS305"
                    value={subjCode}
                    onChange={(e) => setSubjCode(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Exam Date</Label>
                  <Input
                    type="date"
                    value={subjExamDate}
                    onChange={(e) => setSubjExamDate(e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Semester</Label>
                <select
                  value={subjSemesterId}
                  onChange={(e) => setSubjSemesterId(e.target.value)}
                  className="flex h-9 w-full rounded-lg border border-border bg-surface px-3 text-sm text-foreground"
                >
                  <option value="">None</option>
                  {semesters.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Accent Color</Label>
                <div className="flex gap-2">
                  {COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setSubjColor(c)}
                      className={cn(
                        "h-7 w-7 rounded-full border-2 transition-transform",
                        subjColor === c ? "scale-110 border-foreground" : "border-transparent"
                      )}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="ghost" onClick={() => setSubjModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={createSubjMutation.isPending}>
                  Create Subject
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
