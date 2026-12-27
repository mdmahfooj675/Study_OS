import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Plus, Trash2 } from "lucide-react";
import { Button, Card, Input, Label } from "@/components/ui/primitives";
import { ThemeToggle } from "@/components/common/ThemeToggle";
import { userService } from "@/services/studyos";
import { useAuthStore } from "@/store/authStore";
import { useUIStore } from "@/store/uiStore";
import { COMMON_TIMEZONES, cn } from "@/utils";

const SUGGESTED_INTERESTS = [
  "AI/ML",
  "DSA",
  "Java",
  "Python",
  "React",
  "FastAPI",
  "System Design",
  "Operating Systems",
  "DBMS",
  "Generative AI",
];

const SUBJECT_COLORS = ["#4F46E5", "#10B981", "#0EA5E9", "#F59E0B", "#EC4899", "#8B5CF6"];

export function OnboardingPage() {
  const navigate = useNavigate();
  const { user, setUser } = useAuthStore();
  const { theme } = useUIStore();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [fullName, setFullName] = useState(user?.full_name || "");
  const [institution, setInstitution] = useState(user?.institution || "");
  const [degree, setDegree] = useState(user?.degree || "");
  const [branch, setBranch] = useState(user?.branch || "");
  const [currentSemester, setCurrentSemester] = useState(user?.current_semester || "");

  const [timezone, setTimezone] = useState(user?.preferences?.timezone || "Asia/Kolkata");
  const [dailyTargetHours, setDailyTargetHours] = useState(
    String((user?.preferences?.daily_study_target_minutes || 240) / 60)
  );
  const [workStart, setWorkStart] = useState(user?.preferences?.work_start_time || "09:00");
  const [workEnd, setWorkEnd] = useState(user?.preferences?.work_end_time || "22:00");

  const [careerGoalInput, setCareerGoalInput] = useState(
    user?.preferences?.career_goals?.join(", ") || ""
  );
  const [interests, setInterests] = useState<string[]>(
    user?.preferences?.learning_interests || ["DSA", "AI/ML"]
  );
  const [subjects, setSubjects] = useState<{ name: string; code: string; color: string }[]>([
    { name: "", code: "", color: SUBJECT_COLORS[0] },
  ]);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleInterest = (tag: string) => {
    setInterests((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
    );
  };

  const handleFinish = async () => {
    if (!fullName.trim()) {
      setError("Full name is required.");
      setStep(1);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const targetMinutes = Math.min(960, Math.max(15, Math.round(Number(dailyTargetHours || 4) * 60)));
      const updated = await userService.completeOnboarding({
        full_name: fullName.trim(),
        institution: institution.trim() || undefined,
        degree: degree.trim() || undefined,
        branch: branch.trim() || undefined,
        current_semester: currentSemester.trim() || undefined,
        timezone,
        theme,
        daily_study_target_minutes: targetMinutes,
        work_start_time: workStart,
        work_end_time: workEnd,
        career_goals: careerGoalInput
          .split(",")
          .map((g) => g.trim())
          .filter(Boolean),
        learning_interests: interests,
        subjects: subjects
          .filter((s) => s.name.trim().length > 0)
          .map((s) => ({
            name: s.name.trim(),
            code: s.code.trim() || undefined,
            color: s.color,
          })),
      });
      setUser(updated);
      navigate("/", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save onboarding settings.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas p-4 lg:p-10">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-sm font-bold text-accent-foreground">
              S
            </div>
            <div>
              <h1 className="text-base font-semibold text-foreground">Welcome to STUDY OS</h1>
              <p className="text-xs text-muted">Let's personalize your learning workspace</p>
            </div>
          </div>
          <ThemeToggle compact />
        </div>

        {/* Stepper */}
        <div className="grid grid-cols-3 gap-3">
          {[
            { num: 1, title: "Academic Profile" },
            { num: 2, title: "Schedule & Target" },
            { num: 3, title: "Goals & Subjects" },
          ].map((item) => (
            <button
              key={item.num}
              type="button"
              onClick={() => setStep(item.num as 1 | 2 | 3)}
              className={cn(
                "flex items-center gap-2 rounded-xl border p-3 text-left transition-colors",
                step === item.num
                  ? "border-accent bg-accent-soft/60 text-foreground"
                  : step > item.num
                  ? "border-emerald-500/30 bg-surface text-foreground"
                  : "border-border bg-surface text-muted"
              )}
            >
              <span
                className={cn(
                  "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                  step > item.num
                    ? "bg-emerald-500 text-white"
                    : step === item.num
                    ? "bg-accent text-accent-foreground"
                    : "bg-elevated text-muted"
                )}
              >
                {step > item.num ? <Check className="h-3.5 w-3.5" /> : item.num}
              </span>
              <span className="truncate text-xs font-medium">{item.title}</span>
            </button>
          ))}
        </div>

        <Card className="p-6">
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold text-foreground">Academic Profile</h2>
                <p className="text-xs text-secondary">
                  Used to organize your semesters and personalize your dashboard.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="ob-name">Full name *</Label>
                  <Input
                    id="ob-name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your name"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="ob-inst">Institution / University</Label>
                  <Input
                    id="ob-inst"
                    value={institution}
                    onChange={(e) => setInstitution(e.target.value)}
                    placeholder="e.g., IIT Delhi, NIT Trichy"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ob-degree">Degree</Label>
                  <Input
                    id="ob-degree"
                    value={degree}
                    onChange={(e) => setDegree(e.target.value)}
                    placeholder="e.g., B.Tech"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ob-branch">Branch / Major</Label>
                  <Input
                    id="ob-branch"
                    value={branch}
                    onChange={(e) => setBranch(e.target.value)}
                    placeholder="e.g., Computer Science"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="ob-sem">Current Semester</Label>
                  <Input
                    id="ob-sem"
                    value={currentSemester}
                    onChange={(e) => setCurrentSemester(e.target.value)}
                    placeholder="e.g., Semester 5"
                  />
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold text-foreground">Schedule & Daily Target</h2>
                <p className="text-xs text-secondary">
                  All timestamps are saved in UTC and grouped using your selected timezone.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="ob-tz">Timezone</Label>
                  <select
                    id="ob-tz"
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    className="flex h-9 w-full rounded-lg border border-border bg-surface px-3 text-sm text-foreground"
                  >
                    {COMMON_TIMEZONES.map((tz) => (
                      <option key={tz} value={tz}>
                        {tz}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="ob-target">Daily study target (hours)</Label>
                  <Input
                    id="ob-target"
                    type="number"
                    min={0.5}
                    max={16}
                    step={0.5}
                    value={dailyTargetHours}
                    onChange={(e) => setDailyTargetHours(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ob-start">Preferred start time</Label>
                  <Input
                    id="ob-start"
                    type="time"
                    value={workStart}
                    onChange={(e) => setWorkStart(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ob-end">Preferred end time</Label>
                  <Input
                    id="ob-end"
                    type="time"
                    value={workEnd}
                    onChange={(e) => setWorkEnd(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Theme preference</Label>
                  <div>
                    <ThemeToggle />
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-lg font-semibold text-foreground">Goals & Starter Subjects</h2>
                <p className="text-xs text-secondary">
                  Everything here is optional and can be edited later in Settings or Subjects.
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ob-goals">Career goals (comma-separated)</Label>
                <Input
                  id="ob-goals"
                  value={careerGoalInput}
                  onChange={(e) => setCareerGoalInput(e.target.value)}
                  placeholder="e.g., AI Engineer, Backend Developer"
                />
              </div>

              <div className="space-y-2">
                <Label>Learning interests</Label>
                <div className="flex flex-wrap gap-2">
                  {SUGGESTED_INTERESTS.map((tag) => {
                    const active = interests.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleInterest(tag)}
                        className={cn(
                          "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                          active
                            ? "border-accent bg-accent text-accent-foreground"
                            : "border-border bg-elevated text-secondary hover:text-foreground"
                        )}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Academic subjects (optional)</Label>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setSubjects((prev) => [
                        ...prev,
                        {
                          name: "",
                          code: "",
                          color: SUBJECT_COLORS[prev.length % SUBJECT_COLORS.length],
                        },
                      ])
                    }
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add subject
                  </Button>
                </div>
                <div className="space-y-2">
                  {subjects.map((subj, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="color"
                        value={subj.color}
                        onChange={(e) =>
                          setSubjects((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, color: e.target.value } : item
                            )
                          )
                        }
                        className="h-9 w-9 shrink-0 cursor-pointer rounded-lg border border-border bg-surface p-0.5"
                      />
                      <Input
                        placeholder="Subject name (e.g., Operating Systems)"
                        value={subj.name}
                        onChange={(e) =>
                          setSubjects((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, name: e.target.value } : item
                            )
                          )
                        }
                      />
                      <Input
                        placeholder="Code"
                        className="w-28"
                        value={subj.code}
                        onChange={(e) =>
                          setSubjects((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, code: e.target.value } : item
                            )
                          )
                        }
                      />
                      {subjects.length > 1 && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() =>
                            setSubjects((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label="Remove subject"
                        >
                          <Trash2 className="h-4 w-4 text-muted" />
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {error && (
            <div className="mt-4 rounded-lg border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
              {error}
            </div>
          )}

          <div className="mt-6 flex items-center justify-between border-t border-border pt-4">
            <Button
              variant="ghost"
              disabled={step === 1}
              onClick={() => setStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3) : s))}
            >
              Back
            </Button>

            <div className="flex items-center gap-2">
              {step < 3 ? (
                <Button onClick={() => setStep((s) => (s < 3 ? ((s + 1) as 1 | 2 | 3) : s))}>
                  Continue
                </Button>
              ) : (
                <Button onClick={handleFinish} disabled={saving}>
                  {saving ? "Saving..." : "Finish & Open Dashboard"}
                </Button>
              )}
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
