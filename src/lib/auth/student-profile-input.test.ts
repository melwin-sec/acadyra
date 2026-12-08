import { describe, expect, it } from "vitest";
import { validateStudentProfileInput } from "./student-profile-input";

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

describe("student profile input", () => {
  it("accepts the CSE attendance profile fields", () => {
    expect(
      validateStudentProfileInput(
        form({ fullName: "  Ananya Menon ", group: "A", semester: "3", admissionYear: "2024" }),
      ),
    ).toEqual({
      success: true,
      value: { fullName: "Ananya Menon", group: "A", semester: 3, admissionYear: 2024 },
    });
  });

  it("requires a full name", () => {
    expect(
      validateStudentProfileInput(form({ fullName: "   ", group: "A", semester: "3" })),
    ).toEqual({ success: false, message: "Enter your full name." });
  });

  it("rejects groups outside the configured CSE groups", () => {
    expect(
      validateStudentProfileInput(
        form({ fullName: "Student", group: "ECE", semester: "3" }),
      ),
    ).toEqual({ success: false, message: "Select your CSE group (A or B)." });
  });

  it.each(["0", "9", "3.5", "", "second"])(
    "rejects the unsupported semester %s",
    (semester) => {
      expect(
        validateStudentProfileInput(form({ fullName: "Student", group: "B", semester })),
      ).toEqual({ success: false, message: "Select a semester between 1 and 8." });
    },
  );

  it.each(["", "2023", "2101", "2024.5", "abc"])("rejects invalid admission year %s", (admissionYear) => {
    expect(validateStudentProfileInput(form({ fullName: "Student", group: "A", semester: "1", admissionYear }))).toEqual({
      success: false,
      message: "Enter a valid admission year for the 2024 scheme.",
    });
  });
});
