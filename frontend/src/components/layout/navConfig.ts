import {
  BookOpen,
  Bot,
  Calendar,
  CheckSquare,
  Code2,
  FolderKanban,
  History,
  LayoutDashboard,
  LineChart,
  NotebookPen,
  Settings,
  Sparkles,
  Sun,
  Target,
  Timer,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  path: string;
  icon: LucideIcon;
  section: "Core" | "Academics" | "Growth" | "Strategy" | "System";
  phase: number;
  description: string;
}

export const NAV_ITEMS: NavItem[] = [
  {
    label: "Dashboard",
    path: "/",
    icon: LayoutDashboard,
    section: "Core",
    phase: 1,
    description: "Real-time overview of your learning progress, targets, and activity.",
  },
  {
    label: "My Day",
    path: "/my-day",
    icon: Sun,
    section: "Core",
    phase: 2,
    description: "Plan and execute today's highest-priority study blocks and tasks.",
  },
  {
    label: "Tasks",
    path: "/tasks",
    icon: CheckSquare,
    section: "Core",
    phase: 2,
    description: "Full task management with priorities, deadlines, recurrence, and drag-and-drop.",
  },
  {
    label: "Subjects",
    path: "/subjects",
    icon: BookOpen,
    section: "Academics",
    phase: 2,
    description: "Semesters, subjects, units, topics, exam dates, and syllabus completion.",
  },
  {
    label: "Study Timer",
    path: "/timer",
    icon: Timer,
    section: "Academics",
    phase: 3,
    description: "Persistent Pomodoro & deep-focus timer synced with your subjects and skills.",
  },
  {
    label: "Learning History",
    path: "/history",
    icon: History,
    section: "Academics",
    phase: 3,
    description: "Reconstruct every past day's sessions, topics, coding logs, and reflections.",
  },
  {
    label: "Skills",
    path: "/skills",
    icon: Sparkles,
    section: "Growth",
    phase: 4,
    description: "Track technical skills, proficiency progression, resources, and practice hours.",
  },
  {
    label: "DSA Tracker",
    path: "/dsa",
    icon: Code2,
    section: "Growth",
    phase: 4,
    description: "Log coding problems, attempts, complexity analysis, and revision heatmaps.",
  },
  {
    label: "Projects",
    path: "/projects",
    icon: FolderKanban,
    section: "Growth",
    phase: 4,
    description: "Manage active academic and portfolio projects, milestones, and tech stacks.",
  },
  {
    label: "Notes & Journal",
    path: "/notes",
    icon: NotebookPen,
    section: "Growth",
    phase: 4,
    description: "Markdown knowledge base linked to subjects, skills, and projects.",
  },
  {
    label: "Goals",
    path: "/goals",
    icon: Target,
    section: "Strategy",
    phase: 5,
    description: "Track daily, weekly, semester, yearly, and career goals with milestones.",
  },
  {
    label: "Calendar",
    path: "/calendar",
    icon: Calendar,
    section: "Strategy",
    phase: 5,
    description: "Unified FullCalendar view for sessions, deadlines, exams, and revisions.",
  },
  {
    label: "Analytics",
    path: "/analytics",
    icon: LineChart,
    section: "Strategy",
    phase: 6,
    description: "Deep study trends, planned vs actual time, and CSV/PDF reports.",
  },
  {
    label: "AI Assistant",
    path: "/assistant",
    icon: Bot,
    section: "Strategy",
    phase: 6,
    description: "Database-grounded daily planning, weekly reviews, and study guidance.",
  },
  {
    label: "Settings",
    path: "/settings",
    icon: Settings,
    section: "System",
    phase: 1,
    description: "Profile, academic info, timezone, theme, targets, and account preferences.",
  },
];

export const NAV_SECTIONS: NavItem["section"][] = [
  "Core",
  "Academics",
  "Growth",
  "Strategy",
  "System",
];
