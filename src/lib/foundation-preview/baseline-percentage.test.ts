import { describe, expect, it } from "vitest";
import { baselinePercentageRange, matchesBaselinePercentage } from "./baseline-percentage";
import { countsFor, formatAttendancePercentage, intelligence } from "./attendance";

describe("mid-semester percentage entry", () => {
  it("requires conducted units and preserves the entered precision", () => {
    expect(baselinePercentageRange("80", "50")).toEqual({ min:40,max:40 });
    expect(baselinePercentageRange("80.00", "50")).toEqual({ min:40,max:40 });
    expect(baselinePercentageRange("83.33", "6")).toEqual({ min:5,max:5 });
    expect(baselinePercentageRange("66.67", "3")).toEqual({ min:2,max:2 });
    expect(baselinePercentageRange("66.66", "3")).toEqual({ min:2,max:2 });
    expect(baselinePercentageRange("80", "1000")).toEqual({ min:795,max:809 });
    expect(baselinePercentageRange("80.00", "1000")).toEqual({ min:800,max:800 });
  });
  it("distinguishes impossible counts, ambiguous values and invalid inputs", () => {
    const impossible=baselinePercentageRange("80", "3")!;
    expect(impossible.min).toBeGreaterThan(impossible.max);
    for (const p of ["","-1","101","100.0001","1e2","80%","NaN","1.23456"]) expect(baselinePercentageRange(p,"50")).toBeNull();
    for (const t of ["","0","-1","3.5","1e2","1000001"]) expect(baselinePercentageRange("80",t)).toBeNull();
    expect(matchesBaselinePercentage("80",1000,795.5)).toBe(false);
    expect(matchesBaselinePercentage("80",1000,799)).toBe(true);
    expect(matchesBaselinePercentage("80",1000,810)).toBe(false);
    expect(baselinePercentageRange("0","12")).toEqual({min:0,max:0});
    expect(baselinePercentageRange("100","12")).toEqual({min:12,max:12});
    expect(baselinePercentageRange("100.0000","1000000")).toEqual({min:1000000,max:1000000});
  });
  it("combines the verified starting position with only subsequent actual records", () => {
    const baseline={cutoff_date:"2026-12-01",total_classes:50,attended_classes:40};
    const row={attendance_date:"2026-12-02",status:"absent",units:1,voided_at:null};
    const counts=countsFor([row,{...row,attendance_date:"2026-12-01",status:"present"}],baseline);
    expect(counts).toEqual({attended:40,total:51});
    expect(formatAttendancePercentage(counts)).toBe("78.43%");
    expect(intelligence(counts,75).safe).toBe(2);
  });
});
