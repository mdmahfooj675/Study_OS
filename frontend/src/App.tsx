import { Suspense, lazy, useEffect, useRef } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { DashboardLayout } from "@/layouts/DashboardLayout";
import { hasSessionHint, refreshAccessToken } from "@/services/api";
import { useAuthStore } from "@/store/authStore";
import { applyThemeToDom, useUIStore } from "@/store/uiStore";

// Route-level code splitting for faster initial mobile/desktop load
const AnalyticsPage = lazy(() =>
  import("@/pages/AnalyticsPage").then((m) => ({ default: m.AnalyticsPage }))
);
const AssistantPage = lazy(() =>
  import("@/pages/AssistantPage").then((m) => ({ default: m.AssistantPage }))
);
const CalendarPage = lazy(() =>
  import("@/pages/CalendarPage").then((m) => ({ default: m.CalendarPage }))
);
const DashboardPage = lazy(() =>
  import("@/pages/DashboardPage").then((m) => ({ default: m.DashboardPage }))
);
const DsaTrackerPage = lazy(() =>
  import("@/pages/DsaTrackerPage").then((m) => ({ default: m.DsaTrackerPage }))
);
const GoalsPage = lazy(() =>
  import("@/pages/GoalsPage").then((m) => ({ default: m.GoalsPage }))
);
const LearningHistoryPage = lazy(() =>
  import("@/pages/LearningHistoryPage").then((m) => ({ default: m.LearningHistoryPage }))
);
const MyDayPage = lazy(() =>
  import("@/pages/MyDayPage").then((m) => ({ default: m.MyDayPage }))
);
const NotesPage = lazy(() =>
  import("@/pages/NotesPage").then((m) => ({ default: m.NotesPage }))
);
const OnboardingPage = lazy(() =>
  import("@/pages/OnboardingPage").then((m) => ({ default: m.OnboardingPage }))
);
const ProjectsPage = lazy(() =>
  import("@/pages/ProjectsPage").then((m) => ({ default: m.ProjectsPage }))
);
const SettingsPage = lazy(() =>
  import("@/pages/SettingsPage").then((m) => ({ default: m.SettingsPage }))
);
const SkillsPage = lazy(() =>
  import("@/pages/SkillsPage").then((m) => ({ default: m.SkillsPage }))
);
const StudyTimerPage = lazy(() =>
  import("@/pages/StudyTimerPage").then((m) => ({ default: m.StudyTimerPage }))
);
const SubjectsPage = lazy(() =>
  import("@/pages/SubjectsPage").then((m) => ({ default: m.SubjectsPage }))
);
const TasksPage = lazy(() =>
  import("@/pages/TasksPage").then((m) => ({ default: m.TasksPage }))
);
const ForgotPasswordPage = lazy(() =>
  import("@/pages/auth/ForgotPasswordPage").then((m) => ({ default: m.ForgotPasswordPage }))
);
const LoginPage = lazy(() =>
  import("@/pages/auth/LoginPage").then((m) => ({ default: m.LoginPage }))
);
const RegisterPage = lazy(() =>
  import("@/pages/auth/RegisterPage").then((m) => ({ default: m.RegisterPage }))
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function FullPageLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas">
      <div className="flex items-center gap-3 text-sm text-secondary">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-border border-t-accent" />
        <span>Loading STUDY OS...</span>
      </div>
    </div>
  );
}

function ContentLoader() {
  return (
    <div className="flex h-64 items-center justify-center">
      <div className="h-5 w-5 animate-spin rounded-full border-2 border-border border-t-accent" />
    </div>
  );
}

function ProtectedShell({ children }: { children: React.ReactNode }) {
  const { user, isInitialized } = useAuthStore();
  if (!isInitialized) return <FullPageLoader />;
  if (!user) return <Navigate to="/login" replace />;
  return (
    <DashboardLayout>
      <Suspense fallback={<ContentLoader />}>{children}</Suspense>
    </DashboardLayout>
  );
}

function ProtectedRaw({ children }: { children: React.ReactNode }) {
  const { user, isInitialized } = useAuthStore();
  if (!isInitialized) return <FullPageLoader />;
  if (!user) return <Navigate to="/login" replace />;
  return <Suspense fallback={<FullPageLoader />}>{children}</Suspense>;
}

function GuestOnly({ children }: { children: React.ReactNode }) {
  const { user, isInitialized } = useAuthStore();
  if (!isInitialized) return <FullPageLoader />;
  if (user) {
    return <Navigate to={user.onboarding_completed ? "/" : "/onboarding"} replace />;
  }
  return <Suspense fallback={<FullPageLoader />}>{children}</Suspense>;
}

function AppRoutes() {
  const { theme, setTheme } = useUIStore();
  const userId = useAuthStore((s) => s.user?.id ?? null);
  const userTheme = useAuthStore((s) => s.user?.preferences?.theme);
  const prevUserIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (prevUserIdRef.current && prevUserIdRef.current !== userId) {
      queryClient.clear();
    }
    prevUserIdRef.current = userId;
  }, [userId]);

  useEffect(() => {
    applyThemeToDom(theme);
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const listener = () => {
      if (useUIStore.getState().theme === "system") {
        applyThemeToDom("system");
      }
    };
    mq.addEventListener("change", listener);
    return () => mq.removeEventListener("change", listener);
  }, [theme]);

  useEffect(() => {
    if (userTheme) {
      setTheme(userTheme);
    }
  }, [userTheme, setTheme]);

  useEffect(() => {
    if (!hasSessionHint()) {
      useAuthStore.getState().markInitialized();
      return;
    }
    void refreshAccessToken();
  }, []);

  return (
    <Routes>
      <Route
        path="/login"
        element={
          <GuestOnly>
            <LoginPage />
          </GuestOnly>
        }
      />
      <Route
        path="/register"
        element={
          <GuestOnly>
            <RegisterPage />
          </GuestOnly>
        }
      />
      <Route
        path="/forgot-password"
        element={
          <GuestOnly>
            <ForgotPasswordPage />
          </GuestOnly>
        }
      />
      <Route
        path="/onboarding"
        element={
          <ProtectedRaw>
            <OnboardingPage />
          </ProtectedRaw>
        }
      />
      <Route
        path="/"
        element={
          <ProtectedShell>
            <DashboardPage />
          </ProtectedShell>
        }
      />
      <Route
        path="/my-day"
        element={
          <ProtectedShell>
            <MyDayPage />
          </ProtectedShell>
        }
      />
      <Route
        path="/tasks"
        element={
          <ProtectedShell>
            <TasksPage />
          </ProtectedShell>
        }
      />
      <Route
        path="/subjects"
        element={
          <ProtectedShell>
            <SubjectsPage />
          </ProtectedShell>
        }
      />
      <Route
        path="/timer"
        element={
          <ProtectedShell>
            <StudyTimerPage />
          </ProtectedShell>
        }
      />
      <Route
        path="/history"
        element={
          <ProtectedShell>
            <LearningHistoryPage />
          </ProtectedShell>
        }
      />
      <Route
        path="/skills"
        element={
          <ProtectedShell>
            <SkillsPage />
          </ProtectedShell>
        }
      />
      <Route
        path="/dsa"
        element={
          <ProtectedShell>
            <DsaTrackerPage />
          </ProtectedShell>
        }
      />
      <Route
        path="/projects"
        element={
          <ProtectedShell>
            <ProjectsPage />
          </ProtectedShell>
        }
      />
      <Route
        path="/notes"
        element={
          <ProtectedShell>
            <NotesPage />
          </ProtectedShell>
        }
      />
      <Route
        path="/goals"
        element={
          <ProtectedShell>
            <GoalsPage />
          </ProtectedShell>
        }
      />
      <Route
        path="/calendar"
        element={
          <ProtectedShell>
            <CalendarPage />
          </ProtectedShell>
        }
      />
      <Route
        path="/analytics"
        element={
          <ProtectedShell>
            <AnalyticsPage />
          </ProtectedShell>
        }
      />
      <Route
        path="/assistant"
        element={
          <ProtectedShell>
            <AssistantPage />
          </ProtectedShell>
        }
      />
      <Route
        path="/settings"
        element={
          <ProtectedShell>
            <SettingsPage />
          </ProtectedShell>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </QueryClientProvider>
  );
}
