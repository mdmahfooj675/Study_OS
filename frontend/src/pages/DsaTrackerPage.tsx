import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Code2, ExternalLink, Plus, Search, Trash2, X } from "lucide-react";
import { Badge, Button, Card, Input, Label } from "@/components/ui/primitives";
import { growthService, type CodingProblem } from "@/services/phase4";
import { cn } from "@/utils";

const PLATFORMS = ["LeetCode", "GeeksforGeeks", "CodeChef", "HackerRank", "Codeforces", "Custom"];

export function DsaTrackerPage() {
  const queryClient = useQueryClient();
  const [difficulty, setDifficulty] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [platformFilter, setPlatformFilter] = useState("all");
  const [search, setSearch] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [platform, setPlatform] = useState("LeetCode");
  const [url, setUrl] = useState("");
  const [topic, setTopic] = useState("");
  const [diffInput, setDiffInput] = useState<"easy" | "medium" | "hard">("medium");
  const [statusInput, setStatusInput] = useState<"attempted" | "solved" | "needs_revision">("solved");
  const [timeSpent, setTimeSpent] = useState("25");
  const [tc, setTc] = useState("");
  const [sc, setSc] = useState("");
  const [approach, setApproach] = useState("");
  const [mistakes, setMistakes] = useState("");

  const { data: analytics } = useQuery({
    queryKey: ["coding-analytics"],
    queryFn: () => growthService.getCodingAnalytics(),
  });

  const { data: problems = [], isLoading } = useQuery({
    queryKey: ["coding-problems", { difficulty, statusFilter, platformFilter, search }],
    queryFn: () =>
      growthService.listProblems({
        difficulty,
        status: statusFilter,
        platform: platformFilter,
        search: search.trim() || undefined,
      }),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["coding-problems"] });
    queryClient.invalidateQueries({ queryKey: ["coding-analytics"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
  };

  const createMutation = useMutation({
    mutationFn: () =>
      growthService.createProblem({
        title: title.trim(),
        platform,
        url: url.trim() || null,
        topic: topic.trim() || null,
        difficulty: diffInput,
        status: statusInput,
        time_complexity: tc.trim() || null,
        space_complexity: sc.trim() || null,
        time_spent_minutes: Math.max(0, Number(timeSpent) || 0),
        approach: approach.trim() || null,
        mistakes: mistakes.trim() || null,
      }),
    onSuccess: () => {
      setTitle("");
      setUrl("");
      setTopic("");
      setTc("");
      setSc("");
      setApproach("");
      setMistakes("");
      setModalOpen(false);
      invalidate();
    },
  });

  const updateMutation = useMutation({
    mutationFn: (args: { id: string; status: CodingProblem["status"] }) =>
      growthService.updateProblem(args.id, { status: args.status }),
    onSuccess: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => growthService.deleteProblem(id),
    onSuccess: invalidate,
  });

  const levelClass = (lvl: number) => {
    if (lvl === 1) return "bg-emerald-200 dark:bg-emerald-950";
    if (lvl === 2) return "bg-emerald-400 dark:bg-emerald-800";
    if (lvl === 3) return "bg-emerald-500 dark:bg-emerald-600";
    if (lvl === 4) return "bg-emerald-700 dark:bg-emerald-400";
    return "bg-elevated";
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            DSA & Coding Practice
          </h1>
          <p className="mt-1 text-xs text-secondary">
            Track solved problems, difficulty breakdown, complexity notes, and consistency heatmap.
          </p>
        </div>
        <Button size="sm" onClick={() => setModalOpen(true)}>
          <Plus className="h-3.5 w-3.5" />
          Log Problem
        </Button>
      </div>

      {/* Analytics Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <div className="text-xs text-muted">Problems Solved</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-foreground">
            {analytics?.total_solved || 0}
            <span className="ml-1 font-sans text-xs font-normal text-muted">
              / {analytics?.total_attempted || 0} logged
            </span>
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-muted">Difficulty Split</div>
          <div className="mt-2 flex gap-2 text-xs font-mono">
            <span className="text-emerald-600 dark:text-emerald-400">
              E:{analytics?.difficulty_counts.easy || 0}
            </span>
            <span className="text-amber-600 dark:text-amber-400">
              M:{analytics?.difficulty_counts.medium || 0}
            </span>
            <span className="text-rose-600 dark:text-rose-400">
              H:{analytics?.difficulty_counts.hard || 0}
            </span>
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-muted">Avg Time / Attempt</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-foreground">
            {analytics?.avg_time_minutes || 0}m
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-muted">Needs Revision</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-amber-500">
            {analytics?.needs_revision || 0}
          </div>
        </Card>
      </div>

      {/* Coding Heatmap */}
      {analytics && (
        <Card className="space-y-2.5 p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
              Coding Contribution Calendar (12 Weeks)
            </h2>
            <span className="text-[11px] text-muted">
              {analytics.reattempted} reattempted problems
            </span>
          </div>
          <div className="grid grid-cols-12 gap-1.5 sm:grid-cols-[repeat(21,minmax(0,1fr))] lg:grid-cols-[repeat(28,minmax(0,1fr))]">
            {analytics.heatmap.map((pt) => (
              <div
                key={pt.date}
                title={`${pt.date}: ${pt.count} attempt(s)`}
                className={cn(
                  "aspect-square rounded-[3px] border border-border/40",
                  levelClass(pt.level)
                )}
              />
            ))}
          </div>
        </Card>
      )}

      {/* Filters */}
      <Card className="p-3">
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted" />
            <Input
              className="pl-9"
              placeholder="Search problem or topic..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value)}
            className="h-9 rounded-lg border border-border bg-surface px-3 text-xs text-foreground"
          >
            <option value="all">All Difficulties</option>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 rounded-lg border border-border bg-surface px-3 text-xs text-foreground"
          >
            <option value="all">All Statuses</option>
            <option value="solved">Solved</option>
            <option value="attempted">Attempted</option>
            <option value="needs_revision">Needs Revision</option>
          </select>
          <select
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value)}
            className="h-9 rounded-lg border border-border bg-surface px-3 text-xs text-foreground"
          >
            <option value="all">All Platforms</option>
            {PLATFORMS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {/* Problems List */}
      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="h-40 animate-pulse bg-elevated" />
        ) : problems.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-12 text-center">
            <Code2 className="h-8 w-8 text-muted/60" />
            <p className="mt-3 text-sm font-semibold text-foreground">No coding problems logged</p>
            <p className="mt-1 text-xs text-muted">
              Log your LeetCode, GFG, Codeforces, or CodeChef solutions to track consistency.
            </p>
            <Button size="sm" className="mt-4" onClick={() => setModalOpen(true)}>
              Log first problem
            </Button>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {problems.map((p) => (
              <li
                key={p.id}
                className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-foreground">{p.title}</span>
                    {p.url && (
                      <a
                        href={p.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-muted hover:text-accent"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                    <Badge
                      variant={
                        p.difficulty === "hard"
                          ? "danger"
                          : p.difficulty === "medium"
                          ? "warning"
                          : "success"
                      }
                    >
                      {p.difficulty}
                    </Badge>
                    <Badge>{p.platform}</Badge>
                    {p.topic && <span className="text-[11px] text-secondary">{p.topic}</span>}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-3 text-[11px] text-muted">
                    <span>{p.attempt_count} attempt(s)</span>
                    {p.total_time_minutes > 0 && <span>{p.total_time_minutes}m</span>}
                    {p.time_complexity && <span>TC: {p.time_complexity}</span>}
                    {p.space_complexity && <span>SC: {p.space_complexity}</span>}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={p.status}
                    onChange={(e) =>
                      updateMutation.mutate({
                        id: p.id,
                        status: e.target.value as CodingProblem["status"],
                      })
                    }
                    className="h-7 rounded-md border border-border bg-surface px-2 text-[11px] text-foreground"
                  >
                    <option value="attempted">Attempted</option>
                    <option value="solved">Solved</option>
                    <option value="needs_revision">Needs Revision</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => deleteMutation.mutate(p.id)}
                    className="rounded-md p-1.5 text-muted hover:bg-elevated hover:text-danger"
                    title="Delete problem"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* Log Problem Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-surface p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold text-foreground">Log Coding Problem</h2>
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
                <Label>Problem Name *</Label>
                <Input
                  autoFocus
                  placeholder="e.g., Course Schedule II"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Platform</Label>
                  <select
                    value={platform}
                    onChange={(e) => setPlatform(e.target.value)}
                    className="flex h-9 w-full rounded-lg border border-border bg-surface px-3 text-sm text-foreground"
                  >
                    {PLATFORMS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label>Topic</Label>
                  <Input
                    placeholder="Graphs, DP, Arrays..."
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Difficulty</Label>
                  <select
                    value={diffInput}
                    onChange={(e) => setDiffInput(e.target.value as "easy" | "medium" | "hard")}
                    className="flex h-9 w-full rounded-lg border border-border bg-surface px-3 text-sm text-foreground"
                  >
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label>Status</Label>
                  <select
                    value={statusInput}
                    onChange={(e) =>
                      setStatusInput(e.target.value as "attempted" | "solved" | "needs_revision")
                    }
                    className="flex h-9 w-full rounded-lg border border-border bg-surface px-3 text-sm text-foreground"
                  >
                    <option value="solved">Solved</option>
                    <option value="attempted">Attempted</option>
                    <option value="needs_revision">Needs Revision</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label>Time Spent (min)</Label>
                  <Input
                    type="number"
                    min={0}
                    value={timeSpent}
                    onChange={(e) => setTimeSpent(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Problem URL</Label>
                  <Input
                    placeholder="https://leetcode.com/..."
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Time Complexity</Label>
                  <Input
                    placeholder="O(V + E)"
                    value={tc}
                    onChange={(e) => setTc(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Space Complexity</Label>
                  <Input
                    placeholder="O(V)"
                    value={sc}
                    onChange={(e) => setSc(e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Approach</Label>
                <textarea
                  rows={2}
                  value={approach}
                  onChange={(e) => setApproach(e.target.value)}
                  placeholder="Key intuition..."
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-xs text-foreground"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Mistakes / Edge Cases</Label>
                <textarea
                  rows={2}
                  value={mistakes}
                  onChange={(e) => setMistakes(e.target.value)}
                  placeholder="What to watch out for next time..."
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-xs text-foreground"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="ghost" onClick={() => setModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={createMutation.isPending}>
                  Save Problem
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
