import { useRef, useState, type FormEvent } from "react";
import { Download, Upload } from "lucide-react";
import { Button, Card, Input, Label } from "@/components/ui/primitives";
import { ThemeToggle } from "@/components/common/ThemeToggle";
import { downloadAuthenticatedFile } from "@/services/phase6";
import { userService } from "@/services/studyos";
import { useAuthStore } from "@/store/authStore";
import { COMMON_TIMEZONES, resolveMediaUrl } from "@/utils";

export function SettingsPage() {
  const { user, setUser } = useAuthStore();
  const fileInputRef = useRef<HTMLInputElement>(null);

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

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMessage(null);
    setError(null);
    try {
      const updatedUser = await userService.updateProfile({
        full_name: fullName.trim(),
        institution: institution.trim() || null,
        degree: degree.trim() || null,
        branch: branch.trim() || null,
        current_semester: currentSemester.trim() || null,
      });
      const updatedPrefs = await userService.updatePreferences({
        timezone,
        daily_study_target_minutes: Math.min(
          960,
          Math.max(15, Math.round(Number(dailyTargetHours || 4) * 60))
        ),
        work_start_time: workStart,
        work_end_time: workEnd,
      });
      setUser({ ...updatedUser, preferences: updatedPrefs });
      setStatusMessage("Profile and preferences saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save changes.");
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarChange = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setStatusMessage(null);
    try {
      const updated = await userService.uploadAvatar(file);
      setUser(updated);
      setStatusMessage("Profile picture updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Avatar upload failed.");
    }
  };

  const initials = (user?.full_name || "S")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Settings</h1>
        <p className="mt-1 text-xs text-secondary">
          Manage your profile, academic details, timezone, daily targets, and appearance.
        </p>
      </div>

      <Card className="p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            {user?.avatar_url ? (
              <img
                src={resolveMediaUrl(user.avatar_url) || undefined}
                alt={user.full_name}
                className="h-14 w-14 rounded-full border border-border object-cover"
              />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-accent-soft text-base font-semibold text-accent">
                {initials}
              </div>
            )}
            <div>
              <div className="text-sm font-semibold text-foreground">{user?.full_name}</div>
              <div className="text-xs text-muted">{user?.email}</div>
            </div>
          </div>
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => handleAvatarChange(e.target.files?.[0])}
            />
            <Button variant="secondary" size="sm" onClick={() => fileInputRef.current?.click()}>
              <Upload className="h-3.5 w-3.5" />
              Upload Photo
            </Button>
          </div>
        </div>
      </Card>

      <Card className="p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Appearance</h2>
            <p className="text-xs text-muted">Saved to both your browser and account preferences.</p>
          </div>
          <ThemeToggle />
        </div>
      </Card>

      <Card className="p-6">
        <form onSubmit={handleSave} className="space-y-5">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Academic Profile & Schedule</h2>
            <p className="text-xs text-muted">Changes take effect immediately across your dashboard.</p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="set-name">Full name</Label>
              <Input
                id="set-name"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="set-inst">Institution</Label>
              <Input
                id="set-inst"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="set-degree">Degree</Label>
              <Input
                id="set-degree"
                value={degree}
                onChange={(e) => setDegree(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="set-branch">Branch</Label>
              <Input
                id="set-branch"
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="set-sem">Current semester</Label>
              <Input
                id="set-sem"
                value={currentSemester}
                onChange={(e) => setCurrentSemester(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="set-tz">Timezone</Label>
              <select
                id="set-tz"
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
            <div className="space-y-1.5">
              <Label htmlFor="set-target">Daily target (hours)</Label>
              <Input
                id="set-target"
                type="number"
                min={0.5}
                max={16}
                step={0.5}
                value={dailyTargetHours}
                onChange={(e) => setDailyTargetHours(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="set-start">Work start</Label>
                <Input
                  id="set-start"
                  type="time"
                  value={workStart}
                  onChange={(e) => setWorkStart(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="set-end">Work end</Label>
                <Input
                  id="set-end"
                  type="time"
                  value={workEnd}
                  onChange={(e) => setWorkEnd(e.target.value)}
                />
              </div>
            </div>
          </div>

          {statusMessage && (
            <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
              {statusMessage}
            </div>
          )}
          {error && (
            <div className="rounded-lg border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
              {error}
            </div>
          )}

          <div className="flex justify-end">
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </form>
      </Card>

      <Card className="p-6">
        <div className="mb-3">
          <h2 className="text-sm font-semibold text-foreground">Data Export & Backup</h2>
          <p className="text-xs text-muted">
            Download your personal records anytime. Exports are strictly scoped to your account.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void downloadAuthenticatedFile("/export/tasks.csv", "studyos_tasks.csv")}
          >
            <Download className="h-3.5 w-3.5" />
            Export Tasks (CSV)
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void downloadAuthenticatedFile("/export/sessions.csv", "studyos_sessions.csv")}
          >
            <Download className="h-3.5 w-3.5" />
            Export Study Sessions (CSV)
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void downloadAuthenticatedFile("/export/full-json", "studyos_backup.json")}
          >
            <Download className="h-3.5 w-3.5" />
            Full Backup (JSON)
          </Button>
        </div>
      </Card>
    </div>
  );
}
