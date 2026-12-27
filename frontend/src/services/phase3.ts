import { apiRequest } from "@/services/api";

export type SessionType = "focus" | "pomodoro" | "short_break" | "long_break" | "manual";

export interface StudySessionItem {
  id: string;
  subject_id: string | null;
  subject_name: string | null;
  subject_color: string | null;
  topic_id: string | null;
  topic_name: string | null;
  skill_id: string | null;
  project_id: string | null;
  task_id: string | null;
  session_type: SessionType;
  status: "running" | "paused" | "completed" | "abandoned";
  started_at: string;
  ended_at: string | null;
  paused_seconds: number;
  duration_seconds: number;
  elapsed_seconds: number;
  description: string | null;
  interruption_count: number;
  created_at: string;
}

export interface DailyReview {
  review_date: string;
  reflection: string | null;
  mood_score: number | null;
  focus_score: number | null;
  updated_at: string | null;
}

export interface HistoryDay {
  date: string;
  timezone: string;
  total_study_minutes: number;
  subjects_studied: {
    subject_id: string | null;
    name: string;
    color: string;
    minutes: number;
  }[];
  sessions: {
    id: string;
    session_type: string;
    subject_name: string | null;
    topic_name: string | null;
    description: string | null;
    started_at: string;
    ended_at: string | null;
    duration_minutes: number;
  }[];
  topics_completed: {
    id: string;
    name: string;
    subject_name: string | null;
    time_invested_minutes: number;
  }[];
  tasks_completed: {
    id: string;
    title: string;
    priority: string;
    status: string;
    subject_name: string | null;
  }[];
  tasks_pending: {
    id: string;
    title: string;
    priority: string;
    status: string;
    subject_name: string | null;
  }[];
  problems_solved: {
    id: string;
    title: string;
    platform: string;
    difficulty: string;
    topic: string | null;
  }[];
  skills_practiced: {
    id: string;
    skill_name: string;
    minutes_practiced: number;
    summary: string | null;
  }[];
  projects_updated: {
    id: string;
    name: string;
    status: string;
    completion_pct: number;
  }[];
  notes_created: {
    id: string;
    title: string;
    category: string;
  }[];
  review: DailyReview | null;
}

export interface HistoryMonthDay {
  date: string;
  study_minutes: number;
  sessions_count: number;
  tasks_completed: number;
  problems_solved: number;
  has_reflection: boolean;
}

export interface HistoryMonth {
  year: number;
  month: number;
  total_study_minutes: number;
  total_sessions: number;
  total_tasks_completed: number;
  total_problems_solved: number;
  days: HistoryMonthDay[];
}

export interface HistoryWeek {
  week_start: string;
  week_end: string;
  total_study_minutes: number;
  total_tasks_completed: number;
  total_problems_solved: number;
  days: HistoryMonthDay[];
}

export interface HistorySearchItem {
  type: string;
  date: string;
  title: string;
  snippet: string | null;
}

export const sessionService = {
  getActive() {
    return apiRequest<StudySessionItem | null>("/sessions/active");
  },
  start(payload: {
    session_type: "focus" | "pomodoro" | "short_break" | "long_break";
    subject_id?: string | null;
    topic_id?: string | null;
    description?: string | null;
    client_token?: string;
  }) {
    return apiRequest<StudySessionItem>("/sessions/start", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  pause(id: string) {
    return apiRequest<StudySessionItem>(`/sessions/${id}/pause`, { method: "POST" });
  },
  resume(id: string) {
    return apiRequest<StudySessionItem>(`/sessions/${id}/resume`, { method: "POST" });
  },
  stop(id: string, payload: { description?: string | null; abandoned?: boolean }) {
    return apiRequest<StudySessionItem>(`/sessions/${id}/stop`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  logInterruption(id: string, reason: string, duration_seconds = 0) {
    return apiRequest(`/sessions/${id}/interruptions`, {
      method: "POST",
      body: JSON.stringify({ reason, duration_seconds }),
    });
  },
  addManual(payload: {
    subject_id?: string | null;
    topic_id?: string | null;
    started_at: string;
    duration_minutes: number;
    description?: string | null;
  }) {
    return apiRequest<StudySessionItem>("/sessions/manual", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  list(limit = 40) {
    return apiRequest<StudySessionItem[]>(`/sessions?limit=${limit}`);
  },
  update(
    id: string,
    payload: { description?: string | null; duration_minutes?: number; subject_id?: string | null }
  ) {
    return apiRequest<StudySessionItem>(`/sessions/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },
  remove(id: string) {
    return apiRequest<void>(`/sessions/${id}`, { method: "DELETE" });
  },
};

export const historyService = {
  getDay(date: string) {
    return apiRequest<HistoryDay>(`/history/day/${date}`);
  },
  saveReview(
    date: string,
    payload: { reflection?: string | null; mood_score?: number | null; focus_score?: number | null }
  ) {
    return apiRequest<DailyReview>(`/history/reviews/daily/${date}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },
  getMonth(year: number, month: number) {
    return apiRequest<HistoryMonth>(`/history/month?year=${year}&month=${month}`);
  },
  getWeek(start?: string) {
    const qs = start ? `?start=${start}` : "";
    return apiRequest<HistoryWeek>(`/history/week${qs}`);
  },
  search(q: string) {
    return apiRequest<HistorySearchItem[]>(`/history/search?q=${encodeURIComponent(q)}`);
  },
};
