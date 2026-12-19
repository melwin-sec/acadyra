import {describe,it,expect} from "vitest";
import {attendanceProvenance} from "./attendance-provenance";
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
});
