import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Download,
  NotebookPen,
  Pin,
  Plus,
  Search,
  Star,
  Trash2,
} from "lucide-react";
import { Badge, Button, Card, Input, Label } from "@/components/ui/primitives";
import { growthService } from "@/services/phase4";
import { cn } from "@/utils";

const NOTE_CATEGORIES = [
  "Academic Notes",
  "Programming Notes",
  "DSA Approaches",
  "AI/ML Concepts",
  "Project Documentation",
  "Personal Learning Journal",
  "Interview Preparation",
];

export function NotesPage() {
  const queryClient = useQueryClient();
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Academic Notes");
  const [tagsInput, setTagsInput] = useState("");
  const [content, setContent] = useState("");
  const [isPinned, setIsPinned] = useState(false);
  const [isFavorite, setIsFavorite] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

  const { data: notes = [] } = useQuery({
    queryKey: ["notes", { categoryFilter, search }],
    queryFn: () =>
      growthService.listNotes({
        category: categoryFilter,
        search: search.trim() || undefined,
      }),
  });

  const selected = notes.find((n) => n.id === selectedId) || null;

  useEffect(() => {
    if (selected) {
      setTitle(selected.title);
      setCategory(selected.category);
      setTagsInput(selected.tags.join(", "));
      setContent(selected.content_markdown);
      setIsPinned(selected.is_pinned);
      setIsFavorite(selected.is_favorite);
    }
    setSaveMsg(null);
  }, [selected?.id]);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["notes"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
  };

  const createMutation = useMutation({
    mutationFn: () =>
      growthService.createNote({
        title: title.trim() || "Untitled Note",
        category,
        content_markdown: content,
        tags: tagsInput
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        is_pinned: isPinned,
        is_favorite: isFavorite,
      }),
    onSuccess: (created) => {
      setSelectedId(created.id);
      setSaveMsg("Note created.");
      invalidate();
    },
  });

  const updateMutation = useMutation({
    mutationFn: () =>
      growthService.updateNote(selected!.id, {
        title: title.trim() || "Untitled Note",
        category,
        content_markdown: content,
        tags: tagsInput
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        is_pinned: isPinned,
        is_favorite: isFavorite,
      }),
    onSuccess: () => {
      setSaveMsg("Changes saved.");
      invalidate();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => growthService.deleteNote(id),
    onSuccess: () => {
      setSelectedId(null);
      setTitle("");
      setContent("");
      setTagsInput("");
      invalidate();
    },
  });

  const handleNewDraft = () => {
    setSelectedId(null);
    setTitle("");
    setCategory("Academic Notes");
    setTagsInput("");
    setContent("");
    setIsPinned(false);
    setIsFavorite(false);
    setSaveMsg(null);
  };

  const handleDownloadMarkdown = () => {
    const md = `# ${title || "Untitled Note"}\n\n> Category: ${category}\n> Tags: ${tagsInput || "None"}\n\n${content}\n`;
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(title || "note").replace(/[^a-z0-9-_]+/gi, "_")}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Notes & Knowledge Base
          </h1>
          <p className="mt-1 text-xs text-secondary">
            Write Markdown notes, code snippets, DSA approaches, and export cleanly anytime.
          </p>
        </div>
        <Button size="sm" onClick={handleNewDraft}>
          <Plus className="h-3.5 w-3.5" />
          New Note
        </Button>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Sidebar list */}
        <div className="space-y-3 lg:col-span-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted" />
            <Input
              className="pl-9"
              placeholder="Search notes..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="flex h-9 w-full rounded-lg border border-border bg-surface px-3 text-xs text-foreground"
          >
            <option value="all">All Categories</option>
            {NOTE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <Card className="divide-y divide-border overflow-hidden">
            {notes.length === 0 ? (
              <div className="flex flex-col items-center justify-center p-8 text-center">
                <NotebookPen className="h-6 w-6 text-muted/60" />
                <p className="mt-2 text-xs text-muted">No notes yet. Write your first note →</p>
              </div>
            ) : (
              notes.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => setSelectedId(n.id)}
                  className={cn(
                    "flex w-full flex-col items-start gap-1 px-4 py-3 text-left transition-colors hover:bg-elevated/40",
                    selectedId === n.id && "bg-accent-soft/30"
                  )}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold text-foreground">
                      {n.title}
                    </span>
                    <div className="flex shrink-0 items-center gap-1">
                      {n.is_pinned && <Pin className="h-3 w-3 text-accent" />}
                      {n.is_favorite && <Star className="h-3 w-3 fill-amber-400 text-amber-400" />}
                    </div>
                  </div>
                  <div className="text-[11px] text-muted">{n.category}</div>
                  {n.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {n.tags.slice(0, 3).map((tg) => (
                        <Badge key={tg}>#{tg}</Badge>
                      ))}
                    </div>
                  )}
                </button>
              ))
            )}
          </Card>
        </div>

        {/* Editor */}
        <Card className="flex flex-col gap-4 p-5 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Input
              className="flex-1 text-base font-semibold"
              placeholder="Note title..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setIsPinned((v) => !v)}
                className={cn(
                  "rounded-lg border p-2 transition-colors",
                  isPinned ? "border-accent bg-accent-soft text-accent" : "border-border text-muted"
                )}
                title="Pin note"
              >
                <Pin className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setIsFavorite((v) => !v)}
                className={cn(
                  "rounded-lg border p-2 transition-colors",
                  isFavorite
                    ? "border-amber-400 bg-amber-500/10 text-amber-500"
                    : "border-border text-muted"
                )}
                title="Favorite"
              >
                <Star className="h-3.5 w-3.5" />
              </button>
              <Button variant="secondary" size="sm" onClick={handleDownloadMarkdown}>
                <Download className="h-3.5 w-3.5" />
                .md
              </Button>
              {selected && (
                <button
                  type="button"
                  onClick={() => deleteMutation.mutate(selected.id)}
                  className="rounded-lg border border-border p-2 text-muted hover:text-danger"
                  title="Delete note"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Category</Label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="flex h-9 w-full rounded-lg border border-border bg-surface px-3 text-xs text-foreground"
              >
                {NOTE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label>Tags (comma-separated)</Label>
              <Input
                placeholder="dsa, graphs, exam"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
              />
            </div>
          </div>

          <textarea
            rows={14}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Write in Markdown... Supports headings (#), lists, and ```code blocks```."
            className="w-full rounded-xl border border-border bg-canvas/60 p-4 font-mono text-xs leading-relaxed text-foreground placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
          />

          <div className="flex items-center justify-between">
            <span className="text-xs text-emerald-600 dark:text-emerald-400">
              {saveMsg || ""}
            </span>
            <Button
              size="sm"
              disabled={createMutation.isPending || updateMutation.isPending}
              onClick={() => (selected ? updateMutation.mutate() : createMutation.mutate())}
            >
              {selected ? "Save Changes" : "Create Note"}
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
