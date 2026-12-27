import { create } from "zustand";
import type { ThemeMode } from "@/types";

const THEME_STORAGE_KEY = "studyos-theme";
const SIDEBAR_STORAGE_KEY = "studyos-sidebar-collapsed";

function getStoredTheme(): ThemeMode {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === "light" || raw === "dark" || raw === "system") return raw;
  } catch {
    // ignore storage errors
  }
  return "system";
}

function getStoredSidebar(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

export function applyThemeToDom(theme: ThemeMode): void {
  const root = document.documentElement;
  const prefersDark =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches;
  const useDark = theme === "dark" || (theme === "system" && prefersDark);
  root.classList.toggle("dark", useDark);
}

interface UIState {
  theme: ThemeMode;
  sidebarCollapsed: boolean;
  mobileNavOpen: boolean;
  quickAddOpen: boolean;
  setTheme: (theme: ThemeMode) => void;
  toggleSidebar: () => void;
  setMobileNavOpen: (open: boolean) => void;
  setQuickAddOpen: (open: boolean) => void;
}

export const useUIStore = create<UIState>((set) => ({
  theme: getStoredTheme(),
  sidebarCollapsed: getStoredSidebar(),
  mobileNavOpen: false,
  quickAddOpen: false,
  setTheme: (theme) => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
    applyThemeToDom(theme);
    set({ theme });
  },
  toggleSidebar: () =>
    set((state) => {
      const next = !state.sidebarCollapsed;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // ignore storage errors
      }
      return { sidebarCollapsed: next };
    }),
  setMobileNavOpen: (open) => set({ mobileNavOpen: open }),
  setQuickAddOpen: (open) => set({ quickAddOpen: open }),
}));
