import {describe,it,expect} from "vitest";
import {attendanceProvenance} from "./attendance-provenance";
import {countsFor,type AttendanceRow,type Baseline} from "./attendance";
describe("AI-09 attendance source transparency",()=>{
 it("reports zero-data state without claiming future sessions",()=>{
  expect(attendanceProvenance([],null)).toEqual({counts:{attended:0,total:0},baselineAttended:0,baselineTotal:0,recordedPresent:0,recordedAbsent:0,ignoredRows:0,hasBaseline:false});
 });
 it("does not alter inputs or attendance totals",()=>{
  const rows=[] as Parameters<typeof attendanceProvenance>[0];
  const result=attendanceProvenance(rows,null);
  expect(result.counts).toEqual({attended:0,total:0});
  expect(rows).toEqual([]);
 });
 it("combines baseline with post-cutoff present, late and absent units only",()=>{
  const baseline:Baseline={cutoff_date:"2026-11-01",total_classes:20,attended_classes:16};
  const rows:AttendanceRow[]=[
   {attendance_date:"2026-11-01",status:"present",units:2,voided_at:null},
   {attendance_date:"2026-11-02",status:"present",units:2,voided_at:null},
   {attendance_date:"2026-11-03",status:"late",units:1,voided_at:null},
   {attendance_date:"2026-11-04",status:"absent",units:3,voided_at:null},
   {attendance_date:"2026-11-05",status:"cancelled",units:4,voided_at:null},
   {attendance_date:"2026-11-06",status:"absent",units:5,voided_at:"2026-11-07T00:00:00Z"}
  ];
  const result=attendanceProvenance(rows,baseline);
  expect(result).toMatchObject({
   counts:{attended:19,total:26},baselineAttended:16,baselineTotal:20,
   recordedPresent:3,recordedAbsent:3,ignoredRows:2,hasBaseline:true
  });
  expect(result.counts).toEqual(countsFor(rows,baseline));
  expect(rows[0].status).toBe("present");
  expect(baseline.total_classes).toBe(20);
 });
 it("excludes all rows on or before the cutoff, including corrected statuses",()=>{
  const baseline:Baseline={cutoff_date:"2026-10-10",total_classes:5,attended_classes:4};
  const rows:AttendanceRow[]=[
   {attendance_date:"2026-10-09",status:"absent",units:1,voided_at:null},
   {attendance_date:"2026-10-10",status:"late",units:2,voided_at:null},
   {attendance_date:"2026-10-11",status:"present",units:1,voided_at:null}
  ];
  const result=attendanceProvenance(rows,baseline);
  expect(result).toMatchObject({counts:{attended:5,total:6},recordedPresent:1,recordedAbsent:0,ignoredRows:2});
  expect(result.counts).toEqual(countsFor(rows,baseline));
 });
 it("uses the corrected status of active rows and excludes voided records",()=>{
  const rows:AttendanceRow[]=[
   {attendance_date:"2026-12-01",status:"absent",units:2,voided_at:null},
   {attendance_date:"2026-12-02",status:"present",units:1,voided_at:"2026-12-03T00:00:00Z"},
   {attendance_date:"2026-12-04",status:"late",units:3,voided_at:null},
   {attendance_date:"2026-12-05",status:"cancelled",units:2,voided_at:null}
  ];
  const result=attendanceProvenance(rows,null);
  expect(result).toMatchObject({counts:{attended:3,total:5},recordedPresent:3,recordedAbsent:2,ignoredRows:1});
  expect(result.counts).toEqual(countsFor(rows,null));
 });
 it("preserves totals for session-sized and multi-period rows",()=>{
  for(const units of [1,2,4,7]){
   const rows:AttendanceRow[]=[
    {attendance_date:"2026-12-10",status:"present",units,voided_at:null},
    {attendance_date:"2026-12-11",status:"absent",units,voided_at:null}
   ];
   const result=attendanceProvenance(rows,null);
   expect(result.counts).toEqual({attended:units,total:units*2});
   expect(result.recordedPresent+result.recordedAbsent).toBe(result.counts.total);
  }
 });

});
