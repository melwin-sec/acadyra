import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("./actions", () => ({ saveWeek: vi.fn() }));

import WeeklyEditor from "./weekly-editor";

const subjects = [
  { id: "subject-one", name: "Applied Mathematics and Computing Systems", code: "MATH-CSE-01" },
  { id: "subject-two", name: "Laboratory", code: null },
];

function markup(initial = [
  { subject_id: "subject-one", day: 1, start_period: 1, end_period: 3 },
  { subject_id: "subject-two", day: 7, start_period: 5, end_period: 5 },
], timings = {}) {
  return renderToStaticMarkup(createElement(WeeklyEditor, {
    semesterId: "semester-id",
    initial,
    expectedIds: ["timetable-row-id"],
    subjects,
    date: "2026-12-22",
    timings,
  }));
}

describe("weekly timetable presentation", () => {
  it("keeps all seven weekday jump targets, weekends, and empty days", () => {
    const html = markup();

    expect(html.match(/aria-label="Jump to [A-Za-z]+ weekly schedule"/g)).toHaveLength(7);
    expect(html).toContain('href="#tt-day-6"');
    expect(html).toContain('id="tt-day-6" aria-label="Sunday"');
    expect(html).toContain("No classes");
    expect(html).toContain("Weekly schedule");
  });

  it("shows period spans, supplied timing, subject codes, and the saved-versus-draft boundary", () => {
    const html = markup(undefined, {
      "1": { start: "09:00", end: "09:50" },
      "3": { start: "11:00", end: "11:50" },
    });

    expect(html).toContain("P1–P3");
    expect(html).toContain('<span class="tt-class-title"><strong class="tt-period">P1–P3</strong> <span class="tt-class-subject"><span>Applied Mathematics and Computing Systems</span>');
    expect(html).toContain("09:00–11:50");
    expect(html).toContain("MATH-CSE-01");
    expect(html).toContain("Time not specified");
    expect(html).toContain("The effective daily schedule below continues to use the saved week");
    expect(html).toContain("Weekly schedule is saved.");
    expect(html).toContain('name="expected_ids"');
    expect(html).toContain('name="entries"');
    expect(html).not.toContain("Overall attendance");
  });

  it("keeps empty-week confirmation and save disabled until a draft is changed", () => {
    const html = markup([]);

    expect(html).toContain('name="entries" value="[]"');
    expect(html).toContain("Weekly schedule is saved.");
    expect(html).not.toContain('name="confirm_empty"');
    expect(html).toContain('disabled="" aria-busy="false">Save weekly timetable</button>');
    expect(html).toContain("Select subject");
  });
});
