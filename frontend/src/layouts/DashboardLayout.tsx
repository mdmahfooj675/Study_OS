import { Link, NavLink, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import {
  ChevronLeft,
  ChevronRight,
  LogOut,
  Menu,
  Plus,
  Search,
  Timer,
  X,
} from "lucide-react";
import { NAV_ITEMS, NAV_SECTIONS } from "@/components/layout/navConfig";
import { ThemeToggle } from "@/components/common/ThemeToggle";
import { QuickAddModal } from "@/components/layout/QuickAddModal";
import { useAuthStore } from "@/store/authStore";
import { useUIStore } from "@/store/uiStore";
import { authService } from "@/services/studyos";
import { cn, resolveMediaUrl } from "@/utils";

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { user, clearSession } = useAuthStore();
  const { sidebarCollapsed, toggleSidebar, setQuickAddOpen } = useUIStore();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const handleLogout = async () => {
    try {
      await authService.logout();
    } catch {
      // ignore logout network errors
    } finally {
      // Clear cached server state so another user signing in on this browser never sees stale data.
      queryClient.clear();
      clearSession();
      navigate("/login", { replace: true });
    }
  };

  const initials = (user?.full_name || "S")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="flex h-full flex-col">
      {/* Brand header */}
      <div className="flex h-14 items-center justify-between border-b border-border px-3">
        <Link
          to="/"
          onClick={onNavigate}
          className="flex items-center gap-2.5 overflow-hidden"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent text-xs font-bold text-accent-foreground">
            S
          </div>
          {!sidebarCollapsed && (
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold tracking-tight text-foreground">
                STUDY OS
              </div>
              <div className="truncate text-[10px] text-muted">Learning OS</div>
            </div>
          )}
        </Link>
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="hidden h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-elevated hover:text-foreground lg:inline-flex"
        >
          {sidebarCollapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* Quick Add */}
      <div className="p-3 pb-2">
        <button
          type="button"
          onClick={() => setQuickAddOpen(true)}
          className={cn(
            "flex w-full items-center justify-center gap-2 rounded-lg bg-accent px-3 py-2 text-xs font-medium text-accent-foreground transition-opacity hover:opacity-95",
            sidebarCollapsed && "px-0"
          )}
          title="Quick add task"
        >
          <Plus className="h-4 w-4 shrink-0" />
          {!sidebarCollapsed && <span>Quick Add Task</span>}
        </button>
      </div>

      {/* Navigation sections */}
      <nav className="flex-1 space-y-4 overflow-y-auto px-2.5 py-2" aria-label="Main navigation">
        {NAV_SECTIONS.map((section) => {
          const items = NAV_ITEMS.filter((item) => item.section === section);
          return (
            <div key={section}>
              {!sidebarCollapsed && (
                <div className="mb-1 px-2 text-[10px] font-semibold uppercase tracking-wider text-muted">
                  {section}
                </div>
              )}
              <ul className="space-y-0.5">
                {items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.path}>
                      <NavLink
                        to={item.path}
                        end={item.path === "/"}
                        onClick={onNavigate}
                        title={sidebarCollapsed ? item.label : undefined}
                        className={({ isActive }) =>
                          cn(
                            "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors",
                            isActive
                              ? "bg-accent-soft text-accent"
                              : "text-secondary hover:bg-elevated hover:text-foreground",
                            sidebarCollapsed && "justify-center px-0"
                          )
                        }
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      {/* Profile footer */}
      <div className="border-t border-border p-3">
        <div
          className={cn(
            "flex items-center gap-2.5",
            sidebarCollapsed && "flex-col gap-2"
          )}
        >
          <Link
            to="/settings"
            onClick={onNavigate}
            className={cn(
              "flex min-w-0 flex-1 items-center gap-2.5 rounded-lg p-1.5 transition-colors hover:bg-elevated",
              sidebarCollapsed && "flex-none"
            )}
          >
            {user?.avatar_url ? (
              <img
                src={resolveMediaUrl(user.avatar_url) || undefined}
                alt={user.full_name}
                className="h-8 w-8 shrink-0 rounded-full object-cover border border-border"
              />
            ) : (
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent">
                {initials}
              </div>
            )}
            {!sidebarCollapsed && (
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-semibold text-foreground">
                  {user?.full_name || "Student"}
                </div>
                <div className="truncate text-[11px] text-muted">
                  {user?.current_semester || user?.email}
                </div>
              </div>
            )}
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            aria-label="Sign out"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:bg-elevated hover:text-danger"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

export function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { sidebarCollapsed, mobileNavOpen, setMobileNavOpen, setQuickAddOpen } = useUIStore();
  const { user } = useAuthStore();

  return (
    <div className="flex min-h-screen bg-canvas text-foreground">
      {/* Desktop collapsible sidebar */}
      <aside
        className={cn(
          "sticky top-0 hidden h-screen shrink-0 border-r border-border bg-surface transition-[width] duration-200 lg:block",
          sidebarCollapsed ? "w-[68px]" : "w-[248px]"
        )}
      >
        <SidebarContent />
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-50 flex h-full w-[260px] flex-col border-r border-border bg-surface">
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="absolute right-2 top-3 rounded-md p-1 text-muted hover:bg-elevated"
              aria-label="Close navigation"
            >
              <X className="h-4 w-4" />
            </button>
            <SidebarContent onNavigate={() => setMobileNavOpen(false)} />
          </aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border bg-surface/85 px-4 backdrop-blur-md lg:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border text-secondary hover:bg-elevated lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setQuickAddOpen(true)}
              className="hidden h-9 w-64 items-center gap-2 rounded-lg border border-border bg-canvas px-3 text-xs text-muted transition-colors hover:border-muted/60 sm:inline-flex"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Quick add or jump to...</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/timer"
              className="hidden h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-secondary transition-colors hover:bg-elevated hover:text-foreground sm:inline-flex"
            >
              <Timer className="h-3.5 w-3.5 text-accent" />
              <span>Focus Timer</span>
            </Link>
            <span className="hidden rounded-full border border-border bg-elevated px-2.5 py-1 text-[11px] font-medium text-muted xl:inline-flex">
              {user?.preferences?.timezone || "Asia/Kolkata"}
            </span>
            <ThemeToggle compact />
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1400px] flex-1 p-4 lg:p-6">
          {children}
        </main>
      </div>

      <QuickAddModal />
    </div>
  );
}
