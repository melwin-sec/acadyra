import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("./actions", () => ({ markDay: vi.fn() }));

import MarkEditor from "./mark-editor";

const subjects = [
  { id: "subject-one", name: "Applied Mathematics", code: "MATH1", counting_mode: "per_period" },
  { id: "subject-two", name: "Laboratory", code: null, counting_mode: "per_session" },
];

function markup(planned = [
  { subject_id: "subject-one", start_period: 1, end_period: 3 },
  { subject_id: "subject-two", start_period: 4, end_period: 6 },
]) {
  return renderToStaticMarkup(createElement(MarkEditor, {
    semesterId: "semester-id",
    date: "2026-12-22",
    subjects,
    planned,
    occupied: [],
    cutoffs: {},
  }));
}

describe("attendance marking presentation", () => {
  it("keeps every scheduled outcome unselected until the student chooses it", () => {
    const html = markup();

    expect(html).toContain("Applied Mathematics · P1–P3");
    expect(html).toContain("Laboratory · P4–P6");
    expect(html).toContain("Selected outcomes remain drafts until the save is confirmed");
    expect(html).toContain("3 counted units");
    expect(html).toContain("1 counted units");
    expect(html.match(/aria-pressed="false"/g)).toHaveLength(6);
    expect(html).toContain('data-draft-status="unmarked"');
    expect(html).toContain("Not marked");
    expect(html).toContain('name="entries" value="[]"');
    expect(html).toContain("I confirm these are the actual attendance outcomes.");
    expect(html).toContain('type="submit" disabled="" aria-busy="false"');
    expect(html).not.toContain("Overall attendance");
  });

  it("explains that bulk marking affects only unmarked drafts", () => {
    const html = markup();

    expect(html).toContain("Bulk actions affect only the 2 unmarked classes.");
    expect(html).toContain("Previously recorded classes and individually marked draft outcomes are left unchanged.");
    expect(html).toContain("Mark remaining present");
    expect(html).toContain("Mark remaining absent");
    expect(html).toContain("Mark remaining cancelled");
  });

  it("keeps manual entry available when the timetable has no planned classes", () => {
    const html = markup([]);

    expect(html).toContain("No effective classes in the timetable. You can add an actual class manually below.");
    expect(html).toContain('aria-label="Manual attendance subject"');
    expect(html).toContain('aria-label="Manual start period"');
    expect(html).toContain('aria-label="Manual end period"');
    expect(html).toContain("Add manual class");
    expect(html).not.toContain("Mark remaining present");
  });

  it("shows multi-period vs single-period metadata and excludes baseline-covered classes", () => {
    const html = renderToStaticMarkup(createElement(MarkEditor, {
      semesterId: "semester-id",
      date: "2026-12-22",
      subjects,
      planned: [
        { subject_id: "subject-one", start_period: 1, end_period: 3 },
        { subject_id: "subject-two", start_period: 4, end_period: 4 },
      ],
      occupied: [],
      cutoffs: { "subject-one": "2026-12-22" },
    }));

    expect(html).not.toContain("Applied Mathematics · P1–P3");
    expect(html).toContain("Laboratory · P4–P4");
    expect(html).toContain("Single period");
    expect(html).toContain("Some planned classes are already recorded, covered by a baseline or overlap recorded periods.");
    expect(html).toContain("1 counted units");
  });

  it("keeps baseline-protected empty recording state accessible when all classes are occupied", () => {
    const html = renderToStaticMarkup(createElement(MarkEditor, {
      semesterId: "semester-id",
      date: "2026-12-22",
      subjects,
      planned: [{ subject_id: "subject-one", start_period: 1, end_period: 2 }],
      occupied: [{ start_period: 1, end_period: 2 }],
      cutoffs: {},
    }));

    expect(html).toContain("No unrecorded classes available. Add an additional class if needed.");
    expect(html).toContain('aria-label="Attendance recording"');
    expect(html).toContain('type="submit" disabled="" aria-busy="false"');
    expect(html).not.toContain("Clear draft");
  });
});
