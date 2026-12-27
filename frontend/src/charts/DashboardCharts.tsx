import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  DailyChartPoint,
  HeatmapPoint,
  SubjectDistributionPoint,
} from "@/types";
import { cn, formatMinutes } from "@/utils";

export function WeeklyStudyChart({ data }: { data: DailyChartPoint[] }) {
  const hasData = data.some((d) => d.minutes > 0);
  if (!hasData) {
    return (
      <div className="flex h-56 flex-col items-center justify-center text-center">
        <p className="text-sm font-medium text-foreground">No study sessions logged yet</p>
        <p className="mt-1 max-w-xs text-xs text-muted">
          Once you record study sessions, your 7-day hours chart will appear here automatically.
        </p>
      </div>
    );
  }

  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--color-border))" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 11, fill: "rgb(var(--color-muted))" }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 11, fill: "rgb(var(--color-muted))" }}
            axisLine={false}
            tickLine={false}
            unit="h"
          />
          <Tooltip
            cursor={{ fill: "rgb(var(--color-elevated))", opacity: 0.6 }}
            contentStyle={{
              backgroundColor: "rgb(var(--color-surface))",
              border: "1px solid rgb(var(--color-border))",
              borderRadius: "10px",
              fontSize: "12px",
            }}
            formatter={(val: number) => [`${val.toFixed(2)} hrs`, "Study Time"]}
          />
          <Bar dataKey="hours" fill="rgb(var(--color-accent))" radius={[6, 6, 0, 0]} maxBarSize={36} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SubjectDistributionChart({ data }: { data: SubjectDistributionPoint[] }) {
  if (data.length === 0) {
    return (
      <div className="flex h-56 flex-col items-center justify-center text-center">
        <p className="text-sm font-medium text-foreground">No subject distribution data</p>
        <p className="mt-1 max-w-xs text-xs text-muted">
          Link study sessions to subjects to visualize how your weekly time is divided.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <div className="h-44 w-44 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="minutes"
              nameKey="name"
              innerRadius={44}
              outerRadius={72}
              paddingAngle={2}
            >
              {data.map((entry, idx) => (
                <Cell key={`${entry.name}-${idx}`} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{
                backgroundColor: "rgb(var(--color-surface))",
                border: "1px solid rgb(var(--color-border))",
                borderRadius: "10px",
                fontSize: "12px",
              }}
              formatter={(value: number) => [formatMinutes(value), "Time"]}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>

      <ul className="w-full space-y-2">
        {data.map((entry) => (
          <li key={entry.name} className="flex items-center justify-between gap-3 text-xs">
            <div className="flex min-w-0 items-center gap-2">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: entry.color }}
              />
              <span className="truncate font-medium text-foreground">{entry.name}</span>
            </div>
            <div className="shrink-0 font-mono tabular-nums text-secondary">
              {formatMinutes(entry.minutes)} ({entry.percentage}%)
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ActivityHeatmap({ data }: { data: HeatmapPoint[] }) {
  const intensityClass = (level: number) => {
    switch (level) {
      case 1:
        return "bg-indigo-200 dark:bg-indigo-950";
      case 2:
        return "bg-indigo-400 dark:bg-indigo-800";
      case 3:
        return "bg-indigo-500 dark:bg-indigo-600";
      case 4:
        return "bg-indigo-700 dark:bg-indigo-400";
      default:
        return "bg-elevated";
    }
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-12 gap-1.5 sm:grid-cols-[repeat(21,minmax(0,1fr))] lg:grid-cols-[repeat(28,minmax(0,1fr))]">
        {data.map((point) => (
          <div
            key={point.date}
            title={`${point.date}: ${formatMinutes(point.minutes)}, ${point.problems_solved} problems solved`}
            className={cn(
              "aspect-square rounded-[3px] border border-border/40 transition-transform hover:scale-110",
              intensityClass(point.intensity)
            )}
          />
        ))}
      </div>
      <div className="flex items-center justify-between text-[11px] text-muted">
        <span>Last 12 weeks</span>
        <div className="flex items-center gap-1.5">
          <span>Less</span>
          {[0, 1, 2, 3, 4].map((lvl) => (
            <span
              key={lvl}
              className={cn("h-2.5 w-2.5 rounded-[2px] border border-border/40", intensityClass(lvl))}
            />
          ))}
          <span>More</span>
        </div>
      </div>
    </div>
  );
}
