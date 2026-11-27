import { describe, expect, it } from "vitest";
import type { RoleName } from "@prisma/client";
import { hasAnyRole } from "./authorization";

describe("role authorization", () => {
  it("allows a role only when it is present in the database-derived role set", () => {
    const studentRoles: RoleName[] = ["STUDENT"];
    const privilegedRoles: RoleName[] = ["FACULTY", "ADMIN"];

    expect(hasAnyRole(studentRoles, ["STUDENT"])).toBe(true);
    expect(hasAnyRole(studentRoles, privilegedRoles)).toBe(false);
    expect(hasAnyRole([], privilegedRoles)).toBe(false);
  });
});
