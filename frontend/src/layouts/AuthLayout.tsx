import { Link } from "react-router-dom";
import { BookOpenCheck, LineChart, ShieldCheck, Timer } from "lucide-react";
import { ThemeToggle } from "@/components/common/ThemeToggle";

export function AuthLayout({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid min-h-screen bg-canvas lg:grid-cols-12">
      {/* Left branding panel */}
      <div className="relative hidden flex-col justify-between border-r border-border bg-surface p-10 lg:col-span-5 lg:flex">
        <div className="flex items-center justify-between">
          <Link to="/login" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-sm font-bold text-accent-foreground">
              S
            </div>
            <div>
              <div className="text-sm font-semibold tracking-tight text-foreground">
                STUDY OS
              </div>
              <div className="text-[11px] text-muted">
                Personal Learning Operating System
              </div>
            </div>
          </Link>
        </div>

        <div className="space-y-6">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-foreground">
              Learn Better.
              <br />
              Track Progress.
              <br />
              <span className="text-accent">Build Your Future.</span>
            </h1>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-secondary">
              One focused workspace for your university syllabus, daily study blocks,
              DSA practice, technical skills, projects, and personal reflections.
            </p>
          </div>

          <div className="space-y-3 pt-2">
            {[
              {
                icon: BookOpenCheck,
                title: "Unified Academic & Skill Tracking",
                text: "Connect subjects, coding problems, and projects to every study session.",
              },
              {
                icon: Timer,
                title: "Accurate Focus Time & History",
                text: "Every previous day stays preserved and timezone-accurate.",
              },
              {
                icon: LineChart,
                title: "Zero-Fluff Analytics",
                text: "Metrics calculated strictly from your real database records.",
              },
              {
                icon: ShieldCheck,
                title: "Private & Secure by Design",
                text: "Argon2id hashing, rotating sessions, and strict user data isolation.",
              },
            ].map(({ icon: Icon, title: featTitle, text }) => (
              <div key={featTitle} className="flex items-start gap-3">
                <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
                  <Icon className="h-3.5 w-3.5" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-foreground">{featTitle}</div>
                  <div className="text-xs text-muted">{text}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="text-[11px] text-muted">
          Default timezone: Asia/Kolkata · Configurable anytime
        </div>
      </div>

      {/* Right form panel */}
      <div className="flex flex-col justify-between p-6 lg:col-span-7 lg:p-10">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 lg:hidden">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-xs font-bold text-accent-foreground">
              S
            </div>
            <span className="text-sm font-semibold text-foreground">STUDY OS</span>
          </div>
          <div className="ml-auto">
            <ThemeToggle compact />
          </div>
        </div>

        <div className="mx-auto w-full max-w-md py-8">
          <div className="mb-6">
            <h2 className="text-2xl font-semibold tracking-tight text-foreground">
              {title}
            </h2>
            <p className="mt-1.5 text-sm text-secondary">{subtitle}</p>
          </div>
          <div className="rounded-2xl border border-border bg-surface p-6 shadow-subtle">
            {children}
          </div>
        </div>

        <div className="text-center text-xs text-muted">
          STUDY OS · Learn Better. Track Progress. Build Your Future.
        </div>
      </div>
    </div>
  );
}
