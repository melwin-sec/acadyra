import { describe, expect, it } from "vitest";
import { attendanceIntelligence, simulateAttendance } from "./intelligence";

describe("attendance intelligence", () => {
  it("uses exact thresholds rather than rounded display percentages", () => {
    expect(attendanceIntelligence({ attended: 3, conducted: 4 }, 75).meetsTarget).toBe(true);
    expect(attendanceIntelligence({ attended: 1874, conducted: 2500 }, 75).meetsTarget).toBe(false);
    expect(attendanceIntelligence({ attended: 751, conducted: 1000 }, 75).meetsTarget).toBe(true);
  });

  it("computes safe absences and recovery from recorded counts", () => {
    expect(attendanceIntelligence({ attended: 40, conducted: 50 }, 75).safeAbsences).toBe(3);
    expect(attendanceIntelligence({ attended: 28, conducted: 40 }, 75).recoveryClasses).toBe(8);
    expect(attendanceIntelligence({ attended: 4, conducted: 5 }, 100)).toMatchObject({ recoveryImpossible: true, recoveryClasses: null });
    expect(attendanceIntelligence({ attended: 5, conducted: 5 }, 100).recoveryClasses).toBe(0);
  });

  it("does not treat unknown or zero conducted as a safe allowance", () => {
    expect(attendanceIntelligence(null, 75).safeAbsences).toBeNull();
    expect(attendanceIntelligence({ attended: 0, conducted: 0 }, 75).percentage).toBeNull();
  });

  it("simulates without modifying inputs and validates totals", () => {
    const totals = { attended: 40, conducted: 50 };
    expect(simulateAttendance(totals, 5, 3, 75).percentage).toBeCloseTo(100 * 45 / 58);
    expect(totals).toEqual({ attended: 40, conducted: 50 });
    expect(() => attendanceIntelligence({ attended: 2, conducted: 1 }, 75)).toThrow(RangeError);
    expect(() => attendanceIntelligence({ attended: -1, conducted: 1 }, 75)).toThrow(RangeError);
    expect(() => attendanceIntelligence({ attended: 1, conducted: 1 }, 74)).toThrow(RangeError);
  });
});
