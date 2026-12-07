/**
 * Pure planning helpers for publishing the CSE catalogue revision.
 *
 * The database protects published curricula and their children with triggers:
 * - a curriculum may not be INSERTed as PUBLISHED;
 * - a PUBLISHED curriculum, its choice groups and its choice options are
 *   immutable (no UPDATE, no DELETE);
 * - only a DRAFT -> PUBLISHED transition on the curriculum is allowed.
 *
 * Therefore the seed must always write into a DRAFT revision and publish it as
 * the last statement of the transaction, and a changed catalogue needs a new
 * revision instead of edits to the published one.
 */

const GROUP_FIELDS = [
  "name",
  "kind",
  "slot",
  "minimumSelections",
  "maximumSelections",
];

function normaliseGroup(group) {
  return {
    semester: group.semester,
    code: group.code,
    name: group.name,
    kind: group.kind,
    slot: group.slot ?? null,
    minimumSelections: group.minimumSelections,
    maximumSelections: group.maximumSelections,
    optionCodes: [...new Set(group.optionCodes ?? [])].sort(),
  };
}

function sortGroups(groups) {
  return [...groups]
    .map(normaliseGroup)
    .sort((left, right) =>
      `${left.semester}:${left.code}`.localeCompare(
        `${right.semester}:${right.code}`,
      ),
    );
}

/** Groups the parser report describes, including unresolved (gap) groups. */
export function buildDesiredGroups(report) {
  const groups = [];
  for (const entry of report.semesters) {
    for (const group of entry.choiceGroups) {
      groups.push({
        semester: entry.semester,
        code: group.code,
        name: group.name,
        kind: group.kind,
        slot: group.slot ?? null,
        minimumSelections: group.minimumSelections,
        maximumSelections: group.maximumSelections,
        optionCodes: group.options.map((option) => option.code),
      });
    }
    for (const gap of entry.unresolvedChoiceGroups) {
      // An unresolved group is persisted with no options and a 0/0 rule so it
      // is visible in the app but can never be selected.
      groups.push({
        semester: entry.semester,
        code: gap.code,
        name: `${gap.name} (unresolved catalogue slot)`,
        kind: gap.kind ?? "OPTIONAL",
        slot: null,
        minimumSelections: 0,
        maximumSelections: 0,
        optionCodes: [],
      });
    }
  }
  return sortGroups(groups);
}

/** Groups of a stored curriculum revision, in the same normalised shape. */
export function buildRevisionGroups(curriculum) {
  if (!curriculum) return [];
  return sortGroups(
    curriculum.groups.map((group) => ({
      semester: group.semester,
      code: group.code,
      name: group.name,
      kind: group.kind,
      slot: group.slot,
      minimumSelections: group.minimumSelections,
      maximumSelections: group.maximumSelections,
      optionCodes: group.options
        .map((option) => option.subject?.code)
        .filter((code) => typeof code === "string"),
    })),
  );
}

export function catalogueFingerprint(groups) {
  return JSON.stringify(sortGroups(groups));
}

export function cataloguesMatch(existingGroups, desiredGroups) {
  return (
    catalogueFingerprint(existingGroups) === catalogueFingerprint(desiredGroups)
  );
}

/**
 * Reports what changes a reconciliation would make. Used for the dry-run
 * output and for deciding whether a revision is needed at all.
 */
export function diffCatalogue(existingGroups, desiredGroups) {
  const existing = new Map(
    sortGroups(existingGroups).map((group) => [
      `${group.semester}:${group.code}`,
      group,
    ]),
  );
  const desired = new Map(
    sortGroups(desiredGroups).map((group) => [
      `${group.semester}:${group.code}`,
      group,
    ]),
  );

  const addedGroups = [];
  const updatedGroups = [];
  const removedGroups = [];
  const addedOptions = [];
  const removedOptions = [];
  let unchangedGroups = 0;
  let unchangedOptions = 0;

  for (const [key, group] of desired) {
    const current = existing.get(key);
    if (!current) {
      addedGroups.push({ semester: group.semester, code: group.code });
      for (const code of group.optionCodes) {
        addedOptions.push({
          semester: group.semester,
          group: group.code,
          code,
        });
      }
      continue;
    }

    const changedFields = GROUP_FIELDS.filter(
      (field) => current[field] !== group[field],
    );
    if (changedFields.length > 0) {
      updatedGroups.push({
        semester: group.semester,
        code: group.code,
        fields: changedFields,
      });
    } else {
      unchangedGroups += 1;
    }

    for (const code of group.optionCodes) {
      if (!current.optionCodes.includes(code)) {
        addedOptions.push({ semester: group.semester, group: group.code, code });
      } else {
        unchangedOptions += 1;
      }
    }
    for (const code of current.optionCodes) {
      if (!group.optionCodes.includes(code)) {
        removedOptions.push({
          semester: group.semester,
          group: group.code,
          code,
        });
      }
    }
  }

  for (const [key, group] of existing) {
    if (desired.has(key)) continue;
    removedGroups.push({ semester: group.semester, code: group.code });
    for (const code of group.optionCodes) {
      removedOptions.push({
        semester: group.semester,
        group: group.code,
        code,
      });
    }
  }

  return {
    changed:
      addedGroups.length > 0 ||
      updatedGroups.length > 0 ||
      removedGroups.length > 0 ||
      addedOptions.length > 0 ||
      removedOptions.length > 0,
    addedGroups,
    updatedGroups,
    removedGroups,
    addedOptions,
    removedOptions,
    unchangedGroups,
    unchangedOptions,
  };
}

export const PUBLICATION_ACTIONS = {
  unchanged: "unchanged",
  publishDraft: "publish-draft",
  reconcileDraft: "reconcile-draft",
  createRevision: "create-revision",
};

/**
 * Decides how to get from the stored revisions to the desired catalogue.
 *
 * `published` and `draft` are `{ version, groups }` (or null). A published
 * revision is never modified: if it differs, a new draft revision is written
 * and published.
 */
export function decidePublication({ published, draft, desiredGroups }) {
  const desired = sortGroups(desiredGroups);

  if (published && cataloguesMatch(published.groups, desired)) {
    return {
      action: PUBLICATION_ACTIONS.unchanged,
      version: published.version,
      publish: null,
      diff: diffCatalogue(published.groups, desired),
      nextVersion:
        Math.max(published.version, draft?.version ?? 0) + 1,
    };
  }

  if (draft) {
    const matches = cataloguesMatch(draft.groups, desired);
    return {
      action: matches
        ? PUBLICATION_ACTIONS.publishDraft
        : PUBLICATION_ACTIONS.reconcileDraft,
      version: draft.version,
      publish: draft.version,
      diff: diffCatalogue(draft.groups, desired),
      nextVersion: Math.max(published?.version ?? 0, draft.version) + 1,
    };
  }

  const version = (published?.version ?? 0) + 1;
  return {
    action: PUBLICATION_ACTIONS.createRevision,
    version,
    publish: version,
    // A new revision starts empty, but the report is more useful when it shows
    // the difference from the published revision it replaces.
    diff: diffCatalogue(published?.groups ?? [], desired),
    nextVersion: version + 1,
  };
}
