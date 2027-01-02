import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));

import { AttendanceDraftProvider } from "./draft-guard";
import {
  AttendanceDateControls,
  buildAttendanceHref,
  formatDayHeading,
  isDateAllowed,
  isValidIsoDate,
  shiftIsoDate,
} from "./date-controls";

describe("attendance date helpers", () => {
  it("validates ISO calendar dates strictly including leap years", () => {
    expect(isValidIsoDate("2024-02-29")).toBe(true);
    expect(isValidIsoDate("2026-02-29")).toBe(false);
    expect(isValidIsoDate("2026-13-01")).toBe(false);
    expect(isValidIsoDate("23-12-2026")).toBe(false);
    expect(isValidIsoDate("")).toBe(false);
  });

  it("shifts dates across month, year, and leap-year boundaries without timezone drift", () => {
    expect(shiftIsoDate("2026-12-23", -1)).toBe("2026-12-22");
    expect(shiftIsoDate("2026-12-23", 1)).toBe("2026-12-24");
    expect(shiftIsoDate("2026-12-31", 1)).toBe("2027-01-01");
    expect(shiftIsoDate("2027-01-01", -1)).toBe("2026-12-31");
    expect(shiftIsoDate("2024-02-28", 1)).toBe("2024-02-29");
    expect(shiftIsoDate("2026-02-28", 1)).toBe("2026-03-01");
    expect(shiftIsoDate("invalid", 1)).toBeNull();
  });

  it("enforces semester min/max bounds and blocks unsupported future dates", () => {
    expect(isDateAllowed("2026-12-23", "2026-07-01", "2026-12-23")).toBe(true);
    expect(isDateAllowed("2026-12-24", "2026-07-01", "2026-12-23")).toBe(false);
    expect(isDateAllowed("2026-06-30", "2026-07-01", "2026-12-23")).toBe(false);
    expect(isDateAllowed("2026-05-31", "2026-01-01", "2026-05-31")).toBe(true);
    expect(isDateAllowed("2026-06-01", "2026-01-01", "2026-05-31")).toBe(false);
    expect(isDateAllowed("2026-01-01", null, "2026-12-23")).toBe(true);
  });

  it("builds safe GET hrefs preserving archived semester history context", () => {
    expect(buildAttendanceHref("/app/attendance", "2026-12-20")).toBe(
      "/app/attendance?date=2026-12-20",
    );
    expect(buildAttendanceHref("/app/attendance", "2026-05-10", "arch-1")).toBe(
      "/app/attendance?history=arch-1&date=2026-05-10",
    );
  });

  it("formats day headings consistently in UTC calendar context", () => {
    expect(formatDayHeading("2026-12-23")).toBe("Wed, 23-12-2026");
    expect(formatDayHeading("not-a-date")).toBe("not-a-date");
  });
});

describe("attendance date controls SSR", () => {
  function renderControls(overrides: Partial<Parameters<typeof AttendanceDateControls>[0]> = {}) {
    return renderToStaticMarkup(
      createElement(
        AttendanceDraftProvider,
        null,
        createElement(AttendanceDateControls, {
          path: "/app/attendance",
          date: "2026-12-23",
          today: "2026-12-23",
          minDate: "2026-07-01",
          maxDate: "2026-12-23",
          dateState: "today",
          dateLabel: "Today",
          contextNote: "",
          ...overrides,
        }),
      ),
    );
  }

  it("preserves GET form semantics, accessible date input, and manual fallback button", () => {
    const html = renderControls();

    expect(html).toContain('method="get"');
    expect(html).toContain('action="/app/attendance"');
    expect(html).toContain('aria-label="Attendance date"');
    expect(html).toContain('name="date"');
    expect(html).toContain('value="2026-12-23"');
    expect(html).toContain('min="2026-07-01"');
    expect(html).toContain('max="2026-12-23"');
    expect(html).toContain(">View attendance date<");
    expect(html).toContain("Previous day (22-12-2026)");
    expect(html).toContain("Next day unavailable");
    expect(html).toContain("India today");
    expect(html).toContain('data-date-state="today"');
  });

  it("shows Today shortcut and enables Next when viewing a historical date", () => {
    const html = renderControls({
      date: "2026-12-20",
      dateState: "historical",
      dateLabel: "Historical date",
    });

    expect(html).toContain(">Today<");
    expect(html).toContain("Next day (21-12-2026)");
    expect(html).toContain('data-date-state="historical"');
  });

  it("preserves archived history hidden field and disables future/Today jumps outside archive bounds", () => {
    const html = renderControls({
      date: "2026-05-31",
      today: "2026-12-23",
      minDate: "2026-01-01",
      maxDate: "2026-05-31",
      historyId: "sem-archived-1",
      dateState: "archived",
      dateLabel: "Archived record",
    });

    expect(html).toContain('name="history" value="sem-archived-1"');
    expect(html).toContain("Next day unavailable");
    expect(html).not.toContain(">Today<");
    expect(html).toContain("Archived record");
  });

  it("disables Prev at the semester start boundary and surfaces context notes", () => {
    const html = renderControls({
      date: "2026-07-01",
      dateState: "historical",
      dateLabel: "Historical date",
      contextNote: "Timetable holiday; manual recording remains available.",
    });

    expect(html).toContain("Previous day unavailable");
    expect(html).toContain("Timetable holiday; manual recording remains available.");
  });
});
