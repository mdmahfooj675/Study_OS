import { useState } from "react";
import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/react/daygrid";
import timeGridPlugin from "@fullcalendar/react/timegrid";
import listPlugin from "@fullcalendar/react/list";
import interactionPlugin from "@fullcalendar/react/interaction";
import breezyThemePlugin from "@fullcalendar/react/themes/breezy";
import "@fullcalendar/react/skeleton.css";
import "@fullcalendar/react/themes/breezy/theme.css";
import "@fullcalendar/react/themes/breezy/palettes/indigo.css";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Plus, RotateCcw, X } from "lucide-react";
import { Badge, Button, Card, Input, Label } from "@/components/ui/primitives";
import { academicsService } from "@/services/phase2";
import { productivityService } from "@/services/phase5";
import { useUIStore } from "@/store/uiStore";

export function CalendarPage() {
  const queryClient = useQueryClient();
  const theme = useUIStore((s) => s.theme);
  const isDark =
    theme === "dark" ||
    (theme === "system" &&
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [eventType, setEventType] = useState<
    "study" | "exam" | "revision" | "deadline" | "milestone" | "personal"
  >("study");
  const [startAt, setStartAt] = useState(() => {
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T10:00`;
  });
  const [endAt, setEndAt] = useState("");
  const [allDay, setAllDay] = useState(false);
  const [revSubjectId, setRevSubjectId] = useState("");
  const [revTopicId, setRevTopicId] = useState("");

  const { data: events = [] } = useQuery({
    queryKey: ["calendar-events"],
    queryFn: () => productivityService.listCalendarEvents(),
  });

  const { data: revisions = [] } = useQuery({
    queryKey: ["revisions"],
    queryFn: () => productivityService.listRevisions(),
  });

  const { data: subjects = [] } = useQuery({
    queryKey: ["subjects"],
    queryFn: () => academicsService.listSubjects(),
    staleTime: 2 * 60_000,
  });

  const { data: subjectDetail } = useQuery({
    queryKey: ["subject-detail", revSubjectId],
    queryFn: () => academicsService.getSubject(revSubjectId),
    enabled: Boolean(revSubjectId),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["calendar-events"] });
    queryClient.invalidateQueries({ queryKey: ["revisions"] });
  };

  const createEventMutation = useMutation({
    mutationFn: () =>
      productivityService.createCalendarEvent({
        title: title.trim(),
        event_type: eventType,
        start_at: new Date(startAt).toISOString(),
        end_at: endAt ? new Date(endAt).toISOString() : null,
        all_day: allDay,
      }),
    onSuccess: () => {
      setTitle("");
      setEndAt("");
      setModalOpen(false);
      invalidate();
    },
  });

  const scheduleRevMutation = useMutation({
    mutationFn: () => productivityService.scheduleRevisions(revTopicId, [1, 3, 7, 14, 30]),
    onSuccess: () => {
      setRevTopicId("");
      invalidate();
    },
  });

  const completeRevMutation = useMutation({
    mutationFn: (id: string) => productivityService.completeRevision(id, 4),
    onSuccess: invalidate,
  });

  const allTopics = subjectDetail
    ? [...subjectDetail.units.flatMap((u) => u.topics), ...subjectDetail.unassigned_topics]
    : [];

  const dueRevisions = revisions.filter((r) => r.status === "due");

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Calendar & Revisions
          </h1>
          <p className="mt-1 text-xs text-secondary">
            Unified FullCalendar combining events, tasks, exams, study sessions, goals, milestones, and spaced revisions.
          </p>
        </div>
        <Button size="sm" onClick={() => setModalOpen(true)}>
          <Plus className="h-3.5 w-3.5" />
          Add Event
        </Button>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-2 text-[11px]">
        {[
          { label: "Study Event", color: "#4F46E5" },
          { label: "Session", color: "#10B981" },
          { label: "Task", color: "#6366F1" },
          { label: "Exam", color: "#EF4444" },
          { label: "Revision", color: "#F59E0B" },
          { label: "Goal", color: "#0EA5E9" },
          { label: "Milestone", color: "#8B5CF6" },
        ].map((l) => (
          <span
            key={l.label}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-0.5 text-secondary"
          >
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: l.color }} />
            {l.label}
          </span>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* FullCalendar */}
        <Card
          className="overflow-x-auto p-4 lg:col-span-8 studyos-calendar"
          data-color-scheme={isDark ? "dark" : "light"}
        >
          <FullCalendar
            plugins={[
              breezyThemePlugin,
              dayGridPlugin,
              timeGridPlugin,
              listPlugin,
              interactionPlugin,
            ]}
            initialView="dayGridMonth"
            headerToolbar={{
              left: "prev,next today",
              center: "title",
              right: "dayGridMonth,timeGridWeek,timeGridDay,listWeek",
            }}
            events={events.map((ev) => ({
              id: ev.id,
              title: ev.title,
              start: ev.start,
              end: ev.end || undefined,
              allDay: ev.all_day,
              backgroundColor: ev.color,
              borderColor: ev.color,
              textColor: "#ffffff",
            }))}
            dayMaxEvents={3}
            fixedWeekCount={false}
            height="auto"
            dateClick={(info) => {
              setStartAt(`${info.dateStr}T10:00`);
              setModalOpen(true);
            }}
          />
        </Card>

        {/* Spaced Repetition Scheduler */}
        <Card className="h-fit space-y-4 p-4 lg:col-span-4">
          <div>
            <h2 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
              <RotateCcw className="h-4 w-4 text-amber-500" />
              Spaced Repetition (1/3/7/14/30d)
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              Schedule intelligent revision intervals for any syllabus topic.
            </p>
          </div>

          <div className="space-y-2 rounded-xl border border-border bg-canvas/60 p-3">
            <select
              value={revSubjectId}
              onChange={(e) => {
                setRevSubjectId(e.target.value);
                setRevTopicId("");
              }}
              className="flex h-8 w-full rounded-lg border border-border bg-surface px-2.5 text-xs text-foreground"
            >
              <option value="">Select subject...</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            {revSubjectId && (
              <select
                value={revTopicId}
                onChange={(e) => setRevTopicId(e.target.value)}
                className="flex h-8 w-full rounded-lg border border-border bg-surface px-2.5 text-xs text-foreground"
              >
                <option value="">Select topic...</option>
                {allTopics.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            )}
            <Button
              size="sm"
              className="w-full"
              disabled={!revTopicId || scheduleRevMutation.isPending}
              onClick={() => scheduleRevMutation.mutate()}
            >
              Schedule 5 Revisions
            </Button>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-muted">
              Due & Upcoming ({dueRevisions.length})
            </div>
            {dueRevisions.length === 0 ? (
              <p className="text-xs text-muted">No pending revisions scheduled.</p>
            ) : (
              <ul className="space-y-2">
                {dueRevisions.slice(0, 8).map((r) => (
                  <li
                    key={r.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border bg-canvas/50 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-medium text-foreground">{r.topic_name}</div>
                      <div className="text-[11px] text-muted">
                        Day +{r.interval_days} · Due {r.due_date}
                        {r.is_overdue && (
                          <Badge variant="danger" className="ml-1.5">
                            Overdue
                          </Badge>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => completeRevMutation.mutate(r.id)}
                      className="text-muted hover:text-emerald-500"
                      title="Mark revised"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>
      </div>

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
              <h2 className="text-base font-semibold text-foreground">New Calendar Event</h2>
              <button onClick={() => setModalOpen(false)} className="text-muted">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (title.trim()) createEventMutation.mutate();
              }}
              className="space-y-3"
            >
              <div className="space-y-1.5">
                <Label>Title *</Label>
                <Input
                  autoFocus
                  placeholder="e.g., AI Unit 2 Revision Block"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Type</Label>
                <select
                  value={eventType}
                  onChange={(e) => setEventType(e.target.value as typeof eventType)}
                  className="flex h-9 w-full rounded-lg border border-border bg-surface px-3 text-sm text-foreground"
                >
                  <option value="study">Study Block</option>
                  <option value="revision">Revision</option>
                  <option value="exam">Exam</option>
                  <option value="deadline">Deadline</option>
                  <option value="milestone">Milestone</option>
                  <option value="personal">Personal</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Start</Label>
                  <Input
                    type="datetime-local"
                    value={startAt}
                    onChange={(e) => setStartAt(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>End (optional)</Label>
                  <Input
                    type="datetime-local"
                    value={endAt}
                    onChange={(e) => setEndAt(e.target.value)}
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs text-secondary">
                <input
                  type="checkbox"
                  checked={allDay}
                  onChange={(e) => setAllDay(e.target.checked)}
                  className="accent-accent"
                />
                All-day event
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="ghost" onClick={() => setModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={createEventMutation.isPending}>
                  Create Event
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
