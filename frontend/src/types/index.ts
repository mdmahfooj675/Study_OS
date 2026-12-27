export type ThemeMode = "system" | "light" | "dark";

export interface PomodoroConfig {
  focus_minutes: number;
  short_break_minutes: number;
  long_break_minutes: number;
  long_break_interval: number;
  auto_transition: boolean;
}

export interface NotificationConfig {
  task_deadlines: boolean;
  study_reminders: boolean;
  revision_reminders: boolean;
  goal_deadlines: boolean;
  daily_planning: boolean;
  weekly_review: boolean;
  browser_push: boolean;
}

export interface UserPreferences {
  timezone: string;
  theme: ThemeMode;
  daily_study_target_minutes: number;
  work_start_time: string;
  work_end_time: string;
  career_goals: string[];
  learning_interests: string[];
  pomodoro_config: PomodoroConfig;
  notification_config: NotificationConfig;
}

export interface User {
  id: string;
  email: string;
  full_name: string;
  avatar_url: string | null;
  institution: string | null;
  degree: string | null;
  branch: string | null;
  current_semester: string | null;
  is_active: boolean;
  is_verified: boolean;
  onboarding_completed: boolean;
  created_at: string;
  preferences: UserPreferences | null;
}

export interface AuthTokenResponse {
  access_token: string;
  token_type: string;
  expires_at: string;
  csrf_token: string;
  user: User;
}

export interface QuickTask {
  id: string;
  title: string;
  priority: "high" | "medium" | "low";
  status: "pending" | "in_progress" | "completed" | "cancelled";
  due_at: string | null;
  estimated_minutes: number | null;
  subject_id: string | null;
  created_at: string;
  completed_at: string | null;
}

export interface TodayOverview {
  greeting: string;
  date: string;
  timezone: string;
  planned_tasks: number;
  completed_tasks: number;
  pending_tasks: number;
  overdue_tasks: number;
  study_minutes_today: number;
  daily_target_minutes: number;
  remaining_target_minutes: number;
  completion_percentage: number;
}

export interface ProductivityCards {
  study_minutes_today: number;
  study_minutes_week: number;
  coding_problems_solved: number;
  active_streak_days: number;
  best_streak_days: number;
  active_skills: number;
  active_projects: number;
}

export interface DailyChartPoint {
  date: string;
  label: string;
  minutes: number;
  hours: number;
  tasks_completed: number;
}

export interface SubjectDistributionPoint {
  subject_id: string | null;
  name: string;
  color: string;
  minutes: number;
  percentage: number;
}

export interface GoalProgressItem {
  id: string;
  title: string;
  category: string;
  current_value: number;
  target_value: number;
  unit: string;
  percentage: number;
  deadline: string | null;
}

export interface HeatmapPoint {
  date: string;
  minutes: number;
  problems_solved: number;
  intensity: number;
}

export interface ActivityItem {
  id: string;
  type: "task" | "session" | "topic" | "problem" | "note" | "project";
  title: string;
  subtitle: string | null;
  occurred_at: string;
}

export interface DashboardSummary {
  overview: TodayOverview;
  cards: ProductivityCards;
  weekly_study: DailyChartPoint[];
  monthly_trend: DailyChartPoint[];
  subject_distribution: SubjectDistributionPoint[];
  goal_progress: GoalProgressItem[];
  heatmap: HeatmapPoint[];
  recent_activity: ActivityItem[];
  upcoming_tasks: QuickTask[];
}
