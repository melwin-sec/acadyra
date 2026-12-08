import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  redirect: vi.fn((path: string) => {
    throw new Error(`NEXT_REDIRECT:${path}`);
  }),
  revalidatePath: vi.fn(),
  requireAuthenticatedAccount: vi.fn(),
  saveStudentSubjectSelections: vi.fn(),
  SelectionValidationError: class SelectionValidationError extends Error {
    constructor(message: string) {
      super(message);
      this.name = "SelectionValidationError";
    }
  },
  SelectionSemesterLockedError: class SelectionSemesterLockedError extends Error {
    constructor() {
      super("Only your current semester's subject selections can be changed.");
      this.name = "SelectionSemesterLockedError";
    }
  },
  StudentProfileRequiredError: class StudentProfileRequiredError extends Error {
    constructor() {
      super("Set up your student profile before choosing subjects.");
      this.name = "StudentProfileRequiredError";
    }
  },
}));

vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("next/navigation", () => ({
  redirect: mocks.redirect,
  unstable_rethrow: (error: unknown) => {
    if (error instanceof Error && error.message.startsWith("NEXT_REDIRECT:")) throw error;
  },
}));
vi.mock("@/lib/auth/dal", () => ({
  requireAuthenticatedAccount: mocks.requireAuthenticatedAccount,
}));
vi.mock("@/lib/academic/subject-selection", () => ({
  saveStudentSubjectSelections: mocks.saveStudentSubjectSelections,
  SelectionValidationError: mocks.SelectionValidationError,
  SelectionSemesterLockedError: mocks.SelectionSemesterLockedError,
  StudentProfileRequiredError: mocks.StudentProfileRequiredError,
}));

import {
  saveOnboardingSelections,
  updateSubjectSelections,
} from "./subjects";

const account = { id: "acadyra-user-id", studentProfile: { id: "profile-id" } };
const groupId = "123e4567-e89b-42d3-a456-426614174010";
const subjectId = "123e4567-e89b-42d3-a456-426614174011";

function selectionForm(extra: Record<string, string> = {}) {
  const form = new FormData();
  form.set("semester", "4");
  form.append(`group:${groupId}`, subjectId);
  for (const [key, value] of Object.entries(extra)) form.set(key, value);
  return form;
}

describe("subject selection actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAuthenticatedAccount.mockResolvedValue(account);
    mocks.saveStudentSubjectSelections.mockResolvedValue({
      selectedCount: 1,
      withdrawnCount: 0,
    });
  });

  it("rejects an unsupported semester before touching the database", async () => {
    const form = selectionForm();
    form.set("semester", "9");

    await expect(saveOnboardingSelections({}, form)).resolves.toEqual({
      error: "Select a semester between 1 and 8.",
    });
    expect(mocks.saveStudentSubjectSelections).not.toHaveBeenCalled();
  });

  it("saves selections for the authenticated student only", async () => {
    const form = selectionForm({
      studentId: "attacker-controlled-student",
      userId: "attacker-controlled-user",
    });

    await expect(updateSubjectSelections({}, form)).resolves.toEqual({
      success: true,
    });
    expect(mocks.saveStudentSubjectSelections).toHaveBeenCalledWith(
      "acadyra-user-id",
      4,
      { [groupId]: [subjectId] },
    );
  });

  it("returns the server-side validation message", async () => {
    mocks.saveStudentSubjectSelections.mockRejectedValue(
      new mocks.SelectionValidationError("Programme Elective 1: Choose 1 of 2."),
    );

    await expect(updateSubjectSelections({}, selectionForm())).resolves.toEqual({
      error: "Programme Elective 1: Choose 1 of 2.",
    });
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it("rejects changes to a non-current semester", async () => {
    mocks.saveStudentSubjectSelections.mockRejectedValue(
      new mocks.SelectionSemesterLockedError(),
    );

    await expect(updateSubjectSelections({}, selectionForm())).resolves.toEqual({
      error: "Only your current semester's subject selections can be changed.",
    });
  });

  it("continues to attendance after the onboarding selection", async () => {
    await expect(
      saveOnboardingSelections({}, selectionForm()),
    ).rejects.toThrow("NEXT_REDIRECT:/app/attendance");
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/app/attendance");
  });

  it("does not redirect on a failed onboarding selection", async () => {
    mocks.saveStudentSubjectSelections.mockRejectedValue(
      new mocks.StudentProfileRequiredError(),
    );

    await expect(saveOnboardingSelections({}, selectionForm())).resolves.toEqual(
      { error: "Set up your student profile before choosing subjects." },
    );
    expect(mocks.redirect).not.toHaveBeenCalled();
  });
});
