import { describe, expect, it } from "vitest";
import { safeLocalRedirect } from "./redirect";

describe("safeLocalRedirect", () => {
  it("allows valid application paths and local query strings", () => {
    expect(safeLocalRedirect("/app/attendance")).toBe("/app/attendance");
    expect(safeLocalRedirect("/app/attendance?view=week&page=2")).toBe(
      "/app/attendance?view=week&page=2",
    );
    expect(safeLocalRedirect("/onboarding/student")).toBe(
      "/onboarding/student",
    );
  });

  it.each([
    "https://attacker.example",
    "//attacker.example",
    "///attacker.example",
    "/\\attacker.example",
    "/app/../login",
    "/app/%2e%2e/login",
    "/app/%252e%252e/login",
    "/app/%2f%2fevil.example",
    "/login",
    null,
  ])("rejects unsafe redirect %s", (value) => {
    expect(safeLocalRedirect(value)).toBe("/app/attendance");
  });

  it("uses attendance as the default for invalid destinations", () => {
    expect(safeLocalRedirect("https://attacker.example")).toBe(
      "/app/attendance",
    );
  });
});
