import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Circle,
  ExternalLink,
  FolderKanban,
  Github,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { Badge, Button, Card, Input, Label } from "@/components/ui/primitives";
import { growthService, type ProjectItem } from "@/services/phase4";
import { cn } from "@/utils";

export function ProjectsPage() {
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Full-Stack");
  const [stackInput, setStackInput] = useState("");
  const [githubUrl, setGithubUrl] = useState("");
  const [liveUrl, setLiveUrl] = useState("");
  const [deadline, setDeadline] = useState("");

  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newMilestoneTitle, setNewMilestoneTitle] = useState("");

  const { data: projects = [], isLoading } = useQuery({
    queryKey: ["projects"],
    queryFn: () => growthService.listProjects(),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["projects"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
  };

  const createMutation = useMutation({
    mutationFn: () =>
      growthService.createProject({
        name: name.trim(),
        description: description.trim() || null,
        category: category.trim() || null,
        tech_stack: stackInput
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        github_url: githubUrl.trim() || null,
        live_url: liveUrl.trim() || null,
        deadline: deadline || null,
        status: "active",
      }),
    onSuccess: (created) => {
      setName("");
      setDescription("");
      setStackInput("");
      setGithubUrl("");
      setLiveUrl("");
      setDeadline("");
      setModalOpen(false);
      setSelectedId(created.id);
      invalidate();
    },
  });

  const updateMutation = useMutation({
    mutationFn: (args: { id: string; payload: Partial<ProjectItem> }) =>
      growthService.updateProject(args.id, args.payload),
    onSuccess: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => growthService.deleteProject(id),
    onSuccess: () => {
      setSelectedId(null);
      invalidate();
    },
  });

  const addTaskMutation = useMutation({
    mutationFn: () => growthService.addProjectTask(selected!.id, newTaskTitle.trim()),
    onSuccess: () => {
      setNewTaskTitle("");
      invalidate();
    },
  });

  const toggleTaskMutation = useMutation({
    mutationFn: (args: { id: string; status: string }) =>
      growthService.updateProjectTask(args.id, args.status),
    onSuccess: invalidate,
  });

  const addMilestoneMutation = useMutation({
    mutationFn: () => growthService.addMilestone(selected!.id, newMilestoneTitle.trim()),
    onSuccess: () => {
      setNewMilestoneTitle("");
      invalidate();
    },
  });

  const toggleMilestoneMutation = useMutation({
    mutationFn: (id: string) => growthService.toggleMilestone(id),
    onSuccess: invalidate,
  });

  const selected = projects.find((p) => p.id === selectedId) || projects[0] || null;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Projects</h1>
          <p className="mt-1 text-xs text-secondary">
            Manage personal and academic projects, milestones, tech stacks, and repositories.
          </p>
        </div>
        <Button size="sm" onClick={() => setModalOpen(true)}>
          <Plus className="h-3.5 w-3.5" />
          New Project
        </Button>
      </div>

      {isLoading ? (
        <div className="h-48 animate-pulse rounded-xl bg-elevated" />
      ) : projects.length === 0 ? (
        <Card className="flex flex-col items-center justify-center p-12 text-center">
          <FolderKanban className="h-8 w-8 text-muted/60" />
          <p className="mt-3 text-sm font-semibold text-foreground">No projects yet</p>
          <p className="mt-1 max-w-sm text-xs text-muted">
            Create portfolio or university projects to track milestones, tasks, and completion.
          </p>
          <Button size="sm" className="mt-4" onClick={() => setModalOpen(true)}>
            Create first project
          </Button>
        </Card>
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-2.5 lg:col-span-5">
            {projects.map((p) => (
              <Card
                key={p.id}
                onClick={() => setSelectedId(p.id)}
                className={cn(
                  "cursor-pointer space-y-2.5 p-4 transition-colors hover:border-accent/50",
                  selected?.id === p.id && "border-accent bg-accent-soft/20"
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-foreground">{p.name}</div>
                    <div className="text-[11px] text-muted">
                      {p.category || "Project"}
                      {p.deadline && ` · Due ${p.deadline}`}
                    </div>
                  </div>
                  <Badge variant={p.status === "completed" ? "success" : "accent"} className="capitalize">
                    {p.status}
                  </Badge>
                </div>
                <div className="space-y-1">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-elevated">
                    <div
                      className="h-full rounded-full bg-accent transition-all"
                      style={{ width: `${p.completion_pct}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[10px] text-muted">
                    <span>{p.tasks.length} task(s)</span>
                    <span className="font-mono">{p.completion_pct}%</span>
                  </div>
                </div>
              </Card>
            ))}
          </div>

          {selected && (
            <Card className="space-y-5 p-5 lg:col-span-7">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <h2 className="text-lg font-semibold text-foreground">{selected.name}</h2>
                  {selected.description && (
                    <p className="text-xs text-secondary">{selected.description}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {selected.tech_stack.map((tech) => (
                      <Badge key={tech}>{tech}</Badge>
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={selected.status}
                    onChange={(e) =>
                      updateMutation.mutate({
                        id: selected.id,
                        payload: { status: e.target.value as ProjectItem["status"] },
                      })
                    }
                    className="h-8 rounded-lg border border-border bg-surface px-2.5 text-xs text-foreground"
                  >
                    <option value="planning">Planning</option>
                    <option value="active">Active</option>
                    <option value="paused">Paused</option>
                    <option value="completed">Completed</option>
                    <option value="archived">Archived</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => deleteMutation.mutate(selected.id)}
                    className="rounded-lg p-1.5 text-muted hover:bg-elevated hover:text-danger"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {(selected.github_url || selected.live_url) && (
                <div className="flex flex-wrap gap-3 text-xs">
                  {selected.github_url && (
                    <a
                      href={selected.github_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 font-medium text-accent hover:underline"
                    >
                      <Github className="h-3.5 w-3.5" />
                      GitHub Repo
                    </a>
                  )}
                  {selected.live_url && (
                    <a
                      href={selected.live_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 font-medium text-accent hover:underline"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Live Deployment
                    </a>
                  )}
                </div>
              )}

              {/* Project Tasks */}
              <div className="space-y-2.5 border-t border-border pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
                    Tasks ({selected.completion_pct}% complete)
                  </h3>
                </div>
                <form
                  onSubmit={(e: FormEvent) => {
                    e.preventDefault();
                    if (newTaskTitle.trim()) addTaskMutation.mutate();
                  }}
                  className="flex gap-2"
                >
                  <Input
                    placeholder="Add project task..."
                    value={newTaskTitle}
                    onChange={(e) => setNewTaskTitle(e.target.value)}
                  />
                  <Button type="submit" size="sm">
                    Add
                  </Button>
                </form>
                <ul className="space-y-1.5">
                  {selected.tasks.map((t) => (
                    <li
                      key={t.id}
                      className="flex items-center gap-2 rounded-lg border border-border bg-canvas/50 px-3 py-2 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          toggleTaskMutation.mutate({
                            id: t.id,
                            status: t.status === "completed" ? "pending" : "completed",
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
              </div>

              {/* Milestones */}
              <div className="space-y-2.5 border-t border-border pt-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
                  Milestones
                </h3>
                <form
                  onSubmit={(e: FormEvent) => {
                    e.preventDefault();
                    if (newMilestoneTitle.trim()) addMilestoneMutation.mutate();
                  }}
                  className="flex gap-2"
                >
                  <Input
                    placeholder="Add milestone (e.g., MVP launch)..."
                    value={newMilestoneTitle}
                    onChange={(e) => setNewMilestoneTitle(e.target.value)}
                  />
                  <Button type="submit" size="sm" variant="secondary">
                    Add
                  </Button>
                </form>
                <ul className="space-y-1.5">
                  {selected.milestones.map((m) => (
                    <li
                      key={m.id}
                      className="flex items-center gap-2 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => toggleMilestoneMutation.mutate(m.id)}
                        className="text-muted hover:text-accent"
                      >
                        {m.completed_at ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                        ) : (
                          <Circle className="h-4 w-4" />
                        )}
                      </button>
                      <span className={cn(m.completed_at && "line-through text-muted")}>
                        {m.title}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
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
              <h2 className="text-base font-semibold text-foreground">New Project</h2>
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
                <Label>Project Name *</Label>
                <Input
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., AI Study Assistant"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Description</Label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-xs text-foreground"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Category</Label>
                  <Input value={category} onChange={(e) => setCategory(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Deadline</Label>
                  <Input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Tech Stack (comma-separated)</Label>
                <Input
                  placeholder="React, FastAPI, PostgreSQL"
                  value={stackInput}
                  onChange={(e) => setStackInput(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>GitHub URL</Label>
                  <Input
                    placeholder="https://github.com/..."
                    value={githubUrl}
                    onChange={(e) => setGithubUrl(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Live URL</Label>
                  <Input
                    placeholder="https://..."
                    value={liveUrl}
                    onChange={(e) => setLiveUrl(e.target.value)}
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="ghost" onClick={() => setModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={createMutation.isPending}>
                  Create Project
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
