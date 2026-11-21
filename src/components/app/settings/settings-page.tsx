"use client";

import { useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
} from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import {
  useAppPreferences,
  type AppPreferences,
  type AppearanceTheme,
  type DashboardDensity,
  type TimetableView,
} from "@/components/app/app-preferences";

const controlClass =
  "min-h-11 w-full rounded-[var(--radius-button)] border border-border bg-surface px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]";

function Toggle({
  id,
  label,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label
      htmlFor={id}
      className="flex min-h-11 items-center justify-between gap-4 rounded-[var(--radius-button)] border border-border bg-surface px-3 py-2"
    >
      <span className="text-sm font-medium text-brand-navy">{label}</span>
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="size-5 accent-brand-indigo"
      />
    </label>
  );
}

export function SettingsPage() {
  const { preferences, updatePreferences } = useAppPreferences();
  const [draft, setDraft] = useState<AppPreferences>(() => ({
    ...preferences,
    dashboardSections: { ...preferences.dashboardSections },
    notifications: { ...preferences.notifications },
  }));
  const [feedback, setFeedback] = useState("");

  function updateDraft(next: AppPreferences) {
    setDraft(next);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    updatePreferences({
      ...draft,
      displayName: draft.displayName.trim(),
      studentReference: draft.studentReference.trim(),
    });
    setFeedback("Preferences updated for this application session.");
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6 sm:space-y-8">
      <PageHeader
        title="Settings"
        description="Local workspace preferences and demonstration profile."
        actions={
          <Badge variant="neutral">Not permanently saved</Badge>
        }
      />
      <p aria-live="polite" className="text-sm font-medium text-brand-navy">
        {feedback}
      </p>

      <Card>
        <CardHeader className="p-4 sm:p-5">
          <h2 className="text-lg font-semibold text-brand-navy">
            Academic profile
          </h2>
        </CardHeader>
        <CardContent className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
          <div>
            <label
              htmlFor="academic-scheme"
              className="mb-1.5 block text-sm font-medium text-brand-navy"
            >
              Academic scheme
            </label>
            <select
              id="academic-scheme"
              value={draft.scheme}
              onChange={(event) =>
                updateDraft({ ...draft, scheme: event.target.value })
              }
              className={controlClass}
            >
              <option value="Sample scheme">Sample scheme (illustrative)</option>
              <option value="unavailable" disabled>
                Other catalogue schemes unavailable
              </option>
            </select>
          </div>
          <div>
            <label
              htmlFor="academic-programme"
              className="mb-1.5 block text-sm font-medium text-brand-navy"
            >
              Programme
            </label>
            <select
              id="academic-programme"
              value={draft.programme}
              onChange={(event) =>
                updateDraft({ ...draft, programme: event.target.value })
              }
              className={controlClass}
            >
              <option value="B.Tech (illustrative)">
                B.Tech (illustrative)
              </option>
              <option value="unavailable" disabled>
                Other programmes unavailable
              </option>
            </select>
          </div>
          <div>
            <label
              htmlFor="academic-branch"
              className="mb-1.5 block text-sm font-medium text-brand-navy"
            >
              Branch
            </label>
            <select
              id="academic-branch"
              value={draft.branch}
              onChange={(event) =>
                updateDraft({ ...draft, branch: event.target.value })
              }
              className={controlClass}
            >
              <option value="Computer Science (illustrative)">
                Computer Science (illustrative)
              </option>
              <option value="unavailable" disabled>
                Other branches unavailable
              </option>
            </select>
          </div>
          <div>
            <label
              htmlFor="academic-semester"
              className="mb-1.5 block text-sm font-medium text-brand-navy"
            >
              Semester
            </label>
            <select
              id="academic-semester"
              value={draft.semester}
              onChange={(event) =>
                updateDraft({ ...draft, semester: event.target.value })
              }
              className={controlClass}
            >
              <option value="Semester 3 (illustrative)">
                Semester 3 (illustrative)
              </option>
              <option value="unavailable" disabled>
                Other semesters unavailable
              </option>
            </select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="p-4 sm:p-5">
          <h2 className="text-lg font-semibold text-brand-navy">
            Student profile
          </h2>
          <p className="mt-1 text-sm text-muted">
            Local demonstration fields, not an authenticated profile.
          </p>
        </CardHeader>
        <CardContent className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
          <div>
            <label
              htmlFor="profile-display-name"
              className="mb-1.5 block text-sm font-medium text-brand-navy"
            >
              Display name
            </label>
            <input
              id="profile-display-name"
              type="text"
              maxLength={80}
              value={draft.displayName}
              onChange={(event) =>
                updateDraft({ ...draft, displayName: event.target.value })
              }
              placeholder="Optional demonstration name"
              className={controlClass}
            />
          </div>
          <div>
            <label
              htmlFor="profile-reference"
              className="mb-1.5 block text-sm font-medium text-brand-navy"
            >
              Profile reference
            </label>
            <input
              id="profile-reference"
              type="text"
              maxLength={40}
              value={draft.studentReference}
              onChange={(event) =>
                updateDraft({ ...draft, studentReference: event.target.value })
              }
              placeholder="Optional local label"
              className={controlClass}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="p-4 sm:p-5">
          <h2 className="text-lg font-semibold text-brand-navy">Dashboard</h2>
        </CardHeader>
        <CardContent className="space-y-5 p-4 sm:p-5">
          <fieldset>
            <legend className="text-sm font-medium text-brand-navy">
              Visible sections
            </legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {[
                ["attendance", "Attendance"],
                ["subjects", "Subject attendance"],
                ["timetable", "Upcoming timetable"],
                ["academicContext", "Academic context"],
              ].map(([key, label]) => (
                <Toggle
                  key={key}
                  id={`dashboard-section-${key}`}
                  label={label}
                  checked={
                    draft.dashboardSections[
                      key as keyof AppPreferences["dashboardSections"]
                    ]
                  }
                  onChange={(checked) =>
                    updateDraft({
                      ...draft,
                      dashboardSections: {
                        ...draft.dashboardSections,
                        [key]: checked,
                      },
                    })
                  }
                />
              ))}
            </div>
          </fieldset>
          <div>
            <label
              htmlFor="dashboard-density"
              className="mb-1.5 block text-sm font-medium text-brand-navy"
            >
              Display density
            </label>
            <select
              id="dashboard-density"
              value={draft.dashboardDensity}
              onChange={(event) =>
                updateDraft({
                  ...draft,
                  dashboardDensity: event.target.value as DashboardDensity,
                })
              }
              className={controlClass}
            >
              <option value="comfortable">Comfortable</option>
              <option value="compact">Compact</option>
            </select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="p-4 sm:p-5">
          <h2 className="text-lg font-semibold text-brand-navy">Timetable</h2>
        </CardHeader>
        <CardContent className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
          <div>
            <label
              htmlFor="week-start-day"
              className="mb-1.5 block text-sm font-medium text-brand-navy"
            >
              Week starting day
            </label>
            <select
              id="week-start-day"
              value={draft.weekStartDay}
              onChange={(event) =>
                updateDraft({
                  ...draft,
                  weekStartDay: event.target.value as "sunday" | "monday",
                })
              }
              className={controlClass}
            >
              <option value="sunday">Sunday</option>
              <option value="monday">Monday</option>
            </select>
          </div>
          <div>
            <label
              htmlFor="preferred-timetable-view"
              className="mb-1.5 block text-sm font-medium text-brand-navy"
            >
              Preferred view
            </label>
            <select
              id="preferred-timetable-view"
              value={draft.timetableView}
              onChange={(event) =>
                updateDraft({
                  ...draft,
                  timetableView: event.target.value as TimetableView,
                })
              }
              className={controlClass}
            >
              <option value="week">Weekly</option>
              <option value="day">Daily</option>
            </select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="p-4 sm:p-5">
          <h2 className="text-lg font-semibold text-brand-navy">Appearance</h2>
        </CardHeader>
        <CardContent className="p-4 sm:p-5">
          <fieldset>
            <legend className="text-sm font-medium text-brand-navy">
              Theme
            </legend>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {(["light", "dark", "system"] as AppearanceTheme[]).map(
                (theme) => (
                  <label
                    key={theme}
                    className={`flex min-h-11 cursor-pointer items-center justify-center rounded-[var(--radius-button)] border px-2 text-sm capitalize focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--focus-ring)] ${
                      draft.theme === theme
                        ? "border-brand-indigo bg-brand-indigo/10 text-brand-navy"
                        : "border-border bg-surface text-muted"
                    }`}
                  >
                    <input
                      type="radio"
                      name="theme"
                      value={theme}
                      checked={draft.theme === theme}
                      onChange={() =>
                        updateDraft({ ...draft, theme })
                      }
                      className="mr-2 size-4 accent-brand-indigo"
                    />
                    {theme}
                  </label>
                ),
              )}
            </div>
          </fieldset>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="p-4 sm:p-5">
          <h2 className="text-lg font-semibold text-brand-navy">
            Notification preferences
          </h2>
          <p className="mt-1 text-sm text-muted">
            Local interface preferences only; no notifications are delivered.
          </p>
        </CardHeader>
        <CardContent className="grid gap-2 p-4 sm:grid-cols-3 sm:p-5">
          <Toggle
            id="notification-attendance"
            label="Attendance reminders"
            checked={draft.notifications.attendance}
            onChange={(attendance) =>
              updateDraft({
                ...draft,
                notifications: { ...draft.notifications, attendance },
              })
            }
          />
          <Toggle
            id="notification-timetable"
            label="Timetable reminders"
            checked={draft.notifications.timetable}
            onChange={(timetable) =>
              updateDraft({
                ...draft,
                notifications: { ...draft.notifications, timetable },
              })
            }
          />
          <Toggle
            id="notification-academic"
            label="Academic updates"
            checked={draft.notifications.academicUpdates}
            onChange={(academicUpdates) =>
              updateDraft({
                ...draft,
                notifications: {
                  ...draft.notifications,
                  academicUpdates,
                },
              })
            }
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="p-4 sm:p-5">
          <h2 className="text-lg font-semibold text-brand-navy">
            Application information
          </h2>
        </CardHeader>
        <CardContent className="grid gap-4 p-4 sm:grid-cols-3 sm:p-5">
          <div>
            <p className="text-xs text-muted">Product</p>
            <p className="mt-1 text-sm font-medium text-brand-navy">ACADYRA</p>
          </div>
          <div>
            <p className="text-xs text-muted">Tagline</p>
            <p className="mt-1 text-sm font-medium text-brand-navy">
              Beyond the Classroom.
            </p>
          </div>
          <div>
            <p className="text-xs text-muted">Relationship</p>
            <p className="mt-1 text-sm font-medium text-brand-navy">
              Independent BitGL product
            </p>
          </div>
        </CardContent>
      </Card>

      <div className="sticky bottom-[calc(env(safe-area-inset-bottom)+4.5rem)] z-10 flex justify-end rounded-[var(--radius-card)] bg-background/95 p-2 backdrop-blur sm:static sm:bg-transparent sm:p-0">
        <Button type="submit" className="min-h-11 min-w-32">
          Update preferences
        </Button>
      </div>
    </form>
  );
}
