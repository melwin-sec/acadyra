import type { SelectionGroup, SelectionOption } from "./selection-rules";

/**
 * Fail-closed classification of a semester's catalogue.
 *
 * "Fixed" is only ever derived from a fully validated published catalogue: a
 * subject is fixed when it is not an option of any valid published choice
 * group. If the choice data is missing, incomplete or inconsistent (an
 * unpublished group, an option pointing at the wrong semester, a provisional
 * subject that belongs to no group), classification fails instead of silently
 * treating those subjects as compulsory.
 */

export class CatalogueIncompleteError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CatalogueIncompleteError";
  }
}

export interface CatalogueSubject {
  id: string;
  code: string;
  name: string;
  provisional: boolean;
}

export interface CatalogueGroupOption {
  subjectId: string | null;
  sourceCode: string | null;
}

export interface CatalogueGroup {
  id: string;
  code: string | null;
  name: string;
  kind: SelectionGroup["kind"];
  semester: number;
  minimumSelections: number;
  maximumSelections: number;
  options: CatalogueGroupOption[];
}

export type ClassificationResult =
  | {
      ok: true;
      fixedSubjects: SelectionOption[];
      groups: SelectionGroup[];
      /** Catalogue issues that did not block classification but must be shown. */
      warnings: string[];
    }
  | { ok: false; message: string };

function label(group: CatalogueGroup): string {
  return group.code ? `${group.name} (${group.code})` : group.name;
}

export function classifySemesterSubjects({
  semester,
  subjects,
  groups,
}: {
  semester: number;
  subjects: readonly CatalogueSubject[];
  groups: readonly CatalogueGroup[];
}): ClassificationResult {
  const subjectsById = new Map(subjects.map((subject) => [subject.id, subject]));
  const membership = new Map<string, string>();
  const resolvedGroups: SelectionGroup[] = [];

  for (const group of groups) {
    if (group.semester !== semester) {
      return {
        ok: false,
        message: `Choice group ${label(group)} does not belong to semester ${semester}.`,
      };
    }
    if (
      !Number.isInteger(group.minimumSelections) ||
      !Number.isInteger(group.maximumSelections) ||
      group.minimumSelections < 0 ||
      group.maximumSelections < group.minimumSelections
    ) {
      return {
        ok: false,
        message: `Choice group ${label(group)} has invalid selection limits.`,
      };
    }

    if (group.options.length === 0) {
      // A declared catalogue gap (for example the S7 HMC areas) may exist, but
      // only as an explicitly empty 0/0 group.
      if (group.minimumSelections !== 0 || group.maximumSelections !== 0) {
        return {
          ok: false,
          message: `Choice group ${label(group)} has no options but requires a selection.`,
        };
      }
      resolvedGroups.push({
        id: group.id,
        code: group.code,
        name: group.name,
        kind: group.kind,
        semester: group.semester,
        minimumSelections: 0,
        maximumSelections: 0,
        options: [],
        unresolved: true,
      });
      continue;
    }

    if (group.maximumSelections > group.options.length) {
      return {
        ok: false,
        message: `Choice group ${label(group)} allows ${group.maximumSelections} selections but lists ${group.options.length} options.`,
      };
    }

    const seen = new Set<string>();
    const options: SelectionOption[] = [];

    for (const option of group.options) {
      if (!option.subjectId) {
        return {
          ok: false,
          message: `Choice group ${label(group)} has an option without a catalogue subject.`,
        };
      }
      const subject = subjectsById.get(option.subjectId);
      if (!subject) {
        return {
          ok: false,
          message: `Choice group ${label(group)} lists a subject that is not part of CSE semester ${semester}.`,
        };
      }
      if (seen.has(subject.id)) {
        return {
          ok: false,
          message: `Subject ${subject.code} is listed twice in ${label(group)}.`,
        };
      }
      seen.add(subject.id);

      const owner = membership.get(subject.id);
      if (owner && owner !== group.id) {
        return {
          ok: false,
          message: `Subject ${subject.code} belongs to more than one choice group in semester ${semester}.`,
        };
      }
      membership.set(subject.id, group.id);

      options.push({
        subjectId: subject.id,
        code: option.sourceCode ?? subject.code,
        name: subject.name,
        provisional: subject.provisional,
      });
    }

    resolvedGroups.push({
      id: group.id,
      code: group.code,
      name: group.name,
      kind: group.kind,
      semester: group.semester,
      minimumSelections: group.minimumSelections,
      maximumSelections: group.maximumSelections,
      options: options.sort((left, right) => left.code.localeCompare(right.code)),
    });
  }

  // A subject the catalogue marks as a choice must never become compulsory.
  // If the whole choice data is missing the semester is broken and onboarding
  // is blocked; an individual leftover subject (an option the catalogue no
  // longer offers) is excluded and reported instead of being auto-enrolled.
  const uncovered = subjects.filter(
    (subject) => subject.provisional && !membership.has(subject.id),
  );
  if (uncovered.length > 0) {
    const codes = uncovered
      .slice(0, 3)
      .map((subject) => subject.code)
      .join(", ");
    const detail = `${codes}${uncovered.length > 3 ? ", …" : ""}`;

    if (groups.length === 0) {
      return {
        ok: false,
        message: `The published CSE semester ${semester} catalogue is incomplete: it has no choice groups, but ${detail} are choice subjects. Refusing to treat them as compulsory.`,
      };
    }

    const warnings = [
      `${detail} ${uncovered.length === 1 ? "is" : "are"} no longer listed in a published choice group for semester ${semester}, so ${uncovered.length === 1 ? "it is" : "they are"} not enrolled or selectable.`,
    ];
    return {
      ok: true,
      fixedSubjects: subjects
        .filter(
          (subject) => !membership.has(subject.id) && !subject.provisional,
        )
        .map((subject) => ({
          subjectId: subject.id,
          code: subject.code,
          name: subject.name,
          provisional: subject.provisional,
        }))
        .sort((left, right) => left.code.localeCompare(right.code)),
      groups: resolvedGroups.sort((left, right) =>
        (left.code ?? left.name).localeCompare(right.code ?? right.name),
      ),
      warnings,
    };
  }

  return {
    ok: true,
    fixedSubjects: subjects
      .filter((subject) => !membership.has(subject.id))
      .map((subject) => ({
        subjectId: subject.id,
        code: subject.code,
        name: subject.name,
        provisional: subject.provisional,
      }))
      .sort((left, right) => left.code.localeCompare(right.code)),
    groups: resolvedGroups.sort((left, right) =>
      (left.code ?? left.name).localeCompare(right.code ?? right.name),
    ),
    warnings: [],
  };
}
