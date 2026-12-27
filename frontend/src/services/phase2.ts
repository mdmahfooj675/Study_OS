import { apiRequest } from "@/services/api";

export type TaskPriority = "high" | "medium" | "low";
export type TaskStatus = "pending" | "in_progress" | "completed" | "cancelled";
export type TopicStatus = "not_started" | "learning" | "completed" | "needs_revision";

export interface TaskItem {
  id: string;
  title: string;
  description: string | null;
  category: string | null;
  subject_id: string | null;
  subject_name: string | null;
  subject_color: string | null;
  topic_id: string | null;
  topic_name: string | null;
  skill_id: string | null;
  project_id: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  start_date: string | null;
  due_at: string | null;
  estimated_minutes: number | null;
  actual_minutes: number;
  position: number;
  recurrence_rule: Record<string, unknown> | null;
  notes: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface TaskListResponse {
  items: TaskItem[];
  total: number;
  counts: {
    all: number;
    pending: number;
    in_progress: number;
    completed: number;
    cancelled: number;
    today: number;
    overdue: number;
    week: number;
  };
}

export interface TaskPayload {
  title: string;
  description?: string | null;
  category?: string | null;
  subject_id?: string | null;
  topic_id?: string | null;
  priority?: TaskPriority;
  status?: TaskStatus;
  start_date?: string | null;
  due_at?: string | null;
  estimated_minutes?: number | null;
  actual_minutes?: number;
  recurrence_rule?: Record<string, unknown> | null;
  notes?: string | null;
}

export interface Semester {
  id: string;
  academic_year_id: string | null;
  name: string;
  number: number | null;
  start_date: string | null;
  end_date: string | null;
  is_current: boolean;
  subject_count: number;
  created_at: string;
}

export interface Topic {
  id: string;
  subject_id: string;
  unit_id: string | null;
  parent_topic_id: string | null;
  name: string;
  description: string | null;
  status: TopicStatus;
  started_at: string | null;
  completed_at: string | null;
  time_invested_minutes: number;
  revision_count: number;
  notes: string | null;
  position: number;
  created_at: string;
  updated_at: string;
}

export interface Unit {
  id: string;
  subject_id: string;
  title: string;
  description: string | null;
  position: number;
  topics: Topic[];
  completed_topics: number;
  total_topics: number;
  completion_pct: number;
}

export interface SubjectSummary {
  id: string;
  semester_id: string | null;
  semester_name: string | null;
  name: string;
  code: string | null;
  description: string | null;
  color: string;
  total_units: number;
  unit_count: number;
  exam_date: string | null;
  resources: { title: string; url: string; kind?: string }[];
  total_topics: number;
  completed_topics: number;
  learning_topics: number;
  needs_revision_topics: number;
  time_invested_minutes: number;
  syllabus_completion_pct: number;
  created_at: string;
  updated_at: string;
}

export interface SubjectDetail extends SubjectSummary {
  units: Unit[];
  unassigned_topics: Topic[];
}

export const taskService = {
  list(params?: {
    status?: string;
    priority?: string;
    subject_id?: string;
    search?: string;
    due?: string;
    sort?: string;
  }) {
    const sp = new URLSearchParams();
    if (params?.status) sp.set("status", params.status);
    if (params?.priority) sp.set("priority", params.priority);
    if (params?.subject_id) sp.set("subject_id", params.subject_id);
    if (params?.search) sp.set("search", params.search);
    if (params?.due) sp.set("due", params.due);
    if (params?.sort) sp.set("sort", params.sort);
    const qs = sp.toString();
    return apiRequest<TaskListResponse>(`/tasks${qs ? `?${qs}` : ""}`);
  },
  create(payload: TaskPayload) {
    return apiRequest<TaskItem>("/tasks", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  update(taskId: string, payload: Partial<TaskPayload>) {
    return apiRequest<TaskItem>(`/tasks/${taskId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },
  remove(taskId: string) {
    return apiRequest<void>(`/tasks/${taskId}`, { method: "DELETE" });
  },
  duplicate(taskId: string) {
    return apiRequest<TaskItem>(`/tasks/${taskId}/duplicate`, { method: "POST" });
  },
  reorder(ordered_ids: string[]) {
    return apiRequest<void>("/tasks/reorder", {
      method: "POST",
      body: JSON.stringify({ ordered_ids }),
    });
  },
  bulk(
    task_ids: string[],
    action: "complete" | "pending" | "in_progress" | "cancel" | "delete" | "set_priority",
    priority?: TaskPriority
  ) {
    return apiRequest<{ affected: number }>("/tasks/bulk", {
      method: "POST",
      body: JSON.stringify({ task_ids, action, priority }),
    });
  },
  carryForward(task_ids: string[], target_date: string) {
    return apiRequest<{ carried_forward: number }>("/tasks/carry-forward", {
      method: "POST",
      body: JSON.stringify({ task_ids, target_date }),
    });
  },
};

export const academicsService = {
  listSemesters() {
    return apiRequest<Semester[]>("/semesters");
  },
  createSemester(payload: { name: string; number?: number; is_current?: boolean }) {
    return apiRequest<Semester>("/semesters", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  deleteSemester(id: string) {
    return apiRequest<void>(`/semesters/${id}`, { method: "DELETE" });
  },
  listSubjects(semesterId?: string) {
    const qs = semesterId ? `?semester_id=${encodeURIComponent(semesterId)}` : "";
    return apiRequest<SubjectSummary[]>(`/subjects${qs}`);
  },
  getSubject(id: string) {
    return apiRequest<SubjectDetail>(`/subjects/${id}`);
  },
  createSubject(payload: {
    name: string;
    code?: string | null;
    semester_id?: string | null;
    description?: string | null;
    color?: string;
    exam_date?: string | null;
  }) {
    return apiRequest<SubjectDetail>("/subjects", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  updateSubject(
    id: string,
    payload: {
      name?: string;
      code?: string | null;
      semester_id?: string | null;
      description?: string | null;
      color?: string;
      exam_date?: string | null;
    }
  ) {
    return apiRequest<SubjectDetail>(`/subjects/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },
  deleteSubject(id: string) {
    return apiRequest<void>(`/subjects/${id}`, { method: "DELETE" });
  },
  createUnit(subjectId: string, payload: { title: string; description?: string | null }) {
    return apiRequest<Unit>(`/subjects/${subjectId}/units`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  deleteUnit(unitId: string) {
    return apiRequest<void>(`/units/${unitId}`, { method: "DELETE" });
  },
  createTopic(
    subjectId: string,
    payload: {
      name: string;
      unit_id?: string | null;
      description?: string | null;
      status?: TopicStatus;
      notes?: string | null;
    }
  ) {
    return apiRequest<Topic>(`/subjects/${subjectId}/topics`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  updateTopic(
    topicId: string,
    payload: {
      name?: string;
      unit_id?: string | null;
      description?: string | null;
      status?: TopicStatus;
      time_invested_minutes?: number;
      revision_count?: number;
      notes?: string | null;
    }
  ) {
    return apiRequest<Topic>(`/topics/${topicId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },
  deleteTopic(topicId: string) {
    return apiRequest<void>(`/topics/${topicId}`, { method: "DELETE" });
  },
};
