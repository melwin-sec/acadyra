/**
 * Pure selection rules for catalogue choice groups. Both the server actions and
 * the selection UI use these functions, so the browser can show the same
 * requirement text the server enforces.
 */

export type ChoiceGroupKind =
  | "COMMON_SLOT"
  | "ELECTIVE"
  | "PATHWAY"
  | "OPTIONAL";

export interface SelectionOption {
  subjectId: string;
  code: string;
  name: string;
  /** Marked by the catalogue as an option rather than a verified requirement. */
  provisional?: boolean;
}

export interface SelectionGroup {
  id: string;
  code: string | null;
  name: string;
  kind: ChoiceGroupKind;
  semester: number;
  minimumSelections: number;
  maximumSelections: number;
  options: SelectionOption[];
  /** A catalogue slot with no course codes yet; shown but not selectable. */
  unresolved?: boolean;
}

export type SelectionMap = Record<string, string[]>;

export type SelectionValidation =
  | { ok: true }
  | { ok: false; message: string; groupId?: string };

export function describeRequirement(group: SelectionGroup): string {
  if (group.unresolved) return "Catalogue details unresolved — not selectable";

  const total = group.options.length;

  if (group.minimumSelections === 1 && group.maximumSelections === 1) {
    return total === 1 ? "Choose 1" : `Choose 1 of ${total}`;
  }
  if (group.minimumSelections === 0 && group.maximumSelections >= total) {
    return "Optional — select the subjects you take";
  }
  if (group.minimumSelections === 0) {
    return `Optional — choose up to ${group.maximumSelections}`;
  }
  if (group.minimumSelections === group.maximumSelections) {
    return `Choose ${group.minimumSelections}`;
  }
  return `Choose ${group.minimumSelections}–${group.maximumSelections}`;
}

export function isGroupComplete(
  group: SelectionGroup,
  selectedCount: number,
): boolean {
  return (
    selectedCount >= group.minimumSelections &&
    selectedCount <= group.maximumSelections
  );
}

export function countSelections(group: SelectionGroup, selected: readonly string[]): number {
  const optionIds = new Set(group.options.map((option) => option.subjectId));
  return new Set(selected.filter((id) => optionIds.has(id))).size;
}

/** True when the current semester still needs a required choice before marking. */
export function isSelectionPending(
  groups: readonly SelectionGroup[],
  selected: SelectionMap,
): boolean {
  return groups.some(
    (group) =>
      !group.unresolved &&
      (selected[group.id]?.length ?? 0) < group.minimumSelections,
  );
}

/**
 * Validates a student's selections against the catalogue groups.
 * The server calls this before writing anything; the form uses the same rules
 * only to give immediate feedback.
 */
export function validateSelections(
  groups: readonly SelectionGroup[],
  selections: SelectionMap,
): SelectionValidation {
  const groupsById = new Map(groups.map((group) => [group.id, group]));

  for (const [groupId, subjectIds] of Object.entries(selections)) {
    const group = groupsById.get(groupId);
    if (!group) {
      return {
        ok: false,
        message: "That subject group does not belong to this semester.",
        groupId,
      };
    }
    if (!Array.isArray(subjectIds)) {
      return { ok: false, message: "The subject selection is invalid.", groupId };
    }

    const seen = new Set<string>();
    for (const subjectId of subjectIds) {
      if (typeof subjectId !== "string" || subjectId.length === 0) {
        return { ok: false, message: "The subject selection is invalid.", groupId };
      }
      if (seen.has(subjectId)) {
        return {
          ok: false,
          message: `You selected the same subject twice in ${group.name}.`,
          groupId,
        };
      }
      seen.add(subjectId);
      if (!group.options.some((option) => option.subjectId === subjectId)) {
        return {
          ok: false,
          message: `A selected subject is not an option of ${group.name}.`,
          groupId,
        };
      }
    }
  }

  for (const group of groups) {
    const selected = countSelections(group, selections[group.id] ?? []);

    if (selected < group.minimumSelections) {
      return {
        ok: false,
        message: `${group.name}: ${describeRequirement(group)}.`,
        groupId: group.id,
      };
    }
    if (selected > group.maximumSelections) {
      return {
        ok: false,
        message: `${group.name}: ${describeRequirement(group)}.`,
        groupId: group.id,
      };
    }
  }

  return { ok: true };
}

export interface EnrollmentRef {
  id: string;
  status: string;
  subjectId: string;
}

/**
 * Computes enrollment writes from a selection.
 *
 * Selections are treated as a union across groups, so one subject can never be
 * enrolled and withdrawn at the same time. Deselecting a subject withdraws
 * *every* active enrollment for it (a subject with a duplicate enrollment must
 * not stay markable); rows are never deleted, so attendance history survives.
 */
export function planEnrollmentWrites(
  groups: readonly SelectionGroup[],
  selections: SelectionMap,
  enrollments: readonly EnrollmentRef[],
): { activate: string[]; withdrawEnrollmentIds: string[] } {
  const desired = new Set<string>();
  for (const group of groups) {
    const optionIds = new Set(group.options.map((option) => option.subjectId));
    for (const subjectId of selections[group.id] ?? []) {
      if (optionIds.has(subjectId)) desired.add(subjectId);
    }
  }

  const activate = new Set<string>();
  const withdrawEnrollmentIds = new Set<string>();

  for (const group of groups) {
    for (const option of group.options) {
      const rows = enrollments.filter(
        (enrollment) => enrollment.subjectId === option.subjectId,
      );
      const activeRows = rows.filter((row) => row.status !== "WITHDRAWN");

      if (desired.has(option.subjectId)) {
        if (activeRows.length === 0) activate.add(option.subjectId);
        continue;
      }
      for (const row of activeRows) withdrawEnrollmentIds.add(row.id);
    }
  }

  return {
    activate: [...activate],
    withdrawEnrollmentIds: [...withdrawEnrollmentIds],
  };
}
