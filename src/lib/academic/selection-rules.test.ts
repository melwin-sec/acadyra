import { describe, expect, it } from "vitest";
import {
  describeRequirement,
  isGroupComplete,
  isSelectionPending,
  planEnrollmentWrites,
  validateSelections,
  type SelectionGroup,
} from "./selection-rules";

const elective: SelectionGroup = {
  id: "group-elective",
  code: "PECST41N",
  name: "Programme Elective 1",
  kind: "ELECTIVE",
  semester: 4,
  minimumSelections: 1,
  maximumSelections: 1,
  options: [
    { subjectId: "subject-a", code: "PECST411", name: "Software Engineering" },
    { subjectId: "subject-b", code: "PECST412", name: "Pattern Recognition" },
  ],
};

const optional: SelectionGroup = {
  id: "group-optional",
  code: "S1-S2-COMMON-SLOT-OPTION",
  name: "S1/S2 common-slot option",
  kind: "OPTIONAL",
  semester: 1,
  minimumSelections: 0,
  maximumSelections: 2,
  options: [
    { subjectId: "subject-c", code: "GAPHT121", name: "Physics" },
    { subjectId: "subject-d", code: "GXCYT122", name: "Chemistry" },
  ],
};

const groups = [elective, optional];

describe("selection validation", () => {
  it("accepts a valid selection for every group", () => {
    expect(
      validateSelections(groups, {
        [elective.id]: ["subject-a"],
        [optional.id]: ["subject-c", "subject-d"],
      }),
    ).toEqual({ ok: true });
  });

  it("accepts an optional group with no selection", () => {
    expect(
      validateSelections(groups, {
        [elective.id]: ["subject-b"],
      }),
    ).toEqual({ ok: true });
  });

  it("rejects a group that is not part of the semester", () => {
    const result = validateSelections(groups, {
      [elective.id]: ["subject-a"],
      "group-from-another-semester": ["subject-a"],
    });

    expect(result.ok).toBe(false);
  });

  it("rejects a subject that is not an option of the group", () => {
    const result = validateSelections(groups, {
      [elective.id]: ["subject-c"],
    });

    expect(result).toMatchObject({
      ok: false,
      groupId: elective.id,
      message: "A selected subject is not an option of Programme Elective 1.",
    });
  });

  it("rejects duplicate selections", () => {
    const result = validateSelections(groups, {
      [elective.id]: ["subject-a", "subject-a"],
    });

    expect(result).toMatchObject({ ok: false, groupId: elective.id });
  });

  it("enforces the minimum selection count", () => {
    const result = validateSelections(groups, {});

    expect(result).toMatchObject({
      ok: false,
      groupId: elective.id,
      message: "Programme Elective 1: Choose 1 of 2.",
    });
  });

  it("enforces the maximum selection count", () => {
    const result = validateSelections(groups, {
      [elective.id]: ["subject-a"],
      [optional.id]: ["subject-c", "subject-d", "subject-a"],
    });

    expect(result).toMatchObject({ ok: false, groupId: optional.id });
  });
});

describe("selection requirements", () => {
  it("describes unresolved catalogue slots", () => {
    expect(describeRequirement({ ...optional, unresolved: true })).toBe(
      "Catalogue details unresolved — not selectable",
    );
  });

  it("describes single, optional and ranged groups", () => {
    expect(describeRequirement(elective)).toBe("Choose 1 of 2");
    expect(describeRequirement(optional)).toBe(
      "Optional — select the subjects you take",
    );
    expect(
      describeRequirement({ ...elective, minimumSelections: 1, maximumSelections: 3 }),
    ).toBe("Choose 1–3");
  });

  it("reports whether a group is complete", () => {
    expect(isGroupComplete(elective, 0)).toBe(false);
    expect(isGroupComplete(elective, 1)).toBe(true);
    expect(isGroupComplete(elective, 2)).toBe(false);
    expect(isGroupComplete(optional, 0)).toBe(true);
  });
});

describe("selection changes", () => {
  const enrolled = (subjectId: string, status = "REGISTERED", id = `enr-${subjectId}`) =>
    ({ id, status, subjectId });

  it("activates chosen options and withdraws replaced ones without deleting", () => {
    const changes = planEnrollmentWrites(
      groups,
      { [elective.id]: ["subject-b"], [optional.id]: [] },
      [enrolled("subject-a"), enrolled("subject-c")],
    );

    expect(changes.activate).toEqual(["subject-b"]);
    expect(changes.withdrawEnrollmentIds.sort()).toEqual([
      "enr-subject-a",
      "enr-subject-c",
    ]);
  });

  it("makes no change when the selection already matches", () => {
    const changes = planEnrollmentWrites(
      groups,
      { [elective.id]: ["subject-a"], [optional.id]: ["subject-c"] },
      [enrolled("subject-a"), enrolled("subject-c")],
    );

    expect(changes).toEqual({ activate: [], withdrawEnrollmentIds: [] });
  });

  it("reactivates a subject whose only enrollment was withdrawn", () => {
    const changes = planEnrollmentWrites(
      groups,
      { [elective.id]: ["subject-a"] },
      [enrolled("subject-a", "WITHDRAWN")],
    );

    expect(changes.activate).toEqual(["subject-a"]);
    expect(changes.withdrawEnrollmentIds).toEqual([]);
  });

  it("withdraws every active duplicate enrollment for a deselected subject", () => {
    const changes = planEnrollmentWrites(
      groups,
      { [elective.id]: ["subject-b"] },
      [
        enrolled("subject-a", "REGISTERED", "enr-a1"),
        enrolled("subject-a", "REGISTERED", "enr-a2"),
        enrolled("subject-a", "WITHDRAWN", "enr-a3"),
      ],
    );

    expect(changes.withdrawEnrollmentIds.sort()).toEqual(["enr-a1", "enr-a2"]);
  });

  it("never touches subjects outside the choice groups", () => {
    const changes = planEnrollmentWrites(
      groups,
      { [elective.id]: ["subject-a"] },
      [enrolled("subject-a"), enrolled("fixed-subject")],
    );

    expect(changes.withdrawEnrollmentIds).not.toContain("enr-fixed-subject");
  });

  it("treats the same subject selected in two groups as one desired subject", () => {
    const overlapping = { ...optional, id: "group-overlap" };
    const changes = planEnrollmentWrites(
      [elective, overlapping],
      { [elective.id]: ["subject-a"], [overlapping.id]: [] },
      [],
    );

    expect(changes.activate).toEqual(["subject-a"]);
    expect(changes.withdrawEnrollmentIds).toEqual([]);
  });
});

describe("selection pending state", () => {
  it("is pending only while a required group is unfilled", () => {
    expect(isSelectionPending(groups, {})).toBe(true);
    expect(isSelectionPending(groups, { [elective.id]: ["subject-a"] })).toBe(
      false,
    );
  });

  it("ignores unresolved catalogue gaps", () => {
    expect(
      isSelectionPending([{ ...optional, unresolved: true }], {}),
    ).toBe(false);
  });
});
