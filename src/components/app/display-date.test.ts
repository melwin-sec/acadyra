import { describe, expect, it } from "vitest";
import { formatDisplayDate } from "./display-date";
describe("Acadyra calendar presentation", () => {
  it.each([["2027-01-02","02-01-2027"],["2024-02-29","29-02-2024"],["2026-12-31","31-12-2026"],["2027-01","01-2027"],["",""],["Unavailable","Unavailable"]])("formats %s as %s without changing date-only meaning", (input, expected) => {
    expect(formatDisplayDate(input)).toBe(expected);
  });
});
