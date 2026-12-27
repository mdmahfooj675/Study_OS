import { apiRequest } from "@/services/api";

export interface GoalItem {
  id: string;
  title: string;
  description: string | null;
  category: "daily" | "weekly" | "monthly" | "semester" | "yearly" | "career" | "personal";
  start_date: string | null;
  deadline: string | null;
  target_value: number;
  current_value: number;
  unit: string;
  status: "active" | "completed" | "paused" | "abandoned";
  progress_pct: number;
  milestones: {
    id: string;
    goal_id: string;
    title: string;
    is_completed: boolean;
    completed_at: string | null;
  }[];
  created_at: string;
}

export interface UnifiedCalendarItem {
  id: string;
  source: "event" | "task" | "exam" | "session" | "goal" | "revision" | "milestone";
  source_id: string;
  title: string;
  start: string;
  end: string | null;
  all_day: boolean;
  color: string;
  description: string | null;
  editable: boolean;
}

export interface RevisionItem {
  id: string;
  topic_id: string;
  topic_name: string;
  subject_name: string | null;
  subject_color: string | null;
  interval_days: number;
  due_date: string;
  completed_at: string | null;
  confidence_level: number | null;
  status: string;
  is_overdue: boolean;
}

export interface NotificationList {
  unread_count: number;
  items: {
    id: string;
    kind: string;
    title: string;
    body: string | null;
    read_at: string | null;
    created_at: string;
  }[];
}

export const productivityService = {
  listGoals(category?: string) {
    const qs = category && category !== "all" ? `?category=${category}` : "";
    return apiRequest<GoalItem[]>(`/goals${qs}`);
  },
  createGoal(payload: {
    title: string;
    description?: string | null;
    category: GoalItem["category"];
    deadline?: string | null;
    target_value: number;
    current_value?: number;
    unit: string;
  }) {
    return apiRequest<GoalItem>("/goals", { method: "POST", body: JSON.stringify(payload) });
  },
  updateGoal(id: string, payload: Partial<GoalItem>) {
    return apiRequest<GoalItem>(`/goals/${id}`, { method: "PATCH", body: JSON.stringify(payload) });
  },
  deleteGoal(id: string) {
    return apiRequest<void>(`/goals/${id}`, { method: "DELETE" });
  },
  addMilestone(goalId: string, title: string) {
    return apiRequest<GoalItem>(`/goals/${goalId}/milestones`, {
      method: "POST",
      body: JSON.stringify({ title }),
    });
  },
  toggleMilestone(milestoneId: string) {
    return apiRequest<GoalItem>(`/goal-milestones/${milestoneId}/toggle`, { method: "POST" });
  },

  listCalendarEvents() {
    return apiRequest<UnifiedCalendarItem[]>("/calendar/events");
  },
  createCalendarEvent(payload: {
    title: string;
    description?: string | null;
    event_type: "study" | "exam" | "revision" | "deadline" | "milestone" | "personal";
    start_at: string;
    end_at?: string | null;
    all_day?: boolean;
  }) {
    return apiRequest<UnifiedCalendarItem>("/calendar/events", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  deleteCalendarEvent(id: string) {
    return apiRequest<void>(`/calendar/events/${id}`, { method: "DELETE" });
  },

  listRevisions() {
    return apiRequest<RevisionItem[]>("/revisions/due");
  },
  scheduleRevisions(topicId: string, intervals_days = [1, 3, 7, 14, 30]) {
    return apiRequest<RevisionItem[]>(`/topics/${topicId}/revisions/schedule`, {
      method: "POST",
      body: JSON.stringify({ intervals_days }),
    });
  },
  completeRevision(revisionId: string, confidence_level: number) {
    return apiRequest<RevisionItem>(`/revisions/${revisionId}/complete`, {
      method: "POST",
      body: JSON.stringify({ confidence_level }),
    });
  },

  listNotifications() {
    return apiRequest<NotificationList>("/notifications");
  },
  markAllRead() {
    return apiRequest<void>("/notifications/read-all", { method: "POST" });
  },
};
