import { apiRequest } from "@/services/api";
import { useAuthStore } from "@/store/authStore";

const API_BASE = (import.meta.env.VITE_API_BASE_URL || "/api/v1").replace(/\/$/, "");

export interface AnalyticsOverview {
  period_days: number;
  start_date: string;
  end_date: string;
  total_study_minutes: number;
  previous_period_study_minutes: number;
  study_delta_pct: number | null;
  daily_average_minutes: number;
  active_days: number;
  consistency_pct: number;
  tasks_total: number;
  tasks_completed: number;
  task_completion_rate: number;
  planned_minutes: number;
  actual_minutes: number;
  coding_solved_period: number;
  coding_attempts_period: number;
  revisions_completed: number;
  revisions_due: number;
  goals_completed: number;
  goals_active: number;
  daily_series: { date: string; label: string; minutes: number; hours: number; tasks_completed: number }[];
  monthly_series: { month: string; label: string; hours: number; minutes: number }[];
  subject_breakdown: { name: string; color: string; minutes: number; hours: number }[];
  skill_breakdown: {
    name: string;
    category: string;
    proficiency: string;
    period_minutes: number;
    total_minutes: number;
  }[];
  project_summary: { name: string; status: string; completion_pct: number }[];
}

export interface AIConversation {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

export interface AIProposedAction {
  type: string;
  title: string;
  priority: string;
  estimated_minutes: number;
  approved: boolean;
}

export interface AIMessage {
  id: string;
  conversation_id: string;
  role: "user" | "assistant" | "system";
  content: string;
  context_sources: Record<string, unknown>;
  proposed_actions: AIProposedAction[];
  created_at: string;
}

export async function downloadAuthenticatedFile(path: string, filename: string): Promise<void> {
  const token = useAuthStore.getState().accessToken;
  const resp = await fetch(`${API_BASE}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    credentials: "include",
  });
  if (!resp.ok) throw new Error("Export failed.");
  const blob = await resp.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const intelligenceService = {
  getAnalytics(days: number) {
    return apiRequest<AnalyticsOverview>(`/analytics/overview?days=${days}`);
  },
  listConversations() {
    return apiRequest<AIConversation[]>("/ai/conversations");
  },
  createConversation(title: string) {
    return apiRequest<AIConversation>("/ai/conversations", {
      method: "POST",
      body: JSON.stringify({ title }),
    });
  },
  listMessages(conversationId: string) {
    return apiRequest<AIMessage[]>(`/ai/conversations/${conversationId}/messages`);
  },
  sendMessage(conversationId: string, content: string) {
    return apiRequest<{ user_message: AIMessage; assistant_message: AIMessage }>(
      `/ai/conversations/${conversationId}/messages`,
      { method: "POST", body: JSON.stringify({ content }) }
    );
  },
  approveAction(message_id: string, action_index: number) {
    return apiRequest<{ status: string; created_task_id?: string }>("/ai/actions/approve", {
      method: "POST",
      body: JSON.stringify({ message_id, action_index }),
    });
  },
};
