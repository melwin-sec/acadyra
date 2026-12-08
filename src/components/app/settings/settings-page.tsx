"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  signOut,
  updateStudentProfile,
  type StudentOnboardingState,
} from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { ACADYRA_INSTITUTION } from "@/lib/institution";
import { saveAttendanceTarget } from "@/app/actions/attendance-target";

type Theme = "light" | "dark" | "system";

const storageKey = "acadyra-theme";
const initialProfileState: StudentOnboardingState = {};
const controlClass =
  "mt-1.5 min-h-11 w-full rounded-[var(--radius-button)] border border-border bg-surface px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]";

export interface SettingsProfile {
  email: string;
  fullName: string | null;
  group: string | null;
  semester: number | null;
  admissionYear: number | null;
  attendanceTarget: number;
  collegeName: string;
  departmentName: string;
  departmentCode: string;
}

function applyTheme(theme: Theme) {
  const resolved =
    theme === "system"
      ? window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light"
      : theme;
  document.documentElement.dataset.theme = resolved;
}

function ProfileForm({ profile }: { profile: SettingsProfile }) {
  const router = useRouter();
  const [state, action, pending] = useActionState(
    updateStudentProfile,
    initialProfileState,
  );

  useEffect(() => {
    if (state.next) router.push(state.next);
    else if (state.success) router.refresh();
  }, [router, state.next, state.success]);

  return (
    <form action={action} className="space-y-4" aria-busy={pending}>
      {state.error ? (
        <p role="alert" className="rounded-lg bg-danger/5 p-3 text-sm text-danger">
          {state.error}
        </p>
      ) : null}
      {state.success ? (
        <p role="status" className="text-sm text-brand-navy">
          Profile updated.
        </p>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-medium text-brand-navy sm:col-span-2">
          Full name
          <input
            required
            name="fullName"
            defaultValue={profile.fullName ?? ""}
            autoComplete="name"
            maxLength={120}
            className={controlClass}
          />
        </label>
        <label className="text-sm font-medium text-brand-navy">
          Admission year
          <input required name="admissionYear" type="number" min={2024} max={2100} step={1} inputMode="numeric" defaultValue={profile.admissionYear ?? ""} className={controlClass} />
        </label>
        <label className="text-sm font-medium text-brand-navy">
          Group
          <select
            required
            name="group"
            defaultValue={profile.group ?? ""}
            className={controlClass}
          >
            <option value="">Select group</option>
            {ACADYRA_INSTITUTION.groups.map((group) => (
              <option key={group} value={group}>
                Group {group}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium text-brand-navy">
          Current semester
          <select
            required
            name="semester"
            defaultValue={profile.semester ?? ""}
            className={controlClass}
          >
            <option value="">Select semester</option>
            {ACADYRA_INSTITUTION.semesters.map((semester) => (
              <option key={semester} value={semester}>
                S{semester}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="text-sm leading-6 text-muted">
        Changing your semester adds that semester&apos;s fixed CSE subjects and
        asks you to choose its common-slot and elective subjects. Earlier
        attendance and subject selections stay saved.
      </p>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save profile"}
      </Button>
    </form>
  );
}

export function SettingsPage({ profile }: { profile: SettingsProfile }) {
  const [targetState, targetAction, targetPending] = useActionState(saveAttendanceTarget, {});
  const [theme, setTheme] = useState<Theme>(() => {
    if (typeof window === "undefined") return "system";
    const stored = window.localStorage.getItem(storageKey);
    return stored === "light" || stored === "dark" || stored === "system"
      ? stored
      : "system";
  });
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  function saveTheme() {
    window.localStorage.setItem(storageKey, theme);
    applyTheme(theme);
    setSaved(true);
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      <PageHeader
        title="Settings"
        description="Your attendance profile, how ACADYRA looks, and signing out."
      />

      <Card className="max-w-2xl">
        <CardHeader className="p-4 sm:p-5">
          <h2 className="text-lg font-semibold text-brand-navy">Student profile</h2>
          <p className="mt-1 text-sm leading-6 text-muted">
            {profile.collegeName} · Department of {profile.departmentName} (
            {profile.departmentCode}) · KTU 2024
          </p>
        </CardHeader>
        <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0">
          <ProfileForm profile={profile} />
        </CardContent>
      </Card>

      <Card className="max-w-2xl">
        <CardHeader className="p-4 sm:p-5">
          <h2 className="text-lg font-semibold text-brand-navy">Attendance target</h2>
        </CardHeader>
        <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0">
          <form action={targetAction} className="space-y-3" aria-busy={targetPending}>
            <label className="block text-sm font-medium text-brand-navy">
              Target percentage
              <input name="target" type="number" min={75} max={100} step={1} required defaultValue={profile.attendanceTarget} className={controlClass} />
            </label>
            {targetState.error ? <p role="alert" className="text-sm text-danger">{targetState.error}</p> : null}
            {targetState.success ? <p role="status" className="text-sm">Target saved.</p> : null}
            <Button type="submit" disabled={targetPending}>{targetPending ? "Saving…" : "Save target"}</Button>
          </form>
        </CardContent>
      </Card>

      <Card className="max-w-2xl">
        <CardHeader className="p-4 sm:p-5">
          <h2 className="text-lg font-semibold text-brand-navy">Account</h2>
          <p className="mt-1 break-words text-sm leading-6 text-muted">
            Signed in as {profile.email}
          </p>
        </CardHeader>
        <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0">
          <form action={signOut}>
            <Button type="submit" variant="outline">
              Log out
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="max-w-2xl">
        <CardHeader className="p-4 sm:p-5">
          <h2 className="text-lg font-semibold text-brand-navy">Appearance</h2>
          <p className="mt-1 text-sm leading-6 text-muted">
            This preference is saved only in this browser.
          </p>
        </CardHeader>
        <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0">
          <fieldset>
            <legend className="text-sm font-medium text-brand-navy">Theme</legend>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {(["light", "dark", "system"] as Theme[]).map((option) => (
                <label
                  key={option}
                  className={`flex min-h-11 cursor-pointer items-center justify-center rounded-[var(--radius-button)] border px-2 text-sm capitalize focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--focus-ring)] ${
                    theme === option
                      ? "border-brand-indigo bg-brand-indigo/10 text-brand-navy"
                      : "border-border bg-surface text-muted"
                  }`}
                >
                  <input
                    type="radio"
                    name="theme"
                    value={option}
                    checked={theme === option}
                    onChange={() => {
                      setTheme(option);
                      setSaved(false);
                    }}
                    className="mr-2 size-4 accent-brand-indigo"
                  />
                  {option}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Button type="button" onClick={saveTheme}>
              Save preference
            </Button>
            {saved ? (
              <p role="status" className="text-sm text-brand-navy">
                Preference saved.
              </p>
            ) : null}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
