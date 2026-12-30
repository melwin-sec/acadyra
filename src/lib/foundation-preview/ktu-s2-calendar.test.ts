import { describe, expect, it } from "vitest";
import { KTU_S2_2027, KTU_S2_CLASS_DATES, KTU_S2_EVENTS, KTU_S2_HOLIDAYS, ktuS2Available, ktuS2Day } from "./ktu-s2-calendar";
describe("revised KTU S2 2027 calendar",()=>{
  it("matches all numbered month endpoints and the 72-day total",()=>{
    expect(KTU_S2_CLASS_DATES).toHaveLength(72);
    expect(new Set(KTU_S2_CLASS_DATES).size).toBe(72);
    expect([0,8,9,28,29,48,49,68,69,71].map(i=>KTU_S2_CLASS_DATES[i])).toEqual(["2027-01-12","2027-01-22","2027-02-01","2027-02-26","2027-03-01","2027-03-31","2027-04-01","2027-04-30","2027-05-03","2027-05-05"]);
    expect([...KTU_S2_CLASS_DATES].sort()).toEqual(KTU_S2_CLASS_DATES);
    expect(KTU_S2_CLASS_DATES.every(d=>![0,6].includes(new Date(d+"T00:00:00Z").getUTCDay()))).toBe(true);
  });
  it("keeps holidays, CV camp, exam conflict and class days distinct",()=>{
    expect(KTU_S2_EVENTS).toHaveLength(22);
    expect(KTU_S2_HOLIDAYS).toHaveLength(11);
    expect(KTU_S2_HOLIDAYS.every(h=>!KTU_S2_CLASS_DATES.includes(h.date))).toBe(true);
    expect(ktuS2Day("2027-01-11")?.classNumber).toBeNull();
    expect(ktuS2Day("2027-01-12")?.classNumber).toBe(1);
    for(const d of [25,26,27,28,29]) expect(ktuS2Day("2027-01-"+d)?.events.some(e=>e.label==="CV camp")).toBe(true);
    expect(ktuS2Day("2027-03-10")?.holiday?.tentative).toBe(true);
    expect(ktuS2Day("2027-05-05")?.classNumber).toBe(72);
    expect(ktuS2Day("2027-05-19")?.classNumber).toBeNull();
    expect(KTU_S2_2027.sourceWarning).toContain("May 5");
    expect(ktuS2Day("2028-01-12")).toBeNull();
  });
  it("limits the offer to S2 and the specific published calendar window",()=>{
    expect(ktuS2Available(2,"2026-12-30")).toBe(true);
    expect(ktuS2Available(2,"2027-02-01")).toBe(true);
    expect(ktuS2Available(1,"2027-02-01")).toBe(false);
    expect(ktuS2Available(2,"2028-02-01")).toBe(false);
    expect(ktuS2Available(2,"2027-02-01","2027-09-01")).toBe(false);
    expect(ktuS2Available(2,"2027-02-01",null,"2026-12-31")).toBe(false);
  });
});
