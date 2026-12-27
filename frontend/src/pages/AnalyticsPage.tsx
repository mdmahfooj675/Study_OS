import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Download, Printer } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { downloadAuthenticatedFile, intelligenceService } from "@/services/phase6";
import { cn, formatHoursDecimal, formatMinutes } from "@/utils";

export function AnalyticsPage() {
  const [days, setDays] = useState(30);
  const { data, isLoading } = useQuery({
    queryKey: ["analytics-overview", days],
    queryFn: () => intelligenceService.getAnalytics(days),
  });

  if (isLoading || !data) {
    return <div className="h-96 animate-pulse rounded-xl bg-elevated" />;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Advanced Analytics
          </h1>
          <p className="mt-1 text-xs text-secondary">
            Real database metrics from {data.start_date} to {data.end_date} with period comparison.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          {[7, 30, 90, 365].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDays(d)}
              className={cn(
                "rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors",
                days === d
                  ? "border-accent bg-accent-soft text-accent"
                  : "border-border bg-surface text-secondary hover:bg-elevated"
              )}
            >
              {d === 365 ? "1Y" : `${d}D`}
            </button>
          ))}
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void downloadAuthenticatedFile("/export/sessions.csv", "studyos_sessions.csv")}
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </Button>
          <Button variant="secondary" size="sm" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5" />
            PDF
          </Button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <div className="text-xs text-muted">Total Study Time</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-foreground">
            {formatHoursDecimal(data.total_study_minutes)}
          </div>
          <div className="mt-1 text-[11px] text-secondary">
            Avg {formatMinutes(data.daily_average_minutes)}/day
            {data.study_delta_pct !== null && (
              <span
                className={cn(
                  "ml-1.5 font-medium",
                  data.study_delta_pct >= 0 ? "text-emerald-500" : "text-danger"
                )}
              >
                {data.study_delta_pct >= 0 ? "+" : ""}
                {data.study_delta_pct}% vs prev
              </span>
            )}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-muted">Consistency</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-foreground">
            {data.consistency_pct}%
          </div>
          <div className="mt-1 text-[11px] text-secondary">
            {data.active_days} active day(s) of {data.period_days}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-muted">Task Completion</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-foreground">
            {data.task_completion_rate}%
          </div>
          <div className="mt-1 text-[11px] text-secondary">
            {data.tasks_completed} / {data.tasks_total} tasks done
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-muted">DSA & Revisions</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-foreground">
            {data.coding_solved_period}
            <span className="ml-1 font-sans text-xs font-normal text-muted">solved</span>
          </div>
          <div className="mt-1 text-[11px] text-secondary">
            {data.revisions_completed} revised · {data.revisions_due} due
          </div>
        </Card>
      </div>

      {/* Daily Trend */}
      <Card className="p-5">
        <h2 className="mb-4 text-sm font-semibold text-foreground">
          Daily Study Hours ({data.period_days} Days)
        </h2>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data.daily_series} margin={{ top: 6, right: 8, left: -18, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--color-border))" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: "rgb(var(--color-muted))" }} />
              <YAxis tick={{ fontSize: 10, fill: "rgb(var(--color-muted))" }} unit="h" />
              <Tooltip
                contentStyle={{
                  backgroundColor: "rgb(var(--color-surface))",
                  border: "1px solid rgb(var(--color-border))",
                  borderRadius: "10px",
                  fontSize: "12px",
                }}
              />
              <Area
                type="monotone"
                dataKey="hours"
                stroke="rgb(var(--color-accent))"
                fill="rgb(var(--color-accent))"
                fillOpacity={0.14}
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Monthly + Subject Comparison */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="mb-4 text-sm font-semibold text-foreground">
            6-Month Learning Trend
          </h2>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.monthly_series} margin={{ top: 6, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--color-border))" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "rgb(var(--color-muted))" }} />
                <YAxis tick={{ fontSize: 11, fill: "rgb(var(--color-muted))" }} unit="h" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "rgb(var(--color-surface))",
                    border: "1px solid rgb(var(--color-border))",
                    borderRadius: "10px",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="hours" fill="#10B981" radius={[6, 6, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="mb-4 text-sm font-semibold text-foreground">
            Subject Time Investment
          </h2>
          {data.subject_breakdown.length === 0 ? (
            <p className="py-12 text-center text-xs text-muted">No subject study sessions recorded yet.</p>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={data.subject_breakdown}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 24, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--color-border))" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11, fill: "rgb(var(--color-muted))" }} unit="h" />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={100}
                    tick={{ fontSize: 11, fill: "rgb(var(--color-foreground))" }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "rgb(var(--color-surface))",
                      border: "1px solid rgb(var(--color-border))",
                      borderRadius: "10px",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="hours" radius={[0, 6, 6, 0]}>
                    {data.subject_breakdown.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      {/* Planned vs Actual + Skills + Projects */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="space-y-3 p-5">
          <h2 className="text-sm font-semibold text-foreground">Planned vs Actual Time</h2>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-secondary">Estimated (Planned)</span>
              <span className="font-mono font-semibold text-foreground">
                {formatMinutes(data.planned_minutes)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-secondary">Logged (Actual)</span>
              <span className="font-mono font-semibold text-accent">
                {formatMinutes(data.actual_minutes)}
              </span>
            </div>
            <div className="flex justify-between border-t border-border pt-2">
              <span className="text-secondary">Goals Completed</span>
              <span className="font-mono font-semibold text-emerald-500">
                {data.goals_completed} / {data.goals_completed + data.goals_active}
              </span>
            </div>
          </div>
        </Card>

        <Card className="space-y-3 p-5">
          <h2 className="text-sm font-semibold text-foreground">Skill Practice Investment</h2>
          {data.skill_breakdown.length === 0 ? (
            <p className="text-xs text-muted">No skills logged yet.</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {data.skill_breakdown.slice(0, 6).map((sk) => (
                <li key={sk.name} className="flex items-center justify-between gap-2">
                  <span className="truncate font-medium text-foreground">{sk.name}</span>
                  <span className="shrink-0 font-mono text-secondary">
                    {formatMinutes(sk.total_minutes)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="space-y-3 p-5">
          <h2 className="text-sm font-semibold text-foreground">Project Progress</h2>
          {data.project_summary.length === 0 ? (
            <p className="text-xs text-muted">No active projects yet.</p>
          ) : (
            <ul className="space-y-2.5 text-xs">
              {data.project_summary.slice(0, 5).map((p) => (
                <li key={p.name} className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium text-foreground">{p.name}</span>
                    <Badge variant="accent">{p.completion_pct}%</Badge>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-elevated">
                    <div
                      className="h-full rounded-full bg-accent"
                      style={{ width: `${p.completion_pct}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
