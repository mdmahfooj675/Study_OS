import { useEffect, useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  Bell,
  Clock,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Square,
  Trash2,
  X,
} from "lucide-react";
import { Badge, Button, Card, Input, Label } from "@/components/ui/primitives";
import { academicsService } from "@/services/phase2";
import { sessionService, type StudySessionItem } from "@/services/phase3";
import { useAuthStore } from "@/store/authStore";
import { cn, formatMinutes } from "@/utils";

type Mode = "pomodoro" | "focus" | "short_break" | "long_break";

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

export function StudyTimerPage() {
  const user = useAuthStore((s) => s.user);
  const queryClient = useQueryClient();

  const pomConfig = user?.preferences?.pomodoro_config;
  const [mode, setMode] = useState<Mode>("pomodoro");
  const [focusMins, setFocusMins] = useState(pomConfig?.focus_minutes || 25);
  const [shortBreakMins, setShortBreakMins] = useState(pomConfig?.short_break_minutes || 5);
  const [longBreakMins, setLongBreakMins] = useState(pomConfig?.long_break_minutes || 15);
  const [autoTransition, setAutoTransition] = useState(pomConfig?.auto_transition || false);

  const [subjectId, setSubjectId] = useState("");
  const [topicId, setTopicId] = useState("");
  const [description, setDescription] = useState("");
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [intrReason, setIntrReason] = useState("");
  const [showIntrInput, setShowIntrInput] = useState(false);

  const [manualOpen, setManualOpen] = useState(false);
  const [manualMinutes, setManualMinutes] = useState("45");
  const [manualDesc, setManualDesc] = useState("");
  const [manualStartedAt, setManualStartedAt] = useState(() => {
    const d = new Date(Date.now() - 45 * 60000);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
      d.getHours()
    )}:${pad(d.getMinutes())}`;
  });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const notifiedRef = useRef(false);

  const { data: activeSession, refetch: refetchActive } = useQuery({
    queryKey: ["active-session"],
    queryFn: () => sessionService.getActive(),
  });

  const { data: history = [] } = useQuery({
    queryKey: ["study-sessions"],
    queryFn: () => sessionService.list(40),
  });

  const { data: subjects = [] } = useQuery({
    queryKey: ["subjects"],
    queryFn: () => academicsService.listSubjects(),
    staleTime: 2 * 60_000,
  });

  const { data: subjectDetail } = useQuery({
    queryKey: ["subject-detail", subjectId],
    queryFn: () => academicsService.getSubject(subjectId),
    enabled: Boolean(subjectId),
  });

  // Sync local state when persisted active session loads (survives refresh!)
  useEffect(() => {
    if (!activeSession) {
      setElapsedSeconds(0);
      notifiedRef.current = false;
      return;
    }
    setElapsedSeconds(activeSession.elapsed_seconds);
    if (activeSession.session_type !== "manual") {
      setMode(activeSession.session_type);
    }
    if (activeSession.subject_id) setSubjectId(activeSession.subject_id);
    if (activeSession.topic_id) setTopicId(activeSession.topic_id);
    if (activeSession.description) setDescription(activeSession.description);
  }, [activeSession]);

  // Live 1-second ticker when running
  useEffect(() => {
    if (!activeSession || activeSession.status !== "running") return;
    const interval = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [activeSession]);

  const targetSeconds =
    mode === "pomodoro"
      ? focusMins * 60
      : mode === "short_break"
      ? shortBreakMins * 60
      : mode === "long_break"
      ? longBreakMins * 60
      : 0;

  // Optional notification when countdown completes
  useEffect(() => {
    if (
      !activeSession ||
      activeSession.status !== "running" ||
      targetSeconds === 0 ||
      elapsedSeconds < targetSeconds ||
      notifiedRef.current
    ) {
      return;
    }
    notifiedRef.current = true;
    if (
      typeof Notification !== "undefined" &&
      Notification.permission === "granted"
    ) {
      new Notification("STUDY OS Timer Finished", {
        body: `Your ${mode.replace("_", " ")} session has ended.`,
      });
    }
    if (autoTransition) {
      void stopMutation.mutateAsync(false);
    }
  }, [elapsedSeconds, targetSeconds, activeSession, autoTransition, mode]);

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ["active-session"] });
    queryClient.invalidateQueries({ queryKey: ["study-sessions"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    queryClient.invalidateQueries({ queryKey: ["subjects"] });
    queryClient.invalidateQueries({ queryKey: ["subject-detail"] });
    queryClient.invalidateQueries({ queryKey: ["history"] });
  };

  const startMutation = useMutation({
    mutationFn: () =>
      sessionService.start({
        session_type: mode,
        subject_id: subjectId || null,
        topic_id: topicId || null,
        description: description.trim() || null,
        client_token:
          typeof crypto !== "undefined" && crypto.randomUUID
            ? crypto.randomUUID()
            : `sess-${Date.now()}`,
      }),
    onSuccess: () => {
      setErrorMsg(null);
      notifiedRef.current = false;
      invalidateAll();
    },
    onError: (err: Error) => {
      setErrorMsg(err.message);
      void refetchActive();
    },
  });

  const pauseMutation = useMutation({
    mutationFn: (id: string) => sessionService.pause(id),
    onSuccess: invalidateAll,
  });

  const resumeMutation = useMutation({
    mutationFn: (id: string) => sessionService.resume(id),
    onSuccess: invalidateAll,
  });

  const stopMutation = useMutation({
    mutationFn: (abandoned: boolean) =>
      sessionService.stop(activeSession!.id, {
        description: description.trim() || null,
        abandoned,
      }),
    onSuccess: () => {
      setElapsedSeconds(0);
      setDescription("");
      setShowIntrInput(false);
      invalidateAll();
    },
  });

  const intrMutation = useMutation({
    mutationFn: () =>
      sessionService.logInterruption(activeSession!.id, intrReason.trim(), 0),
    onSuccess: () => {
      setIntrReason("");
      setShowIntrInput(false);
      invalidateAll();
    },
  });

  const manualMutation = useMutation({
    mutationFn: () =>
      sessionService.addManual({
        subject_id: subjectId || null,
        topic_id: topicId || null,
        started_at: new Date(manualStartedAt).toISOString(),
        duration_minutes: Math.max(1, Math.round(Number(manualMinutes) || 30)),
        description: manualDesc.trim() || null,
      }),
    onSuccess: () => {
      setManualDesc("");
      setManualOpen(false);
      invalidateAll();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => sessionService.remove(id),
    onSuccess: invalidateAll,
  });

  const allTopics = subjectDetail
    ? [
        ...subjectDetail.units.flatMap((u) => u.topics),
        ...subjectDetail.unassigned_topics,
      ]
    : [];

  const displaySeconds =
    targetSeconds > 0 ? Math.max(0, targetSeconds - elapsedSeconds) : elapsedSeconds;
  const progressPct =
    targetSeconds > 0 ? Math.min(100, Math.round((elapsedSeconds / targetSeconds) * 100)) : 0;

  const requestNotificationPermission = async () => {
    if (typeof Notification === "undefined") return;
    await Notification.requestPermission();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Study Timer & Focus
          </h1>
          <p className="mt-1 text-xs text-secondary">
            Active timer persists in the database and survives browser refreshes with accurate elapsed time.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {typeof Notification !== "undefined" && Notification.permission !== "granted" && (
            <Button variant="ghost" size="sm" onClick={requestNotificationPermission}>
              <Bell className="h-3.5 w-3.5" />
              Enable Alerts
            </Button>
          )}
          <Button variant="secondary" size="sm" onClick={() => setManualOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            Manual Entry
          </Button>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Main Timer Card */}
        <Card className="flex flex-col justify-between p-6 lg:col-span-7">
          <div className="space-y-5">
            {/* Mode Switcher */}
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {(
                [
                  { id: "pomodoro", label: `Pomodoro (${focusMins}m)` },
                  { id: "focus", label: "Stopwatch" },
                  { id: "short_break", label: `Short Break (${shortBreakMins}m)` },
                  { id: "long_break", label: `Long Break (${longBreakMins}m)` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  disabled={Boolean(activeSession)}
                  onClick={() => setMode(tab.id)}
                  className={cn(
                    "rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-50",
                    mode === tab.id
                      ? "border-accent bg-accent-soft text-accent"
                      : "border-border bg-canvas text-secondary hover:bg-elevated"
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Clock display */}
            <div className="py-6 text-center">
              <div className="font-mono text-6xl font-semibold tracking-tight tabular-nums text-foreground sm:text-7xl">
                {formatClock(displaySeconds)}
              </div>
              <div className="mt-2 flex items-center justify-center gap-2 text-xs text-muted">
                {activeSession ? (
                  <>
                    <Badge variant={activeSession.status === "running" ? "success" : "warning"}>
                      {activeSession.status === "running" ? "Running" : "Paused"}
                    </Badge>
                    <span>Elapsed: {formatClock(elapsedSeconds)}</span>
                  </>
                ) : (
                  <span>Ready to start · {mode.replace("_", " ")}</span>
                )}
              </div>

              {targetSeconds > 0 && (
                <div className="mx-auto mt-5 h-1.5 max-w-sm overflow-hidden rounded-full bg-elevated">
                  <div
                    className="h-full rounded-full bg-accent transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              )}
            </div>

            {errorMsg && (
              <div className="flex items-center gap-2 rounded-lg border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Controls */}
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {!activeSession ? (
                <Button size="lg" onClick={() => startMutation.mutate()} disabled={startMutation.isPending}>
                  <Play className="h-4 w-4" />
                  Start Session
                </Button>
              ) : (
                <>
                  {activeSession.status === "running" ? (
                    <Button
                      size="lg"
                      variant="secondary"
                      onClick={() => pauseMutation.mutate(activeSession.id)}
                    >
                      <Pause className="h-4 w-4" />
                      Pause
                    </Button>
                  ) : (
                    <Button
                      size="lg"
                      onClick={() => resumeMutation.mutate(activeSession.id)}
                    >
                      <Play className="h-4 w-4" />
                      Resume
                    </Button>
                  )}
                  <Button
                    size="lg"
                    onClick={() => stopMutation.mutate(false)}
                    disabled={stopMutation.isPending}
                  >
                    <Square className="h-4 w-4" />
                    Stop & Save
                  </Button>
                  <Button
                    size="lg"
                    variant="ghost"
                    onClick={() => stopMutation.mutate(true)}
                    title="Reset & discard session"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Reset
                  </Button>
                </>
              )}
            </div>

            {/* Interruption Logger */}
            {activeSession && (
              <div className="border-t border-border pt-4">
                {!showIntrInput ? (
                  <div className="flex justify-center">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowIntrInput(true)}
                    >
                      + Log Interruption ({activeSession.interruption_count})
                    </Button>
                  </div>
                ) : (
                  <form
                    onSubmit={(e: FormEvent) => {
                      e.preventDefault();
                      if (intrReason.trim()) intrMutation.mutate();
                    }}
                    className="mx-auto flex max-w-md gap-2"
                  >
                    <Input
                      autoFocus
                      placeholder="What interrupted your focus?"
                      value={intrReason}
                      onChange={(e) => setIntrReason(e.target.value)}
                    />
                    <Button type="submit" size="sm">
                      Save
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => setShowIntrInput(false)}>
                      Cancel
                    </Button>
                  </form>
                )}
              </div>
            )}
          </div>
        </Card>

        {/* Context & Custom Pomodoro Settings */}
        <Card className="space-y-4 p-5 lg:col-span-5">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Session Details</h2>
            <p className="text-xs text-muted">Link this session to a subject and topic for accurate analytics.</p>
          </div>

          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Subject</Label>
              <select
                value={subjectId}
                onChange={(e) => {
                  setSubjectId(e.target.value);
                  setTopicId("");
                }}
                className="flex h-9 w-full rounded-lg border border-border bg-surface px-3 text-sm text-foreground"
              >
                <option value="">General Study</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code ? `${s.code} · ${s.name}` : s.name}
                  </option>
                ))}
              </select>
            </div>

            {subjectId && (
              <div className="space-y-1.5">
                <Label>Topic (auto-credits time invested)</Label>
                <select
                  value={topicId}
                  onChange={(e) => setTopicId(e.target.value)}
                  className="flex h-9 w-full rounded-lg border border-border bg-surface px-3 text-sm text-foreground"
                >
                  <option value="">None</option>
                  {allTopics.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="space-y-1.5">
              <Label>What are you working on?</Label>
              <Input
                placeholder="e.g., Operating Systems scheduling numericals"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </div>

          <div className="border-t border-border pt-4">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">
              Custom Pomodoro Durations
            </h3>
            <div className="grid grid-cols-3 gap-2.5">
              <div className="space-y-1">
                <Label className="text-[11px]">Focus (m)</Label>
                <Input
                  type="number"
                  min={5}
                  max={180}
                  value={focusMins}
                  onChange={(e) => setFocusMins(Math.max(5, Number(e.target.value) || 25))}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px]">Short (m)</Label>
                <Input
                  type="number"
                  min={1}
                  max={30}
                  value={shortBreakMins}
                  onChange={(e) => setShortBreakMins(Math.max(1, Number(e.target.value) || 5))}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px]">Long (m)</Label>
                <Input
                  type="number"
                  min={5}
                  max={60}
                  value={longBreakMins}
                  onChange={(e) => setLongBreakMins(Math.max(5, Number(e.target.value) || 15))}
                />
              </div>
            </div>
            <label className="mt-3 flex items-center gap-2 text-xs text-secondary">
              <input
                type="checkbox"
                checked={autoTransition}
                onChange={(e) => setAutoTransition(e.target.checked)}
                className="accent-accent"
              />
              Auto-save session when Pomodoro countdown ends
            </label>
          </div>
        </Card>
      </div>

      {/* Session History */}
      <Card className="overflow-hidden">
        <div className="border-b border-border px-4 py-3">
          <h2 className="text-sm font-semibold text-foreground">Recent Study Sessions</h2>
        </div>
        {history.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-10 text-center">
            <Clock className="h-7 w-7 text-muted/60" />
            <p className="mt-2 text-xs font-medium text-foreground">No sessions recorded yet</p>
            <p className="mt-0.5 text-[11px] text-muted">
              Start the timer or add a manual study session above.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {history.map((s: StudySessionItem) => (
              <li key={s.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-sm font-medium text-foreground">
                      {s.description || s.subject_name || "Study Session"}
                    </span>
                    <Badge variant={s.status === "completed" ? "success" : "neutral"}>
                      {s.session_type.replace("_", " ")}
                    </Badge>
                    {s.subject_name && (
                      <span className="text-[11px] text-secondary">{s.subject_name}</span>
                    )}
                  </div>
                  <div className="mt-0.5 text-[11px] text-muted">
                    {new Date(s.started_at).toLocaleString("en-IN", {
                      day: "numeric",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                    {s.interruption_count > 0 && ` · ${s.interruption_count} interruption(s)`}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs font-medium text-foreground">
                    {formatMinutes(Math.max(1, Math.round(s.duration_seconds / 60)))}
                  </span>
                  <button
                    type="button"
                    onClick={() => deleteMutation.mutate(s.id)}
                    title="Delete session"
                    className="rounded-md p-1.5 text-muted hover:bg-elevated hover:text-danger"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* Manual Entry Modal */}
      {manualOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setManualOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-border bg-surface p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold text-foreground">Log Manual Session</h2>
              <button onClick={() => setManualOpen(false)} className="text-muted">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                manualMutation.mutate();
              }}
              className="space-y-3"
            >
              <div className="space-y-1.5">
                <Label>Start Time</Label>
                <Input
                  type="datetime-local"
                  value={manualStartedAt}
                  onChange={(e) => setManualStartedAt(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Duration (minutes)</Label>
                <Input
                  type="number"
                  min={1}
                  max={960}
                  value={manualMinutes}
                  onChange={(e) => setManualMinutes(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Subject</Label>
                <select
                  value={subjectId}
                  onChange={(e) => setSubjectId(e.target.value)}
                  className="flex h-9 w-full rounded-lg border border-border bg-surface px-3 text-sm text-foreground"
                >
                  <option value="">General Study</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Description</Label>
                <Input
                  placeholder="What did you study?"
                  value={manualDesc}
                  onChange={(e) => setManualDesc(e.target.value)}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="ghost" onClick={() => setManualOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={manualMutation.isPending}>
                  Save Session
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
