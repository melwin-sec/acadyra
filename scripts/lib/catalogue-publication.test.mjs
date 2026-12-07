import { describe, expect, it } from "vitest";
import {
  buildDesiredGroups,
  buildRevisionGroups,
  cataloguesMatch,
  decidePublication,
  diffCatalogue,
  PUBLICATION_ACTIONS,
} from "./catalogue-publication.mjs";

function group(overrides = {}) {
  return {
    semester: 4,
    code: "PECST41N",
    name: "Programme Elective 1",
    kind: "ELECTIVE",
    slot: "E",
    minimumSelections: 1,
    maximumSelections: 1,
    optionCodes: ["PECST411", "PECST412"],
    ...overrides,
  };
}

function report(overrides = {}) {
  return {
    semesters: [
      {
        semester: 4,
        choiceGroups: [
          {
            code: "PECST41N",
            name: "Programme Elective 1",
            kind: "ELECTIVE",
            slot: "E",
            minimumSelections: 1,
            maximumSelections: 1,
            options: [
              { code: "PECST411", name: "Software Engineering" },
              { code: "PECST412", name: "Pattern Recognition" },
            ],
          },
        ],
        unresolvedChoiceGroups: [],
      },
    ],
    ...overrides,
  };
}

function published(groups = [group()], version = 1) {
  return { version, status: "PUBLISHED", groups };
}

describe("desired catalogue groups", () => {
  it("includes unresolved catalogue slots as 0/0 groups", () => {
    const groups = buildDesiredGroups({
      semesters: [
        {
          semester: 7,
          choiceGroups: [],
          unresolvedChoiceGroups: [
            {
              code: "HMC-ELECTIVE",
              name: "HMC Elective",
              kind: "OPTIONAL",
              reason: "no codes",
            },
          ],
        },
      ],
    });

    expect(groups).toEqual([
      {
        semester: 7,
        code: "HMC-ELECTIVE",
        name: "HMC Elective (unresolved catalogue slot)",
        kind: "OPTIONAL",
        slot: null,
        minimumSelections: 0,
        maximumSelections: 0,
        optionCodes: [],
      },
    ]);
  });

  it("normalises a stored revision into the same shape", () => {
    const revision = {
      groups: [
        {
          semester: 4,
          code: "PECST41N",
          name: "Programme Elective 1",
          kind: "ELECTIVE",
          slot: "E",
          minimumSelections: 1,
          maximumSelections: 1,
          options: [
            { subject: { code: "PECST412" } },
            { subject: { code: "PECST411" } },
            { subject: null },
          ],
        },
      ],
    };

    expect(buildRevisionGroups(revision)).toEqual([group()]);
  });
});

describe("reconciliation diff", () => {
  it("reports no change for identical catalogues", () => {
    const diff = diffCatalogue([group()], buildDesiredGroups(report()));

    expect(diff.changed).toBe(false);
    expect(diff.unchangedGroups).toBe(1);
    expect(diff.unchangedOptions).toBe(2);
  });

  it("reports added, updated and removed groups and options", () => {
    const existing = [
      group({ optionCodes: ["PECST411", "PECST499"] }),
      group({ semester: 5, code: "PECST52N", name: "Programme Elective 2" }),
    ];
    const desired = [
      group({
        name: "Programme Elective One",
        optionCodes: ["PECST411", "PECST412"],
      }),
    ];
    const diff = diffCatalogue(existing, desired);

    expect(diff.changed).toBe(true);
    expect(diff.updatedGroups).toEqual([
      { semester: 4, code: "PECST41N", fields: ["name"] },
    ]);
    expect(diff.addedOptions).toEqual([
      { semester: 4, group: "PECST41N", code: "PECST412" },
    ]);
    // Removing a group also removes (unpublishes) each of its options.
    expect(diff.removedOptions).toContainEqual({
      semester: 4,
      group: "PECST41N",
      code: "PECST499",
    });
    expect(diff.removedOptions).toContainEqual({
      semester: 5,
      group: "PECST52N",
      code: "PECST411",
    });
    expect(diff.removedOptions).toHaveLength(3);
    expect(diff.removedGroups).toEqual([{ semester: 5, code: "PECST52N" }]);
    expect(diff.unchangedOptions).toBe(1);
  });

  it("treats a renamed group code as a new group, not an edit", () => {
    const diff = diffCatalogue(
      [group({ code: "PECST41N" })],
      [group({ code: "PECST41M" })],
    );

    expect(diff.addedGroups).toEqual([{ semester: 4, code: "PECST41M" }]);
    expect(diff.removedGroups).toEqual([{ semester: 4, code: "PECST41N" }]);
    expect(diff.updatedGroups).toEqual([]);
  });
});

describe("publication decisions", () => {
  const desired = buildDesiredGroups(report());

  it("does nothing when the published revision already matches", () => {
    const decision = decidePublication({
      published: published(),
      draft: null,
      desiredGroups: desired,
    });

    expect(decision.action).toBe(PUBLICATION_ACTIONS.unchanged);
    expect(decision.publish).toBeNull();
  });

  it("creates a new draft revision when no revision exists", () => {
    const decision = decidePublication({
      published: null,
      draft: null,
      desiredGroups: desired,
    });

    expect(decision).toMatchObject({
      action: PUBLICATION_ACTIONS.createRevision,
      version: 1,
      publish: 1,
    });
  });

  it("creates a new revision instead of modifying a differing published one", () => {
    const decision = decidePublication({
      published: published([group({ name: "Old name" })], 3),
      draft: null,
      desiredGroups: desired,
    });

    expect(decision).toMatchObject({
      action: PUBLICATION_ACTIONS.createRevision,
      version: 4,
    });
    expect(decision.diff.updatedGroups).toHaveLength(1);
  });

  it("publishes an existing draft that already matches", () => {
    const decision = decidePublication({
      published: published([group({ name: "Old name" })], 1),
      draft: { version: 2, groups: desired },
      desiredGroups: desired,
    });

    expect(decision.action).toBe(PUBLICATION_ACTIONS.publishDraft);
    expect(decision.version).toBe(2);
  });

  it("reconciles a differing draft before publishing it", () => {
    const decision = decidePublication({
      published: published([group({ name: "Old name" })], 1),
      draft: { version: 2, groups: [] },
      desiredGroups: desired,
    });

    expect(decision.action).toBe(PUBLICATION_ACTIONS.reconcileDraft);
    expect(decision.diff.addedGroups).toHaveLength(1);
  });

  it("treats reordered options as unchanged", () => {
    expect(
      cataloguesMatch(
        [group({ optionCodes: ["PECST412", "PECST411"] })],
        desired,
      ),
    ).toBe(true);
  });
});
