import { apiRequest } from "@/services/api";
import type {
  AuthTokenResponse,
  DashboardSummary,
  QuickTask,
  ThemeMode,
  User,
  UserPreferences,
} from "@/types";

export const authService = {
  register(payload: { full_name: string; email: string; password: string }) {
    return apiRequest<AuthTokenResponse>("/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
      skipAuthRetry: true,
    });
  },
  login(payload: { email: string; password: string }) {
    return apiRequest<AuthTokenResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
      skipAuthRetry: true,
    });
  },
  logout() {
    return apiRequest<void>("/auth/logout", {
      method: "POST",
      skipAuthRetry: true,
    });
  },
  requestPasswordReset(email: string) {
    return apiRequest<{ message: string; reset_token_preview?: string | null }>(
      "/auth/password-reset/request",
      {
        method: "POST",
        body: JSON.stringify({ email }),
        skipAuthRetry: true,
      }
    );
  },
  confirmPasswordReset(token: string, new_password: string) {
    return apiRequest<{ message: string }>("/auth/password-reset/confirm", {
      method: "POST",
      body: JSON.stringify({ token, new_password }),
      skipAuthRetry: true,
    });
  },
  me() {
    return apiRequest<User>("/auth/me");
  },
};

export const userService = {
  updateProfile(payload: {
    full_name?: string;
    institution?: string | null;
    degree?: string | null;
    branch?: string | null;
    current_semester?: string | null;
  }) {
    return apiRequest<User>("/users/me", {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },
  updatePreferences(payload: {
    timezone?: string;
    theme?: ThemeMode;
    daily_study_target_minutes?: number;
    work_start_time?: string;
    work_end_time?: string;
    career_goals?: string[];
    learning_interests?: string[];
  }) {
    return apiRequest<UserPreferences>("/users/me/preferences", {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },
  completeOnboarding(payload: {
    full_name: string;
    institution?: string;
    degree?: string;
    branch?: string;
    current_semester?: string;
    timezone: string;
    theme: ThemeMode;
    daily_study_target_minutes: number;
    work_start_time: string;
    work_end_time: string;
    career_goals: string[];
    learning_interests: string[];
    subjects: { name: string; code?: string; color: string }[];
  }) {
    return apiRequest<User>("/users/me/onboarding", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  uploadAvatar(file: File) {
    const formData = new FormData();
    formData.append("file", file);
    return apiRequest<User>("/users/me/avatar", {
      method: "POST",
      body: formData,
    });
  },
};

export const dashboardService = {
  getSummary(date?: string) {
    const query = date ? `?date=${encodeURIComponent(date)}` : "";
    return apiRequest<DashboardSummary>(`/dashboard/summary${query}`);
  },
  createQuickTask(payload: {
    title: string;
    priority: "high" | "medium" | "low";
    estimated_minutes?: number;
    due_at?: string | null;
  }) {
    return apiRequest<QuickTask>("/tasks/quick", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  toggleTask(taskId: string) {
    return apiRequest<QuickTask>(`/tasks/${taskId}/toggle`, {
      method: "POST",
    });
  },
};
