/**
 * Parser for the transcribed KTU 2024 CSE course catalogue.
 *
 * The source is a human transcription, so this parser is deliberately strict:
 * every row is classified, and any row it cannot classify is reported with its
 * original text instead of being dropped silently.
 *
 * Choice groups are only derived from facts the transcript states:
 * - a "PROGRAMME/OPEN/HMC ELECTIVE n — CODE (slot X; choose an approved listed
 *   course)" block is one elective slot with exactly one choice;
 * - rows annotated with the same catalogue annotation in the same semester form
 *   one group. A "[... HMC slot]" annotation is a slot (one course); other
 *   "option" annotations do not state a required count, so every listed course
 *   is an optional selection.
 */

const SEMESTER_HEADING = /^SEMESTER\s+(?:S)?([1-8])\b/iu;
const CHOICE_HEADING =
  /^(PROGRAMME ELECTIVE|OPEN ELECTIVE|HMC ELECTIVE|HUMANITIES ELECTIVE)\b/iu;
/** `CODE — Title` or `CODE1 / CODE2 / CODE3 — Title`. */
const COURSE_ROW =
  /^([A-Z][A-Z0-9]{1,9}(?:\s*\/\s*[A-Z][A-Z0-9]{1,9})*)\s+—\s+(.+)$/u;
const BRACKET = /\s*\[([^\]]*)\]\s*/gu;
const SLOT_CODE = /N$/u;
const GROUP_ANNOTATION = /common-slot|registration option|hmc slot/iu;
const HMC_SLOT_ANNOTATION = /hmc slot/iu;

export const FIXED = "fixed";
export const COMMON_SLOT = "common-slot";
export const ELECTIVE_SLOT = "elective-slot";
export const ELECTIVE_OPTION = "elective-option";
export const PROJECT = "project";
export const SEMINAR = "seminar";
export const VARIABLE_ACTIVITY = "variable-activity";

/**
 * Categories that describe a concrete course with its own code. All of them are
 * stored as catalogue subjects; only a student's selection makes a choice
 * subject part of their attendance list.
 */
export const SEEDED_CATEGORIES = new Set([
  FIXED,
  COMMON_SLOT,
  ELECTIVE_OPTION,
  PROJECT,
  SEMINAR,
]);

export const CATALOGUE_SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8];

function splitCodes(value) {
  return value
    .split(/\s*\/\s*/u)
    .map((code) => code.trim())
    .filter(Boolean);
}

function classify({ codes, title, annotations }) {
  const annotationText = annotations.join(" ");
  const haystack = `${title} ${annotationText}`;

  if (codes.length === 1 && codes[0] === "VAC") return VARIABLE_ACTIVITY;
  if (
    /curriculum activity|variable course|industrial visit|industrial training/iu.test(
      haystack,
    )
  ) {
    return VARIABLE_ACTIVITY;
  }
  // Slot placeholders are identified by their slot code (…N) or by a
  // "(PE-1 slot)" style title. The annotation "common-slot" must not match.
  if (codes.some((code) => SLOT_CODE.test(code)) || /\bslot\b/iu.test(title)) {
    return ELECTIVE_SLOT;
  }
  if (/seminar/iu.test(title)) return SEMINAR;
  if (/project|internship/iu.test(title)) return PROJECT;
  if (/common-slot|registration option|hmc slot/iu.test(annotationText)) {
    return COMMON_SLOT;
  }
  return FIXED;
}

/**
 * @param {string} text
 */
export function parseCatalogue(text) {
  /** @type {any[]} */
  const rows = [];
  /** @type {any[]} */
  const choices = [];
  /** @type {any[]} */
  const unparsed = [];
  const seen = new Set();
  let semester = null;
  let choiceGroup = null;

  for (const rawLine of text.replace(/^\uFEFF/u, "").split(/\r?\n/u)) {
    const line = rawLine.trim();
    if (!line) continue;

    const semesterMatch = line.match(SEMESTER_HEADING);
    if (semesterMatch) {
      semester = Number(semesterMatch[1]);
      choiceGroup = null;
      continue;
    }

    if (/^=+/u.test(line)) continue;
    if (semester === null) continue;

    if (CHOICE_HEADING.test(line)) {
      choiceGroup = line;
      continue;
    }

    // Structural lines such as "END OF CSE COURSE CATALOGUE" are not rows.
    if (!/[a-z]/u.test(line)) continue;

    const course = line.match(COURSE_ROW);

    if (!course) {
      if (choiceGroup && /[A-Za-z]/u.test(line)) {
        choices.push({
          semester,
          group: choiceGroup,
          codes: [],
          name: line,
          source: line,
        });
        continue;
      }
      unparsed.push({
        semester,
        line,
        reason: "row does not match any supported catalogue pattern",
      });
      continue;
    }

    const codes = splitCodes(course[1]);
    const annotations = [...course[2].matchAll(BRACKET)].map((match) =>
      match[1].trim(),
    );
    const title = course[2]
      .replace(BRACKET, " ")
      .replace(/\s+/gu, " ")
      .trim();

    if (codes.length === 0) {
      unparsed.push({
        semester,
        line,
        reason: "row has no course code",
      });
      continue;
    }

    const category = choiceGroup ? ELECTIVE_OPTION : classify({ codes, title, annotations });
    const code = codes.join(" / ");
    const key = `${semester}::${code}`;
    if (seen.has(key)) {
      unparsed.push({
        semester,
        line,
        reason: "duplicate of an earlier row in the same semester",
      });
      continue;
    }
    seen.add(key);

    if (choiceGroup) {
      choices.push({
        semester,
        group: choiceGroup,
        codes,
        name: title,
        source: line,
      });
    }

    rows.push({
      semester,
      codes,
      code,
      name: title,
      category,
      annotations,
      choiceGroup,
      provisional: category === ELECTIVE_OPTION || category === COMMON_SLOT,
      seeded: SEEDED_CATEGORIES.has(category),
      source: line,
    });
  }

  return { rows, choices, unparsed };
}

function slugify(value) {
  return value
    .toUpperCase()
    .replace(/[^A-Z0-9]+/gu, "-")
    .replace(/^-+|-+$/gu, "");
}

function parseChoiceHeading(heading) {
  const label = heading.match(CHOICE_HEADING)?.[1]?.toUpperCase() ?? "";
  const number = heading.match(/\b(\d)\b/u)?.[1] ?? null;
  const code = heading.match(/—\s*([^()]+?)\s*(?:\(|$)/u)?.[1]?.trim() ?? null;
  const slot = heading.match(/\(slot\s+([^;)]+)/iu)?.[1]?.trim() ?? null;
  const labelText =
    label === "PROGRAMME ELECTIVE"
      ? "Programme Elective"
      : label === "OPEN ELECTIVE"
        ? "Open Elective"
        : label === "HMC ELECTIVE"
          ? "HMC Elective"
          : "Humanities Elective";

  return {
    name: number ? `${labelText} ${number}` : labelText,
    code: code ? code.replace(/\s*\/\s*/gu, " / ") : null,
    slot,
  };
}

/**
 * Builds the selectable choice groups and the group entries the catalogue
 * describes but cannot make selectable (options without course codes).
 */
export function buildChoiceGroups(rows, choices) {
  /** @type {any[]} */
  const groups = [];
  /** @type {any[]} */
  const unresolved = [];

  // 1. Annotation groups: the transcript only names a slot/option, not a count.
  const annotationGroups = new Map();
  for (const row of rows) {
    for (const annotation of row.annotations) {
      if (!GROUP_ANNOTATION.test(annotation)) continue;
      const key = `${row.semester}::${annotation}`;
      const entry = annotationGroups.get(key) ?? {
        semester: row.semester,
        annotation,
        rows: [],
      };
      entry.rows.push(row);
      annotationGroups.set(key, entry);
    }
  }

  for (const entry of annotationGroups.values()) {
    const isSlot = HMC_SLOT_ANNOTATION.test(entry.annotation);
    const options = entry.rows
      .filter((row) => row.seeded)
      .map((row) => ({ code: row.code, name: row.name }));

    if (options.length === 0) {
      unresolved.push({
        semester: entry.semester,
        code: slugify(entry.annotation),
        name: entry.annotation,
        kind: "OPTIONAL",
        reason: "the catalogue annotation has no course code to select",
      });
      continue;
    }

    groups.push({
      semester: entry.semester,
      code: slugify(entry.annotation),
      name: entry.annotation,
      kind: isSlot ? "COMMON_SLOT" : "OPTIONAL",
      slot: isSlot
        ? entry.annotation.replace(/\s*HMC slot\s*$/iu, "").trim() || null
        : null,
      minimumSelections: isSlot ? 1 : 0,
      maximumSelections: isSlot ? 1 : options.length,
      options,
      source: entry.annotation,
    });
  }

  // 2. Headed elective blocks: "choose an approved listed course".
  const choiceBlocks = new Map();
  for (const choice of choices) {
    const key = `${choice.semester}::${choice.group}`;
    const entry = choiceBlocks.get(key) ?? {
      semester: choice.semester,
      heading: choice.group,
      options: [],
    };
    entry.options.push(choice);
    choiceBlocks.set(key, entry);
  }

  for (const entry of choiceBlocks.values()) {
    const declared = parseChoiceHeading(entry.heading);
    const coded = entry.options.filter((option) => option.codes.length > 0);

    if (coded.length !== entry.options.length) {
      unresolved.push({
        semester: entry.semester,
        code: slugify(declared.name),
        name: declared.name,
        kind: "OPTIONAL",
        reason:
          "the catalogue lists course areas without course codes, so they cannot be selected as subjects",
      });
      continue;
    }

    groups.push({
      semester: entry.semester,
      code: declared.code ?? slugify(entry.heading),
      name: declared.name,
      kind: "ELECTIVE",
      slot: declared.slot,
      minimumSelections: 1,
      maximumSelections: 1,
      options: coded.map((option) => ({
        code: option.codes.join(" / "),
        name: option.name,
      })),
      source: entry.heading,
    });
  }

  return { groups, unresolved };
}

/**
 * Builds the catalogue report: what is tracked, which choices a student must
 * make, and what could not be read.
 */
export function buildCatalogueReport(text) {
  const { rows, choices, unparsed } = parseCatalogue(text);
  const { groups, unresolved: unresolvedGroups } = buildChoiceGroups(
    rows,
    choices,
  );

  const semesters = CATALOGUE_SEMESTERS.map((semester) => {
    const semesterRows = rows.filter((row) => row.semester === semester);
    return {
      semester,
      seeded: semesterRows
        .filter((row) => row.seeded)
        .map((row) => ({
          code: row.code,
          name: row.name,
          category: row.category,
        })),
      choiceGroups: groups.filter((group) => group.semester === semester),
      unresolvedChoices: choices.filter(
        (choice) => choice.semester === semester,
      ),
      unresolvedChoiceGroups: unresolvedGroups.filter(
        (group) => group.semester === semester,
      ),
      unparsed: unparsed.filter((entry) => entry.semester === semester),
    };
  });

  const seeded = rows.filter((row) => row.seeded);
  const byCategory = {};
  for (const row of rows) {
    byCategory[row.category] = (byCategory[row.category] ?? 0) + 1;
  }

  return {
    totalSeeded: seeded.length,
    totalRows: rows.length,
    totalChoices: choices.length,
    totalChoiceGroups: groups.length,
    totalUnresolvedChoiceGroups: unresolvedGroups.length,
    totalUnparsed: unparsed.length,
    byCategory,
    seededBySemester: Object.fromEntries(
      semesters.map(({ semester, seeded: entries }) => [
        `S${semester}`,
        entries.length,
      ]),
    ),
    semesters,
  };
}
