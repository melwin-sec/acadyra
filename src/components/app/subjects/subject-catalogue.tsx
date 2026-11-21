"use client";

import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
} from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { filterAcademicSubjects } from "@/lib/academic/catalogue";
import type {
  AcademicCatalogue,
  AcademicContext,
  AcademicFact,
  AcademicSubject,
  AcademicVerificationStatus,
} from "@/lib/academic/model";

const verificationLabel: Record<AcademicVerificationStatus, string> = {
  verified: "Verified",
  unverified: "Unverified",
  illustrative: "Illustrative",
  unavailable: "Unavailable",
};

const verificationVariant: Record<
  AcademicVerificationStatus,
  "neutral" | "success" | "warning"
> = {
  verified: "success",
  unverified: "warning",
  illustrative: "neutral",
  unavailable: "neutral",
};

function ContextValue({
  label,
  fact,
}: {
  label: string;
  fact: AcademicFact<string>;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-muted">{label}</dt>
      <dd className="mt-1 break-words text-sm font-medium text-brand-navy">
        {fact.value ?? "Not provided"}
      </dd>
    </div>
  );
}

function AcademicContextSummary({ context }: { context: AcademicContext }) {
  return (
    <section aria-labelledby="academic-context-title">
      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
          <div>
            <h2
              id="academic-context-title"
              className="text-lg font-semibold text-brand-navy"
            >
              Academic context
            </h2>
            <p className="mt-1 text-sm text-muted">
              Context carried from the dashboard demonstration.
            </p>
          </div>
          <Badge variant="neutral">Illustrative · not a saved profile</Badge>
        </CardHeader>
        <CardContent className="p-4 sm:p-5">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-4">
            <ContextValue label="Scheme" fact={context.scheme} />
            <ContextValue label="Programme" fact={context.programme} />
            <ContextValue label="Branch" fact={context.branch} />
            <ContextValue label="Semester" fact={context.semester} />
          </dl>
        </CardContent>
      </Card>
    </section>
  );
}

function AcademicFactDetail({
  label,
  fact,
}: {
  label: string;
  fact: AcademicFact<string | number>;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-muted">{label}</dt>
      <dd className="mt-1 break-words text-sm text-brand-navy">
        {fact.value ?? "Not provided"}
        <span className="mt-1 block">
          <Badge variant={verificationVariant[fact.verificationStatus]}>
            {verificationLabel[fact.verificationStatus]}
          </Badge>
        </span>
      </dd>
    </div>
  );
}

function SubjectCard({
  subject,
  catalogue,
}: {
  subject: AcademicSubject;
  catalogue: AcademicCatalogue;
}) {
  const subjectSourceIds = new Set([
    ...subject.sourceIds,
    ...subject.code.sourceIds,
    ...subject.title.sourceIds,
    ...subject.credits.sourceIds,
    ...subject.category.sourceIds,
    ...subject.effectivePeriod.sourceIds,
  ]);
  const sources = catalogue.sources.filter((source) =>
    subjectSourceIds.has(source.id),
  );

  return (
    <li>
      <Card className="h-full">
        <CardContent className="p-4 sm:p-5">
          <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="break-words font-semibold text-brand-navy">
                {subject.title.value ?? "Subject title unavailable"}
              </h3>
              <p className="mt-1 break-all font-mono text-xs text-muted">
                {subject.code.value ?? "Subject code unavailable"}
              </p>
            </div>
            <Badge variant={verificationVariant[subject.verificationStatus]}>
              {verificationLabel[subject.verificationStatus]}
            </Badge>
          </div>
          <details className="mt-4 border-t border-border pt-3">
            <summary className="min-h-11 cursor-pointer rounded-sm py-2 text-sm font-medium text-brand-indigo focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]">
              Subject details and sources
            </summary>
            <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-4">
              <AcademicFactDetail label="Credits" fact={subject.credits} />
              <AcademicFactDetail label="Category" fact={subject.category} />
              <AcademicFactDetail
                label="Effective period"
                fact={subject.effectivePeriod}
              />
            </dl>
            <div className="mt-4 border-t border-border pt-3">
              <h4 className="text-xs font-semibold text-brand-navy">
                Sources
              </h4>
              {sources.length > 0 ? (
                <ul className="mt-2 space-y-2">
                  {sources.map((source) => (
                    <li key={source.id} className="text-sm text-muted">
                      {source.url ? (
                        <a
                          href={source.url}
                          className="rounded-sm text-brand-indigo underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
                        >
                          {source.title}
                        </a>
                      ) : (
                        source.title
                      )}
                      {source.publisher ? ` · ${source.publisher}` : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm leading-6 text-muted">
                  No source is attached to this record.
                </p>
              )}
            </div>
          </details>
        </CardContent>
      </Card>
    </li>
  );
}

export function SubjectCatalogue({
  catalogue,
  context,
}: {
  catalogue: AcademicCatalogue;
  context: AcademicContext;
}) {
  const [query, setQuery] = useState("");
  const [semesterId, setSemesterId] = useState("all");
  const [category, setCategory] = useState("all");

  const semesterOptions = catalogue.semesters.filter(
    (semester) =>
      semester.title.value !== null &&
      semester.title.verificationStatus !== "unavailable",
  );
  const categoryOptions = Array.from(
    new Set(
      catalogue.subjects.flatMap((subject) =>
      subject.category.value === null ||
      subject.category.verificationStatus === "unavailable"
        ? []
        : [subject.category.value],
      ),
    ),
  ).sort();
  const filteredSubjects = useMemo(() => {
    return filterAcademicSubjects(catalogue.subjects, {
      query,
      semesterId,
      category,
    });
  }, [catalogue.subjects, category, query, semesterId]);
  const catalogueUnavailable = catalogue.availability === "unavailable";

  return (
    <div className="space-y-6 sm:space-y-8">
      <PageHeader
        title="Subjects"
        description="Explore subject records associated with an academic scheme, programme, and semester."
        actions={
          <Badge variant={catalogueUnavailable ? "neutral" : "info"}>
            {catalogueUnavailable
              ? "Catalogue unavailable"
              : `${catalogue.subjects.length} catalogue records`}
          </Badge>
        }
      />
      <AcademicContextSummary context={context} />
      <section aria-labelledby="subject-catalogue-title">
        <Card>
          <CardContent className="p-4 sm:p-5">
            <div className="mb-4">
              <h2
                id="subject-catalogue-title"
                className="text-lg font-semibold text-brand-navy"
              >
                Subject catalogue
              </h2>
              <p
                id="subject-search-help"
                className="mt-1 text-sm leading-6 text-muted"
              >
                Search available records by subject title or code. Filters
                appear when sourced catalogue data supports them.
              </p>
            </div>
            <div
              className={`grid gap-3 ${
                semesterOptions.length > 0 || categoryOptions.length > 0
                  ? "sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(12rem,0.5fr)_minmax(12rem,0.5fr)]"
                  : ""
              }`}
            >
              <div className="min-w-0">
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
                  aria-describedby="subject-search-help"
                  placeholder="Title or code"
                  className="min-h-11 w-full rounded-[var(--radius-button)] border border-border bg-surface px-3 text-sm text-foreground placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
                />
              </div>
              {semesterOptions.length > 0 ? (
                <div className="min-w-0">
                  <label
                    htmlFor="semester-filter"
                    className="mb-1.5 block text-sm font-medium text-brand-navy"
                  >
                    Semester
                  </label>
                  <select
                    id="semester-filter"
                    value={semesterId}
                    onChange={(event) => setSemesterId(event.target.value)}
                    className="min-h-11 w-full rounded-[var(--radius-button)] border border-border bg-surface px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
                  >
                    <option value="all">All semesters</option>
                    {semesterOptions.map((semester) => (
                      <option key={semester.id} value={semester.id}>
                        {semester.title.value}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}
              {categoryOptions.length > 0 ? (
                <div className="min-w-0">
                  <label
                    htmlFor="category-filter"
                    className="mb-1.5 block text-sm font-medium text-brand-navy"
                  >
                    Category
                  </label>
                  <select
                    id="category-filter"
                    value={category}
                    onChange={(event) => setCategory(event.target.value)}
                    className="min-h-11 w-full rounded-[var(--radius-button)] border border-border bg-surface px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
                  >
                    <option value="all">All categories</option>
                    {categoryOptions.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}
            </div>
            {catalogueUnavailable ? (
              <div
                role="status"
                className="mt-5 rounded-[var(--radius-card)] border border-border bg-surface-muted p-4 sm:p-5"
              >
                <h3 className="font-semibold text-brand-navy">
                  No sourced subject catalogue is available yet
                </h3>
                <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">
                  No catalogue source records were found in this workspace.
                  Subject names, codes, categories, and credits are not
                  fabricated; a verified subject count is therefore
                  unavailable. Search cannot return results until sourced
                  catalogue entries are added.
                </p>
              </div>
            ) : filteredSubjects.length > 0 ? (
              <ul
                aria-label="Subject catalogue results"
                className="mt-5 grid gap-3 sm:grid-cols-2 sm:gap-4"
              >
                {filteredSubjects.map((subject) => (
                  <SubjectCard
                    key={subject.id}
                    subject={subject}
                    catalogue={catalogue}
                  />
                ))}
              </ul>
            ) : (
              <div
                role="status"
                aria-live="polite"
                className="mt-5 rounded-[var(--radius-card)] border border-border bg-surface-muted p-4 sm:p-5"
              >
                <h3 className="font-semibold text-brand-navy">
                  No subjects match these filters
                </h3>
                <p className="mt-2 text-sm leading-6 text-muted">
                  Try another title or code, or reset the semester and category
                  filters.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setSemesterId("all");
                    setCategory("all");
                  }}
                  className="mt-3 inline-flex min-h-11 items-center rounded-[var(--radius-button)] border border-border bg-surface px-4 py-2 text-sm font-medium text-brand-navy transition-colors hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] motion-reduce:transition-none"
                >
                  Reset filters
                </button>
              </div>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
