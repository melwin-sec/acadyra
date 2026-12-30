import { describe, expect, it } from "vitest";
import { projectTimetableLeave, type LeaveSubject, type DatedException } from "./timetable-leave";
import type { Entry } from "./timetable";

const subjects: LeaveSubject[] = [
  { id: "lab", name: "Lab", counts: { attended: 8, total: 10 }, target: 75, countingMode: "per_session" },
  { id: "theory", name: "Theory", counts: { attended: 8, total: 10 }, target: 100, countingMode: "per_period" },
];
const entries: Entry[] = [
  { subject_id: "lab", day: 1, start_period: 1, end_period: 3 },
  { subject_id: "theory", day: 1, start_period: 4, end_period: 5 },
];
const base = { today: "2026-01-04", start: "2026-01-05", end: "2026-01-05", semesterStart: null, semesterEnd: null, entries, exceptions: [] as DatedException[], subjects };
describe("date-based leave projection", () => {
  it("counts sessions and periods separately without changing recorded counts", () => {
    const result = projectTimetableLeave(base);
    expect(result.kind).toBe("ready");
    if (result.kind !== "ready") throw new Error("Expected projection");
    expect(result.sessions).toBe(2);
    expect(result.results.map(r => r.units)).toEqual([1, 2]);
    expect(result.results[0].projected).toMatchObject({ attended: 8, total: 11, recovery: 1 });
    expect(result.results[1].projected.recovery).toBeNull();
    expect(subjects[0].counts).toEqual({ attended: 8, total: 10 });
  });
  it("respects holidays and unscheduled weekends", () => {
    const holiday: DatedException = { id: "h", type: "holiday", exception_date: base.start, student_subject_id: null, start_period: null, end_period: null, reason: null };
    expect(projectTimetableLeave({ ...base, exceptions: [holiday] })).toMatchObject({ kind: "ready", sessions: 0, holidays: 1 });
    expect(projectTimetableLeave({ ...base, start: "2026-01-10", end: "2026-01-11" })).toMatchObject({ kind: "ready", sessions: 0 });
  });
  it("applies dated cancellation and extra classes", () => {
    const cancelled: DatedException = { id: "c", type: "cancelled", exception_date: base.start, student_subject_id: "lab", start_period: 1, end_period: 3, reason: null };
    const extra: DatedException = { ...cancelled, id: "e", type: "extra", student_subject_id: "theory", start_period: 1, end_period: 3 };
    const result = projectTimetableLeave({ ...base, exceptions: [cancelled, extra] });
    expect(result.kind === "ready" && result.results.map(r => r.units)).toEqual([0, 5]);
  });
  it("rejects past, invalid, reversed, out-of-semester and excessive ranges", () => {
    for (const change of [{ start: base.today }, { start: "2026-02-30" }, { end: base.today }, { semesterEnd: base.today }, { end: "2026-05-01" }]) {
      expect(projectTimetableLeave({ ...base, ...change }).kind).toBe("invalid");
    }
  });
  it("distinguishes missing schedules, conflicting entries and unknown subjects", () => {
    expect(projectTimetableLeave({ ...base, entries: [] }).kind).toBe("missing");
    expect(projectTimetableLeave({ ...base, entries: [...entries, entries[0]] }).kind).toBe("conflict");
    expect(projectTimetableLeave({ ...base, subjects: subjects.slice(1) }).kind).toBe("conflict");
  });
  it("keeps zero-record subjects unassessed when no units are missed", () => {
    const result = projectTimetableLeave({ ...base, start: "2026-01-10", end: "2026-01-10", subjects: [{ ...subjects[0], counts: { attended: 0, total: 0 } }] });
    expect(result.kind === "ready" && result.results[0].projected.meets).toBeNull();
  });
});

describe("opt-in KTU calendar leave estimates",()=>{
  const input={...base,today:"2027-01-24",start:"2027-01-25",end:"2027-01-25",useKtuCalendar:true};
  it("excludes recurring classes in CV camp but preserves the default saved schedule",()=>{
    expect(projectTimetableLeave(input)).toMatchObject({kind:"ready",sessions:0,calendarExcludedDays:1});
    expect(projectTimetableLeave({...input,useKtuCalendar:false})).toMatchObject({kind:"ready",sessions:2});
    expect(projectTimetableLeave({...input,start:"2027-02-01",end:"2027-02-01"})).toMatchObject({kind:"ready",sessions:2,calendarExcludedDays:0});
  });
  it("preserves saved extra classes on unnumbered dates and personal holiday precedence",()=>{
    const extra:DatedException={id:"e",type:"extra",exception_date:input.start,student_subject_id:"lab",start_period:1,end_period:3,reason:null};
    const holiday:DatedException={...extra,id:"h",type:"holiday",student_subject_id:null,start_period:null,end_period:null};
    expect(projectTimetableLeave({...input,exceptions:[extra]})).toMatchObject({kind:"ready",sessions:1});
    expect(projectTimetableLeave({...input,exceptions:[extra,holiday]})).toMatchObject({kind:"ready",sessions:0,holidays:1});
  });
  it("does not apply this calendar outside the published window or relax existing limits",()=>{
    expect(projectTimetableLeave({...input,today:"2026-12-29",start:"2026-12-30",end:"2026-12-30"})).toMatchObject({kind:"invalid"});
    expect(projectTimetableLeave({...input,semesterEnd:"2027-01-24"})).toMatchObject({kind:"invalid"});
    expect(projectTimetableLeave({...input,end:"2027-05-05"})).toMatchObject({kind:"invalid"});
  });
});
