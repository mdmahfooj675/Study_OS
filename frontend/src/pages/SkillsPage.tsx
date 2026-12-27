import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Circle, Clock, Plus, Sparkles, Trash2, X } from "lucide-react";
import { Badge, Button, Card, Input, Label } from "@/components/ui/primitives";
import { growthService, type SkillItem } from "@/services/phase4";
import { cn, formatMinutes } from "@/utils";

const CATEGORIES = ["Programming", "Computer Science", "AI/ML", "Development", "Custom"];

export function SkillsPage() {
  const queryClient = useQueryClient();
  const [catFilter, setCatFilter] = useState("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Programming");
  const [proficiency, setProficiency] = useState<SkillItem["proficiency"]>("beginner");
  const [nextObjective, setNextObjective] = useState("");

  const [selectedSkillId, setSelectedSkillId] = useState<string | null>(null);
  const [newTopicTitle, setNewTopicTitle] = useState("");
  const [logMinutes, setLogMinutes] = useState("45");
  const [logSummary, setLogSummary] = useState("");

  const { data: skills = [], isLoading } = useQuery({
    queryKey: ["skills", catFilter],
    queryFn: () => growthService.listSkills(catFilter === "all" ? undefined : catFilter),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["skills"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
  };

  const createMutation = useMutation({
    mutationFn: () =>
      growthService.createSkill({
        name: name.trim(),
        category,
        proficiency,
        status: "active",
        next_objective: nextObjective.trim() || null,
      }),
    onSuccess: (created) => {
      setName("");
      setNextObjective("");
      setModalOpen(false);
      setSelectedSkillId(created.id);
      invalidate();
    },
  });

  const updateMutation = useMutation({
    mutationFn: (args: { id: string; payload: Partial<SkillItem> }) =>
      growthService.updateSkill(args.id, args.payload),
    onSuccess: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => growthService.deleteSkill(id),
    onSuccess: () => {
      setSelectedSkillId(null);
      invalidate();
    },
  });

  const addTopicMutation = useMutation({
    mutationFn: () => growthService.addSkillTopic(selectedSkillId!, newTopicTitle.trim()),
    onSuccess: () => {
      setNewTopicTitle("");
      invalidate();
    },
  });

  const toggleTopicMutation = useMutation({
    mutationFn: (args: { id: string; status: string }) =>
      growthService.updateSkillTopic(args.id, args.status),
    onSuccess: invalidate,
  });

  const logProgressMutation = useMutation({
    mutationFn: () =>
      growthService.logSkillProgress(
        selectedSkillId!,
        Math.max(1, Math.round(Number(logMinutes) || 30)),
        logSummary.trim() || undefined
      ),
    onSuccess: () => {
      setLogSummary("");
      invalidate();
    },
  });

  const selected = skills.find((s) => s.id === selectedSkillId) || skills[0] || null;
  const effectiveSelectedId = selected?.id || null;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Skill Development Tracker
          </h1>
          <p className="mt-1 text-xs text-secondary">
            Track practice hours, topics, and self-assessed proficiency across technical domains.
          </p>
        </div>
        <Button size="sm" onClick={() => setModalOpen(true)}>
          <Plus className="h-3.5 w-3.5" />
          Add Skill
        </Button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {["all", ...CATEGORIES].map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCatFilter(cat)}
            className={cn(
              "rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
              catFilter === cat
                ? "border-accent bg-accent-soft text-accent"
                : "border-border bg-surface text-secondary hover:bg-elevated"
            )}
          >
            {cat === "all" ? "All Skills" : cat}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="h-48 animate-pulse rounded-xl bg-elevated" />
      ) : skills.length === 0 ? (
        <Card className="flex flex-col items-center justify-center p-12 text-center">
          <Sparkles className="h-8 w-8 text-muted/60" />
          <p className="mt-3 text-sm font-semibold text-foreground">No skills tracked yet</p>
          <p className="mt-1 max-w-sm text-xs text-muted">
            Add skills like Python, Java, React, FastAPI, Machine Learning, or System Design.
          </p>
          <Button size="sm" className="mt-4" onClick={() => setModalOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            Add your first skill
          </Button>
        </Card>
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Skills list */}
          <div className="space-y-2.5 lg:col-span-5">
            {skills.map((skill) => {
              const pct =
                skill.total_topics > 0
                  ? Math.round((skill.completed_topics / skill.total_topics) * 100)
                  : 0;
              return (
                <Card
                  key={skill.id}
                  onClick={() => setSelectedSkillId(skill.id)}
                  className={cn(
                    "cursor-pointer p-4 transition-colors hover:border-accent/50",
                    effectiveSelectedId === skill.id && "border-accent bg-accent-soft/20"
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-foreground">{skill.name}</div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
                        <span>{skill.category}</span>
                        <span>· {formatMinutes(skill.practice_minutes)} practiced</span>
                      </div>
                    </div>
                    <Badge variant="accent" className="capitalize">
                      {skill.proficiency}
                    </Badge>
                  </div>
                  {skill.total_topics > 0 && (
                    <div className="mt-3 space-y-1">
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-elevated">
                        <div
                          className="h-full rounded-full bg-accent"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="text-[10px] text-muted">
                        {skill.completed_topics}/{skill.total_topics} topics ({pct}%)
                      </div>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>

          {/* Selected skill detail */}
          {selected && (
            <Card className="space-y-5 p-5 lg:col-span-7">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-lg font-semibold text-foreground">{selected.name}</h2>
                  <p className="text-xs text-muted">
                    {selected.category} · {formatMinutes(selected.practice_minutes)} total practice
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={selected.proficiency}
                    onChange={(e) =>
                      updateMutation.mutate({
                        id: selected.id,
                        payload: { proficiency: e.target.value as SkillItem["proficiency"] },
                      })
                    }
                    className="h-8 rounded-lg border border-border bg-surface px-2.5 text-xs text-foreground"
                  >
                    <option value="beginner">Beginner</option>
                    <option value="elementary">Elementary</option>
                    <option value="intermediate">Intermediate</option>
                    <option value="advanced">Advanced</option>
                    <option value="expert">Expert</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => deleteMutation.mutate(selected.id)}
                    className="rounded-lg p-1.5 text-muted hover:bg-elevated hover:text-danger"
                    title="Delete skill"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {selected.next_objective && (
                <div className="rounded-lg border border-border bg-canvas px-3 py-2 text-xs text-secondary">
                  <strong className="text-foreground">Next objective:</strong>{" "}
                  {selected.next_objective}
                </div>
              )}

              {/* Log Practice */}
              <form
                onSubmit={(e: FormEvent) => {
                  e.preventDefault();
                  if (!effectiveSelectedId) return;
                  logProgressMutation.mutate();
                }}
                className="space-y-2 rounded-xl border border-border bg-canvas/60 p-3"
              >
                <div className="text-xs font-semibold text-foreground">Log Practice Session</div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    type="number"
                    min={1}
                    max={960}
                    className="w-28"
                    value={logMinutes}
                    onChange={(e) => setLogMinutes(e.target.value)}
                    placeholder="Minutes"
                  />
                  <Input
                    placeholder="What did you practice?"
                    value={logSummary}
                    onChange={(e) => setLogSummary(e.target.value)}
                    className="flex-1"
                  />
                  <Button type="submit" size="sm" disabled={logProgressMutation.isPending}>
                    <Clock className="h-3.5 w-3.5" />
                    Log
                  </Button>
                </div>
              </form>

              {/* Topics Checklist */}
              <div className="space-y-2.5">
                <div className="text-xs font-semibold text-foreground">Skill Topics & Milestones</div>
                <form
                  onSubmit={(e: FormEvent) => {
                    e.preventDefault();
                    if (newTopicTitle.trim() && effectiveSelectedId) addTopicMutation.mutate();
                  }}
                  className="flex gap-2"
                >
                  <Input
                    placeholder="Add topic (e.g., OOP Principles, Async/Await)..."
                    value={newTopicTitle}
                    onChange={(e) => setNewTopicTitle(e.target.value)}
                  />
                  <Button type="submit" size="sm">
                    Add
                  </Button>
                </form>

                {selected.topics.length === 0 ? (
                  <p className="text-xs text-muted">No topics added yet.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {selected.topics.map((t) => (
                      <li
                        key={t.id}
                        className="flex items-center gap-2 rounded-lg border border-border bg-canvas/40 px-3 py-2 text-xs"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            toggleTopicMutation.mutate({
                              id: t.id,
                              status: t.status === "completed" ? "not_started" : "completed",
                            })
                          }
                          className="text-muted hover:text-accent"
                        >
                          {t.status === "completed" ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                          ) : (
                            <Circle className="h-4 w-4" />
                          )}
                        </button>
                        <span
                          className={cn(
                            "text-foreground",
                            t.status === "completed" && "line-through text-muted"
                          )}
                        >
                          {t.title}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {selected.recent_progress.length > 0 && (
                <div className="space-y-2 border-t border-border pt-3">
                  <div className="text-xs font-semibold text-muted">Recent Practice Logs</div>
                  <ul className="space-y-1.5 text-xs">
                    {selected.recent_progress.slice(0, 5).map((p) => (
                      <li key={p.id} className="flex justify-between gap-2 text-secondary">
                        <span className="truncate">{p.summary || "Practice session"}</span>
                        <span className="shrink-0 font-mono text-muted">
                          {p.logged_date} · {formatMinutes(p.minutes_practiced)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Card>
          )}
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
              <h2 className="text-base font-semibold text-foreground">Add Skill</h2>
              <button onClick={() => setModalOpen(false)} className="text-muted">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (name.trim()) createMutation.mutate();
              }}
              className="space-y-3"
            >
              <div className="space-y-1.5">
                <Label>Skill Name *</Label>
                <Input
                  autoFocus
                  placeholder="e.g., Python, Machine Learning, React"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Category</Label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="flex h-9 w-full rounded-lg border border-border bg-surface px-3 text-sm text-foreground"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label>Current Proficiency</Label>
                  <select
                    value={proficiency}
                    onChange={(e) =>
                      setProficiency(e.target.value as SkillItem["proficiency"])
                    }
                    className="flex h-9 w-full rounded-lg border border-border bg-surface px-3 text-sm text-foreground"
                  >
                    <option value="beginner">Beginner</option>
                    <option value="elementary">Elementary</option>
                    <option value="intermediate">Intermediate</option>
                    <option value="advanced">Advanced</option>
                    <option value="expert">Expert</option>
                  </select>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Next Learning Objective</Label>
                <Input
                  placeholder="e.g., Build a CRUD API with JWT auth"
                  value={nextObjective}
                  onChange={(e) => setNextObjective(e.target.value)}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="ghost" onClick={() => setModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={createMutation.isPending}>
                  Add Skill
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
