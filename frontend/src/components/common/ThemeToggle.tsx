import { Moon, Monitor, Sun } from "lucide-react";
import { useUIStore } from "@/store/uiStore";
import { useAuthStore } from "@/store/authStore";
import { userService } from "@/services/studyos";
import type { ThemeMode } from "@/types";
import { cn } from "@/utils";

const ORDER: ThemeMode[] = ["light", "dark", "system"];

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { theme, setTheme } = useUIStore();
  const { user, setUser } = useAuthStore();

  const handleSelect = async (next: ThemeMode) => {
    setTheme(next);
    if (user) {
      try {
        const updatedPrefs = await userService.updatePreferences({ theme: next });
        setUser({ ...user, preferences: updatedPrefs });
      } catch {
        // Keep local theme active even if network fails temporarily
      }
    }
  };

  if (compact) {
    const next = ORDER[(ORDER.indexOf(theme) + 1) % ORDER.length];
    const Icon = theme === "dark" ? Moon : theme === "light" ? Sun : Monitor;
    return (
      <button
        type="button"
        onClick={() => handleSelect(next)}
        title={`Theme: ${theme} (click to switch)`}
        aria-label="Toggle color theme"
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-secondary transition-colors hover:bg-elevated hover:text-foreground"
      >
        <Icon className="h-4 w-4" />
      </button>
    );
  }

  return (
    <div className="inline-flex items-center rounded-lg border border-border bg-elevated p-0.5">
      {(
        [
          { id: "light", label: "Light", icon: Sun },
          { id: "dark", label: "Dark", icon: Moon },
          { id: "system", label: "Auto", icon: Monitor },
        ] as const
      ).map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          type="button"
          onClick={() => handleSelect(id)}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
            theme === id
              ? "bg-surface text-foreground shadow-subtle"
              : "text-muted hover:text-foreground"
          )}
        >
          <Icon className="h-3.5 w-3.5" />
          <span>{label}</span>
        </button>
      ))}
    </div>
  );
}
