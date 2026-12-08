"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  completeStudentOnboarding,
  type StudentOnboardingState,
} from "@/app/actions/auth";
import { ACADYRA_INSTITUTION } from "@/lib/institution";

const initialState: StudentOnboardingState = {};
const controlClass =
  "mt-1.5 min-h-11 w-full rounded-[var(--radius-button)] border border-border bg-surface px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]";

export function StudentOnboardingForm({ initialName = "" }: { initialName?: string }) {
  const router = useRouter();
  const [state, action, pending] = useActionState(
    completeStudentOnboarding,
    initialState,
  );

  useEffect(() => {
    if (state.success) router.replace(state.next ?? "/app/attendance");
  }, [router, state.next, state.success]);

  return (
    <form action={action} className="mt-6 space-y-5" aria-busy={pending}>
      {state.error ? (
        <p role="alert" className="rounded-lg bg-danger/5 p-3 text-sm text-danger">
          {state.error}
        </p>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-medium text-brand-navy sm:col-span-2">
          Full name
          <input
            required
            name="fullName"
            defaultValue={initialName}
            autoComplete="name"
            maxLength={120}
            className={controlClass}
          />
        </label>
        <div className="rounded-[var(--radius-button)] bg-surface-muted p-3 text-sm sm:col-span-2">
          <p className="font-medium text-brand-navy">
            {ACADYRA_INSTITUTION.college.name}
          </p>
          <p className="mt-1 text-muted">
            Department of {ACADYRA_INSTITUTION.department.name} (
            {ACADYRA_INSTITUTION.department.code}) · KTU 2024 scheme
          </p>
        </div>
        <label className="text-sm font-medium text-brand-navy">
          Admission year
          <input required name="admissionYear" type="number" min={1900} max={2100} step={1} inputMode="numeric" className={controlClass} />
        </label>
        <label className="text-sm font-medium text-brand-navy">
          Group
          <select required name="group" defaultValue="" className={controlClass}>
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
          <select required name="semester" defaultValue="" className={controlClass}>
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
        Your fixed CSE subjects are added automatically. Next you choose your
        common-slot and elective subjects.
      </p>
      <button
        type="submit"
        disabled={pending}
        className="min-h-11 rounded-[var(--radius-button)] bg-brand-navy px-5 py-3 text-sm font-medium text-on-brand disabled:opacity-50"
      >
        {pending ? "Saving profile…" : "Continue to attendance"}
      </button>
    </form>
  );
}
