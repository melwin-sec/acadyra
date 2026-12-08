import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { updateSubjectSelections } from "@/app/actions/subjects";
import { SubjectSelectionForm } from "@/components/app/subjects/subject-selection-form";
import { PageLoading } from "@/components/app/page-loading";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import {
  CatalogueIncompleteError,
  getSemesterSubjectPlan,
  getStudentSemesterEnrollments,
  getStudentSemesters,
  type SemesterSubjectPlan,
} from "@/lib/academic/subject-selection";
import { requireStudentAccount } from "@/lib/auth/dal";
import { isSupportedSemester } from "@/lib/institution";

export const metadata: Metadata = {
  title: "Subjects",
};

const statusLabels: Record<string, string> = {
  REGISTERED: "Enrolled",
  COMPLETED: "Completed",
  AUDIT: "Audit",
  WITHDRAWN: "Dropped",
};

export default function SubjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ semester?: string | string[] }>;
}) {
  return <Suspense fallback={<PageLoading page="subjects" />}><SubjectsContent searchParams={searchParams} /></Suspense>;
}

async function SubjectsContent({
  searchParams,
}: {
  searchParams: Promise<{ semester?: string | string[] }>;
}) {
  await connection();
  const account = await requireStudentAccount();
  const profile = account.studentProfile;

  if (!profile?.branchId || profile.currentSemester === null) {
    redirect("/onboarding/student");
  }

  const params = await searchParams;
  const requested = Number(
    Array.isArray(params.semester) ? params.semester[0] : params.semester,
  );
  const semester = isSupportedSemester(requested)
    ? requested
    : profile.currentSemester;
  const isCurrent = semester === profile.currentSemester;

  const semesters = await getStudentSemesters(profile.id);

  let plan: SemesterSubjectPlan | null = null;
  let catalogueError: string | null = null;
  if (isCurrent) {
    try {
      plan = await getSemesterSubjectPlan(profile.id, profile.branchId, semester);
    } catch (error) {
      if (!(error instanceof CatalogueIncompleteError)) throw error;
      catalogueError = error.message;
    }
  }

  // A past semester is listed from the student's own enrollment rows, not from
  // today's catalogue, so newly added subjects never appear as already taken.
  const history = isCurrent
    ? []
    : await getStudentSemesterEnrollments(profile.id, semester);

  const editable = Boolean(plan && isCurrent && plan.groups.length > 0);
  const listedSemesters = Array.from(
    new Set([profile.currentSemester, ...semesters]),
  ).sort((left, right) => left - right);

  return (
    <div className="space-y-6 sm:space-y-8">
      <PageHeader
        title="Subjects"
        description="The CSE subjects you track attendance for in each semester."
      />

      {listedSemesters.length > 1 ? (
        <nav aria-label="Semester" className="flex flex-wrap gap-2">
          {listedSemesters.map((value) => (
            <Link
              key={value}
              href={`/app/subjects?semester=${value}`}
              aria-current={value === semester ? "page" : undefined}
              className={`inline-flex min-h-10 items-center rounded-[var(--radius-button)] border px-3 text-sm font-medium ${
                value === semester
                  ? "border-brand-indigo bg-brand-indigo/10 text-brand-navy"
                  : "border-border bg-surface text-muted"
              }`}
            >
              Semester {value}
              {value === profile.currentSemester ? " (current)" : ""}
            </Link>
          ))}
        </nav>
      ) : null}

      {!isCurrent ? (
        <p className="rounded-[var(--radius-card)] bg-surface-muted p-4 text-sm leading-6 text-muted">
          This is a past semester. Its subjects and attendance are kept as
          recorded; change to your current semester to edit selections.
        </p>
      ) : null}

      {catalogueError ? (
        <div
          role="alert"
          className="rounded-[var(--radius-card)] border border-danger/30 bg-danger/5 p-4 text-sm leading-6 text-danger"
        >
          <p className="font-medium">Subject data needs attention.</p>
          <p className="mt-1">{catalogueError}</p>
          <p className="mt-1">
            Your saved attendance is unaffected. Ask the person running ACADYRA
            to publish a complete catalogue revision.
          </p>
        </div>
      ) : null}

      {plan && plan.warnings.length > 0 ? (
        <div
          role="status"
          className="rounded-[var(--radius-card)] border border-brand-indigo/30 bg-brand-indigo/5 p-4 text-sm leading-6 text-brand-navy"
        >
          {plan.warnings.map((warning) => (
            <p key={warning}>{warning}</p>
          ))}
        </div>
      ) : null}

      {!isCurrent ? (
        <Card>
          <CardHeader className="p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-brand-navy">
                Semester {semester} subjects
              </h2>
              <Badge variant="neutral">As recorded</Badge>
            </div>
            <p className="mt-1 text-sm text-muted">
              Taken from your enrollment records for that semester.
            </p>
          </CardHeader>
          <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0">
            {history.length === 0 ? (
              <p role="status" className="text-sm text-muted">
                No subjects were recorded for this semester.
              </p>
            ) : (
              <ul className="grid gap-2 sm:grid-cols-2">
                {history.map((subject) => (
                  <li
                    key={subject.subjectId}
                    className="rounded-[var(--radius-button)] bg-surface-muted p-3 text-sm"
                  >
                    <span className="block break-words font-medium text-brand-navy">
                      {subject.name}
                    </span>
                    <span className="mt-0.5 block break-all font-mono text-xs text-muted">
                      {subject.code}
                    </span>
                    {subject.status === "WITHDRAWN" ? (
                      <span className="mt-1 block text-xs text-muted">
                        {statusLabels[subject.status]} · attendance kept
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      ) : plan && plan.groups.length === 0 ? (
        <Card>
          <CardHeader className="p-4 sm:p-5">
            <h2 className="text-lg font-semibold text-brand-navy">
              Automatically assigned
            </h2>
            <p className="mt-1 text-sm text-muted">
              This semester has no selectable subject groups.
            </p>
          </CardHeader>
          <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0">
            <ul className="grid gap-2 sm:grid-cols-2">
              {plan.fixedSubjects.map((subject) => (
                <li
                  key={subject.subjectId}
                  className="rounded-[var(--radius-button)] bg-surface-muted p-3 text-sm"
                >
                  <span className="block break-words font-medium text-brand-navy">
                    {subject.name}
                  </span>
                  <span className="mt-0.5 block break-all font-mono text-xs text-muted">
                    {subject.code}
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : plan && editable ? (
        <SubjectSelectionForm
          semester={semester}
          fixedSubjects={plan.fixedSubjects}
          groups={plan.groups}
          selected={plan.selected}
          mode="manage"
          action={updateSubjectSelections}
        />
      ) : plan ? (
        <div className="space-y-4">
          <Card>
            <CardHeader className="p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-semibold text-brand-navy">
                  Automatically assigned
                </h2>
                <Badge variant="neutral">Fixed subjects</Badge>
              </div>
            </CardHeader>
            <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0">
              <ul className="grid gap-2 sm:grid-cols-2">
                {plan.fixedSubjects.map((subject) => (
                  <li
                    key={subject.subjectId}
                    className="rounded-[var(--radius-button)] bg-surface-muted p-3 text-sm"
                  >
                    <span className="block break-words font-medium text-brand-navy">
                      {subject.name}
                    </span>
                    <span className="mt-0.5 block break-all font-mono text-xs text-muted">
                      {subject.code}
                    </span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
          {plan.groups.map((group) => {
            const selected = group.options.filter((option) =>
              (plan.selected[group.id] ?? []).includes(option.subjectId),
            );
            return (
              <Card key={group.id}>
                <CardHeader className="p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-lg font-semibold text-brand-navy">
                      {group.name}
                    </h2>
                    <Badge variant="neutral">
                      {group.unresolved
                        ? "Unresolved"
                        : `${selected.length} of ${group.maximumSelections} selected`}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0">
                  {group.unresolved ? (
                    <p className="text-sm text-muted">
                      The KTU catalogue lists course areas for this slot, not
                      course codes, so it cannot be tracked as subjects yet.
                    </p>
                  ) : selected.length === 0 ? (
                    <p className="text-sm text-muted">No subject was selected.</p>
                  ) : (
                    <ul className="grid gap-2 sm:grid-cols-2">
                      {selected.map((option) => (
                        <li
                          key={option.subjectId}
                          className="rounded-[var(--radius-button)] bg-surface-muted p-3 text-sm"
                        >
                          <span className="block break-words font-medium text-brand-navy">
                            {option.name}
                          </span>
                          <span className="mt-0.5 block break-all font-mono text-xs text-muted">
                            {option.code}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
