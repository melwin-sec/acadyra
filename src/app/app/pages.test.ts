import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/server", () => ({ connection: () => new Promise(() => {}) }));
vi.mock("@/lib/auth/dal", () => ({ requireStudentAccount: vi.fn() }));
vi.mock("@/lib/academic/subject-selection", () => ({ CatalogueIncompleteError: class extends Error {} }));
vi.mock("@/app/actions/subjects", () => ({ updateSubjectSelections: vi.fn() }));
vi.mock("@/components/app/attendance/attendance-dashboard", () => ({ AttendanceDashboard: () => null }));
vi.mock("@/components/app/settings/settings-page", () => ({ SettingsPage: () => null }));
vi.mock("@/components/app/subjects/subject-selection-form", () => ({ SubjectSelectionForm: () => null }));
vi.mock("@/components/app/timetable/timetable-planner", () => ({ TimetablePlanner: () => null }));

import AttendancePage from "./attendance/page";
import SettingsPage from "./settings/page";
import SubjectsPage from "./subjects/page";
import TimetablePage from "./timetable/page";

describe("private page loading boundaries", () => {
  it.each([
    ["attendance", () => createElement(AttendancePage)],
    ["settings", () => createElement(SettingsPage)],
    ["subjects", () => createElement(SubjectsPage, { searchParams: Promise.resolve({}) })],
    ["timetable", () => createElement(TimetablePage)],
  ] as const)("shows a %s fallback while request data is unavailable", (name, page) => {
    expect(renderToString(page()).replace(/<!--.*?-->/g, "")).toContain(`Loading ${name}…`);
  });
});
