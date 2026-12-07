import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { saveOnboardingSelections } from "@/app/actions/subjects";
import { SubjectSelectionForm } from "@/components/app/subjects/subject-selection-form";
import {
  CatalogueIncompleteError,
  getSemesterSubjectPlan,
} from "@/lib/academic/subject-selection";
import { requireAuthenticatedAccount } from "@/lib/auth/dal";

export const metadata: Metadata = {
  title: "Choose your subjects",
};

async function SubjectSelectionContent() {
  await connection();
  const account = await requireAuthenticatedAccount();
  const profile = account.studentProfile;

  if (!profile?.branchId || profile.currentSemester === null) {
    redirect("/onboarding/student");
  }

  let plan;
  try {
    plan = await getSemesterSubjectPlan(
      profile.id,
      profile.branchId,
      profile.currentSemester,
    );
  } catch (error) {
    if (!(error instanceof CatalogueIncompleteError)) throw error;
    return (
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-12">
        <h1 className="text-2xl font-semibold text-brand-navy sm:text-3xl">
          Choose your subjects
        </h1>
        <div
          role="alert"
          className="mt-6 rounded-[var(--radius-card)] border border-danger/30 bg-danger/5 p-4 text-sm leading-6 text-danger"
        >
          <p className="font-medium">Subject choices are not available yet.</p>
          <p className="mt-1">{error.message}</p>
          <p className="mt-1">
            No subjects have been assigned for you. Ask the person running
            ACADYRA to publish a complete catalogue revision, then try again.
          </p>
        </div>
      </main>
    );
  }

  if (plan.groups.length === 0) redirect("/app/attendance");

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-12">
      <h1 className="text-2xl font-semibold text-brand-navy sm:text-3xl">
        Choose your subjects
      </h1>
      <p className="mt-3 text-sm leading-6 text-muted">
        Your fixed CSE semester {plan.semester} subjects are already added. Select
        the subjects you actually take for the groups below, then continue to
        attendance.
      </p>
      {plan.warnings.length > 0 ? (
        <div
          role="status"
          className="mt-4 rounded-[var(--radius-card)] border border-brand-indigo/30 bg-brand-indigo/5 p-4 text-sm leading-6 text-brand-navy"
        >
          {plan.warnings.map((warning) => (
            <p key={warning}>{warning}</p>
          ))}
        </div>
      ) : null}
      <div className="mt-6">
        <SubjectSelectionForm
          semester={plan.semester}
          fixedSubjects={plan.fixedSubjects}
          groups={plan.groups}
          selected={plan.selected}
          mode="onboarding"
          action={saveOnboardingSelections}
        />
      </div>
    </main>
  );
}

export default function SubjectSelectionPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-3xl px-4 py-12 text-sm text-muted">
          Loading your subjects…
        </main>
      }
    >
      <SubjectSelectionContent />
    </Suspense>
  );
}
