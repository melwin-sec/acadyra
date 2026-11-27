"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import type {
  CatalogueBranch,
  CatalogueListResponse,
  CatalogueProgramme,
  CatalogueRegulation,
  CatalogueSemester,
  CatalogueSubject,
  CatalogueVerificationStatus,
} from "@/lib/academic/catalogue-contract";
import { filterAcademicSubjects } from "@/lib/academic/catalogue";

interface ResourceState<T> {
  path: string;
  data: T[];
  error: boolean;
}

function useCatalogueResource<T>(path: string | null) {
  const [result, setResult] = useState<ResourceState<T> | null>(null);

  useEffect(() => {
    if (!path) return;

    const controller = new AbortController();
    void fetch(path, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("Catalogue request failed");
        const body = (await response.json()) as CatalogueListResponse<T>;
        if (!Array.isArray(body.data)) {
          throw new Error("Catalogue response was invalid");
        }
        return body.data;
      })
      .then((data) => setResult({ path, data, error: false }))
      .catch(() => {
        if (!controller.signal.aborted) {
          setResult({ path, data: [], error: true });
        }
      });

    return () => controller.abort();
  }, [path]);

  const current = result?.path === path ? result : null;
  return {
    data: current?.data ?? [],
    error: current?.error ?? false,
    loading: path !== null && current === null,
  };
}

function verificationLabel(status: CatalogueVerificationStatus): string {
  if (status === "verified") return "Verified";
  if (status === "pending") return "Pending";
  if (status === "disputed") return "Disputed";
  if (status === "rejected") return "Rejected";
  if (status === "unverified") return "Unverified";
  return "Unavailable";
}

function verificationVariant(
  status: CatalogueVerificationStatus,
): "neutral" | "success" | "warning" {
  if (status === "verified") return "success";
  if (
    status === "pending" ||
    status === "disputed" ||
    status === "rejected" ||
    status === "unverified"
  ) {
    return "warning";
  }
  return "neutral";
}

function CatalogueSelect<T extends { id: string }>({
  id,
  label,
  value,
  options,
  loading,
  disabled,
  optionLabel,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  options: readonly T[];
  loading: boolean;
  disabled: boolean;
  optionLabel: (option: T) => string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="min-w-0">
      <label
        htmlFor={id}
        className="mb-1.5 block text-sm font-medium text-brand-navy"
      >
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled || loading}
        className="min-h-11 w-full rounded-[var(--radius-button)] border border-border bg-surface px-3 text-sm text-foreground disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
      >
        <option value="">
          {loading ? "Loading…" : `Select ${label.toLowerCase()}`}
        </option>
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {optionLabel(option)}
          </option>
        ))}
      </select>
    </div>
  );
}

function SubjectCard({ subject }: { subject: CatalogueSubject }) {
  return (
    <li>
      <Card className="h-full">
        <CardContent className="p-4 sm:p-5">
          <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="break-words font-semibold text-brand-navy">
                {subject.name}
              </h3>
              <p className="mt-1 break-all font-mono text-xs text-muted">
                {subject.code}
              </p>
            </div>
            <Badge variant={verificationVariant(subject.verificationStatus)}>
              {verificationLabel(subject.verificationStatus)}
            </Badge>
          </div>
          <details className="mt-4 border-t border-border pt-3">
            <summary className="min-h-11 cursor-pointer rounded-sm py-2 text-sm font-medium text-brand-indigo focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]">
              Subject details and sources
            </summary>
            <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-4">
              <div>
                <dt className="text-xs font-medium text-muted">Credits</dt>
                <dd className="mt-1 text-sm text-brand-navy">
                  {subject.credits}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted">Semester</dt>
                <dd className="mt-1 text-sm text-brand-navy">
                  {subject.semester}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted">Category</dt>
                <dd className="mt-1 text-sm text-muted">
                  Not provided by the catalogue schema
                  <span className="mt-1 block">
                    <Badge variant="neutral">Unavailable</Badge>
                  </span>
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted">Type</dt>
                <dd className="mt-1 text-sm text-brand-navy">
                  {subject.isMandatory ? "Mandatory" : "Elective"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-muted">
                  Regulation effective from
                </dt>
                <dd className="mt-1 text-sm text-brand-navy">
                  {subject.effectiveFrom}
                </dd>
              </div>
            </dl>
            <p className="mt-3 text-xs leading-5 text-muted">
              Identity: {verificationLabel(subject.verification.identity)} ·
              curriculum entry:{" "}
              {verificationLabel(subject.verification.curriculum)} ·
              regulation:{" "}
              {verificationLabel(subject.verification.regulation)}
            </p>
            <div className="mt-4 border-t border-border pt-3">
              <h4 className="text-xs font-semibold text-brand-navy">Sources</h4>
              {subject.sources.length > 0 ? (
                <ul className="mt-2 space-y-2">
                  {subject.sources.map((source) => (
                    <li key={source.id} className="text-sm text-muted">
                      {source.url ? (
                        <a
                          href={source.url}
                          rel="noreferrer"
                          className="rounded-sm text-brand-indigo underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
                        >
                          {source.name}
                        </a>
                      ) : (
                        source.name
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm leading-6 text-muted">
                  No source is attached to this catalogue record.
                </p>
              )}
            </div>
          </details>
        </CardContent>
      </Card>
    </li>
  );
}

function ResourceError({ label }: { label: string }) {
  return (
    <p role="alert" className="mt-4 text-sm text-danger">
      {label} could not be loaded. Please try again.
    </p>
  );
}

function EmptyState({ children }: { children: ReactNode }) {
  return (
    <div
      role="status"
      className="mt-5 rounded-[var(--radius-card)] border border-border bg-surface-muted p-4 sm:p-5"
    >
      <p className="text-sm leading-6 text-muted">{children}</p>
    </div>
  );
}

export function SubjectCatalogue() {
  const [regulationId, setRegulationId] = useState("");
  const [programmeId, setProgrammeId] = useState("");
  const [branchId, setBranchId] = useState("");
  const [curriculumId, setCurriculumId] = useState("");
  const [semester, setSemester] = useState("");
  const [query, setQuery] = useState("");

  const regulations = useCatalogueResource<CatalogueRegulation>(
    "/api/v1/regulations",
  );
  const programmes = useCatalogueResource<CatalogueProgramme>(
    regulationId
      ? `/api/v1/programmes?${new URLSearchParams({ regulationId })}`
      : null,
  );
  const branches = useCatalogueResource<CatalogueBranch>(
    regulationId && programmeId
      ? `/api/v1/branches?${new URLSearchParams({ regulationId, programmeId })}`
      : null,
  );
  const selectedBranch = branches.data.find(({ id }) => id === branchId);
  const selectedRevision = selectedBranch?.revisions.find(
    ({ id }) => id === curriculumId,
  );
  const semesters = useCatalogueResource<CatalogueSemester>(
    regulationId && programmeId && branchId && curriculumId
      ? `/api/v1/semesters?${new URLSearchParams({ regulationId, programmeId, branchId, curriculumId })}`
      : null,
  );
  const subjects = useCatalogueResource<CatalogueSubject>(
    regulationId && programmeId && branchId && curriculumId && semester
      ? `/api/v1/subjects?${new URLSearchParams({ regulationId, programmeId, branchId, curriculumId, semester })}`
      : null,
  );
  const filteredSubjects = useMemo(
    () =>
      filterAcademicSubjects(subjects.data, {
        query,
        semester: semester ? Number(semester) : null,
      }),
    [query, semester, subjects.data],
  );
  const hasSelection = Boolean(
    regulationId && programmeId && branchId && curriculumId && semester,
  );
  const resourceError =
    regulations.error ||
    (Boolean(regulationId) && programmes.error) ||
    (Boolean(programmeId) && branches.error) ||
    (Boolean(curriculumId) && semesters.error) ||
    (hasSelection && subjects.error);

  return (
    <div className="space-y-6 sm:space-y-8">
      <PageHeader
        title="Subjects"
        description="Browse published catalogue records by regulation, programme, branch, curriculum revision, and semester."
        actions={
          <Badge variant="info">
            {subjects.data.length} catalogue records
          </Badge>
        }
      />
      <section aria-labelledby="catalogue-selection-title">
        <Card>
          <CardContent className="p-4 sm:p-5">
            <h2
              id="catalogue-selection-title"
              className="mb-4 text-lg font-semibold text-brand-navy"
            >
              Academic catalogue
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <CatalogueSelect
                id="regulation-filter"
                label="Regulation"
                value={regulationId}
                options={regulations.data}
                loading={regulations.loading}
                disabled={false}
                optionLabel={(item) =>
                  `${item.name} (${item.code}) · ${verificationLabel(item.verificationStatus)}`
                }
                onChange={(value) => {
                  setRegulationId(value);
                  setProgrammeId("");
                  setBranchId("");
                  setCurriculumId("");
                  setSemester("");
                }}
              />
              <CatalogueSelect
                id="programme-filter"
                label="Programme"
                value={programmeId}
                options={programmes.data}
                loading={programmes.loading}
                disabled={!regulationId}
                optionLabel={(item) =>
                  `${item.name} (${item.code}) · ${verificationLabel(item.verificationStatus)}`
                }
                onChange={(value) => {
                  setProgrammeId(value);
                  setBranchId("");
                  setCurriculumId("");
                  setSemester("");
                }}
              />
              <CatalogueSelect
                id="branch-filter"
                label="Branch"
                value={branchId}
                options={branches.data}
                loading={branches.loading}
                disabled={!programmeId}
                optionLabel={(item) =>
                  `${item.name} (${item.code}) · ${verificationLabel(item.verificationStatus)}`
                }
                onChange={(value) => {
                  setBranchId(value);
                  setCurriculumId("");
                  setSemester("");
                }}
              />
              <div className="min-w-0">
                <label
                  htmlFor="curriculum-filter"
                  className="mb-1.5 block text-sm font-medium text-brand-navy"
                >
                  Curriculum revision
                </label>
                <select
                  id="curriculum-filter"
                  value={curriculumId}
                  onChange={(event) => {
                    setCurriculumId(event.target.value);
                    setSemester("");
                  }}
                  disabled={!branchId || branches.loading}
                  className="min-h-11 w-full rounded-[var(--radius-button)] border border-border bg-surface px-3 text-sm text-foreground disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
                >
                  <option value="">Select curriculum revision</option>
                  {selectedBranch?.revisions.map((revision) => (
                    <option key={revision.id} value={revision.id}>
                      Version {revision.version} ·{" "}
                      {verificationLabel(revision.verificationStatus)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="min-w-0">
                <label
                  htmlFor="semester-filter"
                  className="mb-1.5 block text-sm font-medium text-brand-navy"
                >
                  Semester
                </label>
                <select
                  id="semester-filter"
                  value={semester}
                  onChange={(event) => setSemester(event.target.value)}
                  disabled={!curriculumId || semesters.loading}
                  className="min-h-11 w-full rounded-[var(--radius-button)] border border-border bg-surface px-3 text-sm text-foreground disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
                >
                  <option value="">Select semester</option>
                  {semesters.data.map((item) => (
                    <option key={item.number} value={item.number}>
                      Semester {item.number} ·{" "}
                      {verificationLabel(item.verificationStatus)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            {resourceError ? (
              <ResourceError label="Catalogue data" />
            ) : null}
            {regulations.data.length === 0 &&
            !regulations.loading &&
            !regulations.error ? (
              <EmptyState>
                No published regulations are available in the database yet.
                No illustrative subjects are substituted for catalogue data.
              </EmptyState>
            ) : null}
            {regulationId &&
            programmes.data.length === 0 &&
            !programmes.loading &&
            !programmes.error ? (
              <EmptyState>
                No programmes are linked to a published curriculum under this
                regulation yet.
              </EmptyState>
            ) : null}
            {programmeId &&
            branches.data.length === 0 &&
            !branches.loading &&
            !branches.error ? (
              <EmptyState>
                No branches are linked to a published curriculum for this
                programme and regulation.
              </EmptyState>
            ) : null}
            {curriculumId &&
            semesters.data.length === 0 &&
            !semesters.loading &&
            !semesters.error ? (
              <EmptyState>
                This published curriculum has no semester entries.
              </EmptyState>
            ) : null}
          </CardContent>
        </Card>
      </section>

      <section aria-labelledby="subject-results-title">
        <Card>
          <CardContent className="p-4 sm:p-5">
            <div className="mb-4">
              <h2
                id="subject-results-title"
                className="text-lg font-semibold text-brand-navy"
              >
                Subject catalogue
              </h2>
              <p className="mt-1 text-sm leading-6 text-muted">
                Search published records by subject title or code. Verification
                status and available sources are shown for each record.
              </p>
            </div>
            {hasSelection ? (
              <>
                <label
                  htmlFor="subject-search"
                  className="mb-1.5 block text-sm font-medium text-brand-navy"
                >
                  Search subjects
                </label>
                <input
                  id="subject-search"
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Title or code"
                  className="min-h-11 w-full rounded-[var(--radius-button)] border border-border bg-surface px-3 text-sm text-foreground placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] sm:max-w-lg"
                />
              </>
            ) : (
              <EmptyState>
                Select a regulation, programme, branch, curriculum revision,
                and semester to view subjects.
              </EmptyState>
            )}
            {subjects.loading ? (
              <p role="status" className="mt-5 text-sm text-muted">
                Loading subjects…
              </p>
            ) : null}
            {hasSelection && subjects.error ? (
              <ResourceError label="Subjects" />
            ) : null}
            {hasSelection &&
            !subjects.loading &&
            !subjects.error &&
            subjects.data.length === 0 ? (
              <EmptyState>
                No published subject records are available for this curriculum
                revision and semester.
              </EmptyState>
            ) : null}
            {hasSelection &&
            !subjects.loading &&
            subjects.data.length > 0 &&
            filteredSubjects.length === 0 ? (
              <EmptyState>No subjects match this search.</EmptyState>
            ) : null}
            {filteredSubjects.length > 0 && hasSelection ? (
              <ul
                aria-label="Subject catalogue results"
                className="mt-5 grid gap-3 sm:grid-cols-2 sm:gap-4"
              >
                {filteredSubjects.map((subject) => (
                  <SubjectCard key={subject.id} subject={subject} />
                ))}
              </ul>
            ) : null}
            {selectedRevision ? (
              <p className="mt-4 text-xs text-muted">
                Revision verification:{" "}
                {verificationLabel(selectedRevision.verificationStatus)}
              </p>
            ) : null}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
