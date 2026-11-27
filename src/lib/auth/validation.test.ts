import { describe, expect, it } from "vitest";
import { validateSignIn, validateSignUp } from "./validation";

function credentials(email: string, password: string): FormData {
  const formData = new FormData();
  formData.set("email", email);
  formData.set("password", password);
  return formData;
}

describe("authentication form validation", () => {
  it("normalizes valid email and retains the password exactly", () => {
    const formData = credentials("  USER@example.com ", " password with space ");

    expect(validateSignIn(formData)).toEqual({
      success: true,
      value: {
        email: "user@example.com",
        password: " password with space ",
      },
    });
  });

  it("rejects malformed email and non-string credential fields", () => {
    expect(validateSignIn(credentials("invalid", "password")).success).toBe(
      false,
    );

    const formData = new FormData();
    formData.set("email", "student@example.com");
    formData.set("password", new File(["password"], "password.txt"));
    expect(validateSignIn(formData).success).toBe(false);
  });

  it("requires a 12-character signup password and bounds the optional name", () => {
    expect(validateSignUp(credentials("student@example.com", "short")).success)
      .toBe(false);

    const formData = credentials("student@example.com", "long-enough-password");
    formData.set("displayName", "  Student Name  ");
    const result = validateSignUp(formData);

    expect(result).toEqual({
      success: true,
      value: {
        email: "student@example.com",
        password: "long-enough-password",
        displayName: "Student Name",
      },
    });
  });
});
