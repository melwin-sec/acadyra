import { describe, expect, it } from "vitest";
import {
  buildSemesterHistory,
  type EnrollmentHistoryRow,
} from "./enrollment-history";

function row(
  code: string,
  overrides: Partial<EnrollmentHistoryRow> = {},
): EnrollmentHistoryRow {
  return {
    status: "REGISTERED",
    attendanceCount: 0,
    subject: { id: `id-${code}`, code, name: `Subject ${code}` },
    ...overrides,
  };
}

describe("historical semester subjects", () => {
  it("lists only the subjects actually enrolled in that semester", () => {
    // The live catalogue contains more subjects; only enrollment rows are used.
    const history = buildSemesterHistory([row("PCCST402"), row("GAMAT401")]);

    expect(history.map((entry) => entry.code)).toEqual([
      "GAMAT401",
      "PCCST402",
    ]);
  });

  it("keeps a withdrawn subject when attendance was recorded", () => {
    const history = buildSemesterHistory([
      row("PECST411", { status: "WITHDRAWN", attendanceCount: 6 }),
    ]);

    expect(history).toEqual([
      {
        subjectId: "id-PECST411",
        code: "PECST411",
        name: "Subject PECST411",
        status: "WITHDRAWN",
        hasAttendance: true,
      },
    ]);
  });

  it("drops a withdrawn subject that never had attendance", () => {
    expect(
      buildSemesterHistory([row("PECST499", { status: "WITHDRAWN" })]),
    ).toEqual([]);
  });

  it("collapses a duplicate enrollment onto the active status", () => {
    const history = buildSemesterHistory([
      row("PECST411", { status: "WITHDRAWN", attendanceCount: 2 }),
      row("PECST411", { status: "REGISTERED", attendanceCount: 1 }),
    ]);

    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({
      status: "REGISTERED",
      hasAttendance: true,
    });
  });

  it("keeps completed and audit rows visible", () => {
    const history = buildSemesterHistory([
      row("PCCST402", { status: "COMPLETED" }),
      row("HUTUT401", { status: "AUDIT" }),
    ]);

    expect(history.map((entry) => entry.status)).toEqual([
      "AUDIT",
      "COMPLETED",
    ]);
  });
});
