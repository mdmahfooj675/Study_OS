import { apiRequest } from "@/services/api";

export interface SkillItem {
  id: string;
  name: string;
  category: string;
  proficiency: "beginner" | "elementary" | "intermediate" | "advanced" | "expert";
  status: "planned" | "active" | "paused" | "completed";
  start_date: string | null;
  next_objective: string | null;
  practice_minutes: number;
  topics: { id: string; skill_id: string; title: string; status: string; position: number }[];
  recent_progress: {
    id: string;
    logged_date: string;
    minutes_practiced: number;
    summary: string | null;
  }[];
  completed_topics: number;
  total_topics: number;
  created_at: string;
}

export interface CodingProblem {
  id: string;
  title: string;
  platform: string;
  external_id: string | null;
  url: string | null;
  topic: string | null;
  difficulty: "easy" | "medium" | "hard";
  status: "attempted" | "solved" | "needs_revision";
  time_complexity: string | null;
  space_complexity: string | null;
  code_notes: string | null;
  solved_at: string | null;
  attempt_count: number;
  total_time_minutes: number;
  attempts: {
    id: string;
    attempt_number: number;
    attempted_at: string;
    time_spent_minutes: number;
    hints_used: boolean;
    solved: boolean;
    approach: string | null;
    mistakes: string | null;
  }[];
  created_at: string;
}

export interface CodingAnalytics {
  total_attempted: number;
  total_solved: number;
  needs_revision: number;
  reattempted: number;
  avg_time_minutes: number;
  difficulty_counts: { easy: number; medium: number; hard: number };
  topic_counts: { topic: string; count: number }[];
  platform_counts: { platform: string; count: number }[];
  heatmap: { date: string; count: number; level: number }[];
}

export interface ProjectItem {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  tech_stack: string[];
  github_url: string | null;
  live_url: string | null;
  start_date: string | null;
  deadline: string | null;
  status: "planning" | "active" | "paused" | "completed" | "archived";
  completion_pct: number;
  objectives: string | null;
  milestones: { id: string; title: string; due_date: string | null; completed_at: string | null }[];
  tasks: { id: string; title: string; status: string; position: number }[];
  created_at: string;
  updated_at: string;
}

export interface NoteItem {
  id: string;
  title: string;
  category: string;
  content_markdown: string;
  is_pinned: boolean;
  is_favorite: boolean;
  subject_id: string | null;
  skill_id: string | null;
  project_id: string | null;
  tags: string[];
  created_at: string;
  updated_at: string;
}

export const growthService = {
  // Skills
  listSkills(category?: string) {
    const qs = category ? `?category=${encodeURIComponent(category)}` : "";
    return apiRequest<SkillItem[]>(`/skills${qs}`);
  },
  createSkill(payload: {
    name: string;
    category: string;
    proficiency: SkillItem["proficiency"];
    status: SkillItem["status"];
    next_objective?: string | null;
  }) {
    return apiRequest<SkillItem>("/skills", { method: "POST", body: JSON.stringify(payload) });
  },
  updateSkill(id: string, payload: Partial<SkillItem>) {
    return apiRequest<SkillItem>(`/skills/${id}`, { method: "PATCH", body: JSON.stringify(payload) });
  },
  deleteSkill(id: string) {
    return apiRequest<void>(`/skills/${id}`, { method: "DELETE" });
  },
  addSkillTopic(skillId: string, title: string) {
    return apiRequest(`/skills/${skillId}/topics`, {
      method: "POST",
      body: JSON.stringify({ title }),
    });
  },
  updateSkillTopic(topicId: string, status: string) {
    return apiRequest(`/skill-topics/${topicId}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
  },
  logSkillProgress(skillId: string, minutes_practiced: number, summary?: string) {
    return apiRequest(`/skills/${skillId}/progress`, {
      method: "POST",
      body: JSON.stringify({ minutes_practiced, summary: summary || null }),
    });
  },

  // DSA
  getCodingAnalytics() {
    return apiRequest<CodingAnalytics>("/coding-problems/analytics");
  },
  listProblems(params?: {
    difficulty?: string;
    status?: string;
    platform?: string;
    search?: string;
  }) {
    const sp = new URLSearchParams();
    if (params?.difficulty && params.difficulty !== "all") sp.set("difficulty", params.difficulty);
    if (params?.status && params.status !== "all") sp.set("status", params.status);
    if (params?.platform && params.platform !== "all") sp.set("platform", params.platform);
    if (params?.search) sp.set("search", params.search);
    const qs = sp.toString();
    return apiRequest<CodingProblem[]>(`/coding-problems${qs ? `?${qs}` : ""}`);
  },
  createProblem(payload: {
    title: string;
    platform: string;
    url?: string | null;
    topic?: string | null;
    difficulty: "easy" | "medium" | "hard";
    status: "attempted" | "solved" | "needs_revision";
    time_complexity?: string | null;
    space_complexity?: string | null;
    time_spent_minutes?: number;
    hints_used?: boolean;
    approach?: string | null;
    mistakes?: string | null;
    code_notes?: string | null;
  }) {
    return apiRequest<CodingProblem>("/coding-problems", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  updateProblem(id: string, payload: Partial<CodingProblem>) {
    return apiRequest<CodingProblem>(`/coding-problems/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },
  deleteProblem(id: string) {
    return apiRequest<void>(`/coding-problems/${id}`, { method: "DELETE" });
  },
  addAttempt(
    problemId: string,
    payload: {
      time_spent_minutes: number;
      hints_used: boolean;
      solved: boolean;
      approach?: string;
      mistakes?: string;
    }
  ) {
    return apiRequest<CodingProblem>(`/coding-problems/${problemId}/attempts`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  // Projects
  listProjects() {
    return apiRequest<ProjectItem[]>("/projects");
  },
  createProject(payload: {
    name: string;
    description?: string | null;
    category?: string | null;
    tech_stack: string[];
    github_url?: string | null;
    live_url?: string | null;
    deadline?: string | null;
    status: ProjectItem["status"];
    objectives?: string | null;
  }) {
    return apiRequest<ProjectItem>("/projects", { method: "POST", body: JSON.stringify(payload) });
  },
  updateProject(id: string, payload: Partial<ProjectItem>) {
    return apiRequest<ProjectItem>(`/projects/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },
  deleteProject(id: string) {
    return apiRequest<void>(`/projects/${id}`, { method: "DELETE" });
  },
  addMilestone(projectId: string, title: string, due_date?: string) {
    return apiRequest<ProjectItem>(`/projects/${projectId}/milestones`, {
      method: "POST",
      body: JSON.stringify({ title, due_date: due_date || null }),
    });
  },
  toggleMilestone(milestoneId: string) {
    return apiRequest<ProjectItem>(`/project-milestones/${milestoneId}/toggle`, {
      method: "POST",
    });
  },
  addProjectTask(projectId: string, title: string) {
    return apiRequest<ProjectItem>(`/projects/${projectId}/tasks`, {
      method: "POST",
      body: JSON.stringify({ title }),
    });
  },
  updateProjectTask(taskId: string, status: string) {
    return apiRequest<ProjectItem>(`/project-tasks/${taskId}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
  },
  deleteProjectTask(taskId: string) {
    return apiRequest<ProjectItem>(`/project-tasks/${taskId}`, { method: "DELETE" });
  },

  // Notes
  listNotes(params?: { category?: string; tag?: string; search?: string; favorites?: boolean }) {
    const sp = new URLSearchParams();
    if (params?.category && params.category !== "all") sp.set("category", params.category);
    if (params?.tag) sp.set("tag", params.tag);
    if (params?.search) sp.set("search", params.search);
    if (params?.favorites) sp.set("favorites", "true");
    const qs = sp.toString();
    return apiRequest<NoteItem[]>(`/notes${qs ? `?${qs}` : ""}`);
  },
  listTags() {
    return apiRequest<string[]>("/note-tags");
  },
  createNote(payload: {
    title: string;
    category: string;
    content_markdown: string;
    tags: string[];
    is_pinned?: boolean;
    is_favorite?: boolean;
  }) {
    return apiRequest<NoteItem>("/notes", { method: "POST", body: JSON.stringify(payload) });
  },
  updateNote(id: string, payload: Partial<NoteItem>) {
    return apiRequest<NoteItem>(`/notes/${id}`, { method: "PATCH", body: JSON.stringify(payload) });
  },
  deleteNote(id: string) {
    return apiRequest<void>(`/notes/${id}`, { method: "DELETE" });
  },
};
