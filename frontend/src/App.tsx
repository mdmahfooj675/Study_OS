import { useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NAV_ITEMS } from "@/components/layout/navConfig";
import { DashboardLayout } from "@/layouts/DashboardLayout";
import { AnalyticsPage } from "@/pages/AnalyticsPage";
import { AssistantPage } from "@/pages/AssistantPage";
import { CalendarPage } from "@/pages/CalendarPage";
import { DashboardPage } from "@/pages/DashboardPage";
import { DsaTrackerPage } from "@/pages/DsaTrackerPage";
import { GoalsPage } from "@/pages/GoalsPage";
import { LearningHistoryPage } from "@/pages/LearningHistoryPage";
import { ModulePlaceholderPage } from "@/pages/ModulePlaceholderPage";
import { MyDayPage } from "@/pages/MyDayPage";
import { NotesPage } from "@/pages/NotesPage";
import { OnboardingPage } from "@/pages/OnboardingPage";
import { ProjectsPage } from "@/pages/ProjectsPage";
import { SettingsPage } from "@/pages/SettingsPage";
import { SkillsPage } from "@/pages/SkillsPage";
import { StudyTimerPage } from "@/pages/StudyTimerPage";
import { SubjectsPage } from "@/pages/SubjectsPage";
import { TasksPage } from "@/pages/TasksPage";
import { ForgotPasswordPage } from "@/pages/auth/ForgotPasswordPage";
import { LoginPage } from "@/pages/auth/LoginPage";
import { RegisterPage } from "@/pages/auth/RegisterPage";
import { refreshAccessToken } from "@/services/api";
import { useAuthStore } from "@/store/authStore";
import { applyThemeToDom, useUIStore } from "@/store/uiStore";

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

function ProtectedShell({ children }: { children: React.ReactNode }) {
  const { user, isInitialized } = useAuthStore();
  if (!isInitialized) return <FullPageLoader />;
  if (!user) return <Navigate to="/login" replace />;
  return <DashboardLayout>{children}</DashboardLayout>;
}

function ProtectedRaw({ children }: { children: React.ReactNode }) {
  const { user, isInitialized } = useAuthStore();
  if (!isInitialized) return <FullPageLoader />;
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function GuestOnly({ children }: { children: React.ReactNode }) {
  const { user, isInitialized } = useAuthStore();
  if (!isInitialized) return <FullPageLoader />;
  if (user) {
    return <Navigate to={user.onboarding_completed ? "/" : "/onboarding"} replace />;
  }
  return <>{children}</>;
}

function AppRoutes() {
  const { theme, setTheme } = useUIStore();
  const userTheme = useAuthStore((s) => s.user?.preferences?.theme);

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
    void refreshAccessToken();
  }, []);

  const implementedPaths = new Set([
    "/",
    "/my-day",
    "/tasks",
    "/subjects",
    "/timer",
    "/history",
    "/skills",
    "/dsa",
    "/projects",
    "/notes",
    "/goals",
    "/calendar",
    "/analytics",
    "/assistant",
    "/settings",
  ]);
  const placeholderModules = NAV_ITEMS.filter(
    (item) => !implementedPaths.has(item.path)
  );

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
      {placeholderModules.map((item) => (
        <Route
          key={item.path}
          path={item.path}
          element={
            <ProtectedShell>
              <ModulePlaceholderPage item={item} />
            </ProtectedShell>
          }
        />
      ))}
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
