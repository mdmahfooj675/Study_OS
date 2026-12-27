import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Code2,
  History,
  NotebookPen,
  Search,
} from "lucide-react";
import { Badge, Button, Card, Input, Label } from "@/components/ui/primitives";
import { historyService } from "@/services/phase3";
import { cn, formatMinutes, formatReadableDate } from "@/utils";

function shiftIsoDate(iso: string, deltaDays: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

export function LearningHistoryPage() {
  const queryClient = useQueryClient();
  const todayIso = new Date().toISOString().slice(0, 10);

  const [tab, setTab] = useState<"day" | "month" | "week" | "search">("day");
  const [selectedDate, setSelectedDate] = useState(todayIso);
  const [searchQuery, setSearchQuery] = useState("");
  const [reflection, setReflection] = useState("");
  const [moodScore, setMoodScore] = useState<number>(4);
  const [focusScore, setFocusScore] = useState<number>(4);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  const selYear = Number(selectedDate.slice(0, 4));
  const selMonth = Number(selectedDate.slice(5, 7));

  const { data: dayData, isLoading: loadingDay } = useQuery({
    queryKey: ["history", "day", selectedDate],
    queryFn: () => historyService.getDay(selectedDate),
    enabled: tab === "day",
  });

  const { data: monthData } = useQuery({
    queryKey: ["history", "month", selYear, selMonth],
    queryFn: () => historyService.getMonth(selYear, selMonth),
    enabled: tab === "month",
  });

  const { data: weekData } = useQuery({
    queryKey: ["history", "week", selectedDate],
    queryFn: () => historyService.getWeek(shiftIsoDate(selectedDate, -6)),
    enabled: tab === "week",
  });

  const { data: searchResults = [] } = useQuery({
    queryKey: ["history", "search", searchQuery],
    queryFn: () => historyService.search(searchQuery.trim()),
    enabled: tab === "search" && searchQuery.trim().length > 1,
  });

  useEffect(() => {
    setReflection(dayData?.review?.reflection || "");
    setMoodScore(dayData?.review?.mood_score || 4);
    setFocusScore(dayData?.review?.focus_score || 4);
    setSaveNotice(null);
  }, [dayData, selectedDate]);

  const saveReviewMutation = useMutation({
    mutationFn: () =>
      historyService.saveReview(selectedDate, {
        reflection: reflection.trim() || null,
        mood_score: moodScore,
        focus_score: focusScore,
      }),
    onSuccess: () => {
      setSaveNotice("Daily journal saved.");
      queryClient.invalidateQueries({ queryKey: ["history"] });
    },
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-accent" />
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              Learning History & Journal
            </h1>
          </div>
          <p className="mt-1 text-xs text-secondary">
            Select any previous date to reconstruct your study sessions, completed work, and reflections.
          </p>
        </div>

        {/* Date navigator */}
        <div className="flex items-center gap-1.5">
          <Button
            variant="secondary"
            size="icon"
            onClick={() => setSelectedDate(shiftIsoDate(selectedDate, -1))}
            aria-label="Previous day"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Input
            type="date"
            className="w-40"
            value={selectedDate}
            onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
          />
          <Button
            variant="secondary"
            size="icon"
            onClick={() => setSelectedDate(shiftIsoDate(selectedDate, 1))}
            aria-label="Next day"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
          {selectedDate !== todayIso && (
            <Button variant="ghost" size="sm" onClick={() => setSelectedDate(todayIso)}>
              Today
            </Button>
          )}
        </div>
      </div>

      {/* View tabs */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            { id: "day", label: "Daily Activity", icon: Clock },
            { id: "week", label: "Weekly Summary", icon: BookOpen },
            { id: "month", label: "Calendar Month", icon: Calendar },
            { id: "search", label: "Search History", icon: Search },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
              tab === id
                ? "border-accent bg-accent-soft text-accent"
                : "border-border bg-surface text-secondary hover:bg-elevated"
            )}
          >
            <Icon className="h-3.5 w-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* --- Daily Activity View --- */}
      {tab === "day" && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            <Card className="p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-foreground">
                    {formatReadableDate(selectedDate)}
                  </h2>
                  <p className="text-xs text-muted">
                    {dayData?.sessions.length || 0} sessions ·{" "}
                    {dayData?.tasks_completed.length || 0} tasks done ·{" "}
                    {dayData?.problems_solved.length || 0} problems solved
                  </p>
                </div>
                <Badge variant="accent">
                  {formatMinutes(dayData?.total_study_minutes || 0)} studied
                </Badge>
              </div>
            </Card>

            {loadingDay ? (
              <div className="h-48 animate-pulse rounded-xl bg-elevated" />
            ) : !dayData ? null : (
              <>
                {/* Subjects Studied */}
                {dayData.subjects_studied.length > 0 && (
                  <Card className="p-4">
                    <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">
                      Subjects Studied
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {dayData.subjects_studied.map((s) => (
                        <span
                          key={s.name}
                          className="inline-flex items-center gap-2 rounded-full border border-border bg-canvas px-3 py-1 text-xs"
                        >
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: s.color }}
                          />
                          <span className="font-medium text-foreground">{s.name}</span>
                          <span className="font-mono text-muted">
                            {formatMinutes(s.minutes)}
                          </span>
                        </span>
                      ))}
                    </div>
                  </Card>
                )}

                {/* Study Sessions Timeline */}
                <Card className="p-4">
                  <h3 className="mb-3 text-sm font-semibold text-foreground">Study Sessions</h3>
                  {dayData.sessions.length === 0 ? (
                    <p className="text-xs text-muted">No study sessions recorded on this date.</p>
                  ) : (
                    <ul className="space-y-2.5">
                      {dayData.sessions.map((s) => (
                        <li
                          key={s.id}
                          className="flex items-start justify-between gap-3 rounded-lg border border-border bg-canvas/60 px-3 py-2.5"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-foreground">
                              {s.description || s.subject_name || "Study Session"}
                            </div>
                            <div className="text-[11px] text-muted">
                              {s.subject_name && `${s.subject_name} · `}
                              {s.topic_name && `${s.topic_name} · `}
                              {s.session_type.replace("_", " ")}
                            </div>
                          </div>
                          <span className="shrink-0 font-mono text-xs text-secondary">
                            {formatMinutes(s.duration_minutes)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>

                {/* Tasks & Topics & Problems Grid */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <Card className="p-4">
                    <h3 className="mb-2.5 flex items-center gap-1.5 text-sm font-semibold text-foreground">
                      <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                      Tasks Completed ({dayData.tasks_completed.length})
                    </h3>
                    {dayData.tasks_completed.length === 0 ? (
                      <p className="text-xs text-muted">None completed on this date.</p>
                    ) : (
                      <ul className="space-y-1.5 text-xs">
                        {dayData.tasks_completed.map((t) => (
                          <li key={t.id} className="truncate text-foreground">
                            • {t.title}
                          </li>
                        ))}
                      </ul>
                    )}
                    {dayData.tasks_pending.length > 0 && (
                      <div className="mt-3 border-t border-border pt-2.5">
                        <div className="mb-1 text-[11px] font-medium text-muted">
                          Left Pending ({dayData.tasks_pending.length})
                        </div>
                        <ul className="space-y-1 text-xs text-secondary">
                          {dayData.tasks_pending.map((t) => (
                            <li key={t.id} className="truncate">
                              ◦ {t.title}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </Card>

                  <Card className="p-4">
                    <h3 className="mb-2.5 flex items-center gap-1.5 text-sm font-semibold text-foreground">
                      <Code2 className="h-4 w-4 text-sky-500" />
                      Topics & Problems
                    </h3>
                    {dayData.topics_completed.length === 0 &&
                    dayData.problems_solved.length === 0 ? (
                      <p className="text-xs text-muted">
                        No topics completed or coding problems solved on this date.
                      </p>
                    ) : (
                      <ul className="space-y-1.5 text-xs">
                        {dayData.topics_completed.map((tp) => (
                          <li key={tp.id} className="text-foreground">
                            <Badge variant="success" className="mr-1.5">
                              Topic
                            </Badge>
                            {tp.name}
                          </li>
                        ))}
                        {dayData.problems_solved.map((p) => (
                          <li key={p.id} className="text-foreground">
                            <Badge variant="accent" className="mr-1.5">
                              {p.platform}
                            </Badge>
                            {p.title}
                          </li>
                        ))}
                      </ul>
                    )}
                  </Card>
                </div>
              </>
            )}
          </div>

          {/* Daily Journal Panel */}
          <Card className="h-fit space-y-4 p-5 lg:col-span-4">
            <div>
              <h2 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                <NotebookPen className="h-4 w-4 text-accent" />
                Daily Learning Journal
              </h2>
              <p className="mt-0.5 text-xs text-muted">
                Capture what clicked, blockers, and next steps for {selectedDate}.
              </p>
            </div>

            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label>Reflection</Label>
                <textarea
                  rows={7}
                  value={reflection}
                  onChange={(e) => setReflection(e.target.value)}
                  placeholder="What did you learn today? What needs revision tomorrow?"
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-xs leading-relaxed text-foreground placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-[11px]">Mood (1–5)</Label>
                  <select
                    value={moodScore}
                    onChange={(e) => setMoodScore(Number(e.target.value))}
                    className="h-8 w-full rounded-lg border border-border bg-surface px-2 text-xs text-foreground"
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>
                        {n} / 5
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label className="text-[11px]">Focus (1–5)</Label>
                  <select
                    value={focusScore}
                    onChange={(e) => setFocusScore(Number(e.target.value))}
                    className="h-8 w-full rounded-lg border border-border bg-surface px-2 text-xs text-foreground"
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>
                        {n} / 5
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {saveNotice && (
                <p className="rounded-lg bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-600 dark:text-emerald-400">
                  {saveNotice}
                </p>
              )}

              <Button
                className="w-full"
                size="sm"
                onClick={() => saveReviewMutation.mutate()}
                disabled={saveReviewMutation.isPending}
              >
                {saveReviewMutation.isPending ? "Saving..." : "Save Journal Entry"}
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* --- Weekly Summary --- */}
      {tab === "week" && weekData && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <Card className="p-4">
              <div className="text-xs text-muted">7-Day Study Total</div>
              <div className="mt-1 font-mono text-2xl font-semibold text-foreground">
                {formatMinutes(weekData.total_study_minutes)}
              </div>
            </Card>
            <Card className="p-4">
              <div className="text-xs text-muted">Tasks Completed</div>
              <div className="mt-1 font-mono text-2xl font-semibold text-foreground">
                {weekData.total_tasks_completed}
              </div>
            </Card>
            <Card className="p-4">
              <div className="text-xs text-muted">Problems Solved</div>
              <div className="mt-1 font-mono text-2xl font-semibold text-foreground">
                {weekData.total_problems_solved}
              </div>
            </Card>
          </div>
          <Card className="divide-y divide-border overflow-hidden">
            {weekData.days.map((d) => (
              <button
                key={d.date}
                type="button"
                onClick={() => {
                  setSelectedDate(d.date);
                  setTab("day");
                }}
                className="flex w-full items-center justify-between px-4 py-3 text-left transition-colors hover:bg-elevated/50"
              >
                <div>
                  <div className="text-xs font-semibold text-foreground">{d.date}</div>
                  <div className="text-[11px] text-muted">
                    {d.sessions_count} sessions · {d.tasks_completed} tasks ·{" "}
                    {d.problems_solved} problems
                    {d.has_reflection && " · Journal saved"}
                  </div>
                </div>
                <Badge variant={d.study_minutes > 0 ? "accent" : "neutral"}>
                  {formatMinutes(d.study_minutes)}
                </Badge>
              </button>
            ))}
          </Card>
        </div>
      )}

      {/* --- Month Calendar View --- */}
      {tab === "month" && monthData && (
        <Card className="space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-foreground">
              {new Date(monthData.year, monthData.month - 1).toLocaleString("en-IN", {
                month: "long",
                year: "numeric",
              })}
            </h2>
            <div className="flex gap-3 text-xs text-secondary">
              <span>{formatMinutes(monthData.total_study_minutes)}</span>
              <span>· {monthData.total_tasks_completed} tasks</span>
              <span>· {monthData.total_problems_solved} problems</span>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
            {monthData.days.map((d) => {
              const active = d.study_minutes > 0 || d.tasks_completed > 0 || d.has_reflection;
              return (
                <button
                  key={d.date}
                  type="button"
                  onClick={() => {
                    setSelectedDate(d.date);
                    setTab("day");
                  }}
                  className={cn(
                    "flex flex-col items-start rounded-lg border p-2 text-left transition-colors hover:border-accent",
                    d.date === selectedDate
                      ? "border-accent bg-accent-soft/50"
                      : active
                      ? "border-border bg-surface"
                      : "border-border/50 bg-canvas/50"
                  )}
                >
                  <span className="font-mono text-xs font-semibold text-foreground">
                    {Number(d.date.slice(8, 10))}
                  </span>
                  <span className="mt-1 text-[10px] text-secondary">
                    {d.study_minutes > 0 ? formatMinutes(d.study_minutes) : "—"}
                  </span>
                  {d.has_reflection && (
                    <span className="mt-0.5 text-[9px] text-accent">Journal</span>
                  )}
                </button>
              );
            })}
          </div>
        </Card>
      )}

      {/* --- Search History --- */}
      {tab === "search" && (
        <div className="space-y-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted" />
            <Input
              autoFocus
              className="pl-9"
              placeholder="Search past sessions, tasks, or journal reflections..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <Card className="divide-y divide-border overflow-hidden">
            {searchQuery.trim().length <= 1 ? (
              <p className="p-6 text-center text-xs text-muted">
                Type at least 2 characters to search your learning history.
              </p>
            ) : searchResults.length === 0 ? (
              <p className="p-6 text-center text-xs text-muted">
                No history entries matched "{searchQuery}".
              </p>
            ) : (
              searchResults.map((item, idx) => (
                <button
                  key={`${item.type}-${idx}`}
                  type="button"
                  onClick={() => {
                    setSelectedDate(item.date);
                    setTab("day");
                  }}
                  className="flex w-full items-start justify-between gap-3 px-4 py-3 text-left hover:bg-elevated/40"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Badge variant="accent">{item.type}</Badge>
                      <span className="truncate text-xs font-medium text-foreground">
                        {item.title}
                      </span>
                    </div>
                    {item.snippet && (
                      <p className="mt-1 line-clamp-1 text-[11px] text-muted">{item.snippet}</p>
                    )}
                  </div>
                  <span className="shrink-0 font-mono text-[11px] text-muted">{item.date}</span>
                </button>
              ))
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
