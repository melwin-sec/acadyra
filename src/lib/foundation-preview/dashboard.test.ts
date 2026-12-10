import {describe,expect,it} from "vitest";
import {summarizeDashboard,type DashboardRow,type DashboardSubject,type DashboardBaseline} from "./dashboard";
import type {Entry,ScheduleException} from "./timetable";
const subjects:DashboardSubject[]=[
 {id:"math",name:"Mathematics",code:"M",attendance_target:75,counting_mode:"per_period"},
 {id:"lab",name:"Laboratory",code:"L",attendance_target:85,counting_mode:"per_session"},
 {id:"new",name:"New subject",code:null,attendance_target:75,counting_mode:"per_period"}
];
const date="2026-12-07";
const row:DashboardRow={student_subject_id:"math",attendance_date:date,start_period:1,end_period:1,status:"present",units:1,voided_at:null};
const baseline:DashboardBaseline={student_subject_id:"math",cutoff_date:"2026-12-06",attended_classes:3,total_classes:4};
const week:Entry[]=[{subject_id:"math",day:1,start_period:1,end_period:1},{subject_id:"lab",day:1,start_period:2,end_period:4}];
describe("integrated dashboard",()=>{
 it("does not count planned classes or assess targets without recorded units",()=>{
  const d=summarizeDashboard(subjects,[],[],week,[],date);
  expect(d.summaries.every(s=>s.percentage===null&&s.level==="not_started")).toBe(true);expect(d).not.toHaveProperty("percentage");expect(d).not.toHaveProperty("totals");expect(d.markedPlanned).toBe(0);expect(d.unmeasured).toBe(3);expect(d.below).toBe(0);expect(d.planned.map(e=>e.outcome)).toEqual(["unrecorded","unrecorded"]);
 });
 it("combines inclusive baseline, later actuals and legacy statuses, not replacement subjects",()=>{
  const d=summarizeDashboard(subjects,[row,{...row,attendance_date:"2026-12-06"},{...row,student_subject_id:"lab",status:"absent",start_period:2,end_period:4},{...row,student_subject_id:"old",units:100},{...row,status:"late",attendance_date:"2026-12-08"},{...row,voided_at:date},{...row,status:"excused",units:0}],[baseline],week,[],date);
  expect(d.summaries.map(s=>({id:s.id,attended:s.attended,total:s.total,missed:s.missed}))).toEqual([{id:"math",attended:5,total:6,missed:1},{id:"lab",attended:0,total:1,missed:1},{id:"new",attended:0,total:0,missed:0}]);expect(d.below).toBe(1);expect(d.unmeasured).toBe(1);expect(d.overlap).toBe(true);
  expect(d.summaries.find(s=>s.id==="lab")?.recovery).toBe(6);
 });
 it("distinguishes exact match, occupied period and baseline coverage",()=>{
  const old={...row,student_subject_id:"old",start_period:2,end_period:4};
  const d=summarizeDashboard(subjects,[row,old],[],week,[],date);
  expect(d.planned.map(e=>e.outcome)).toEqual(["present","review"]);expect(d.markedPlanned).toBe(1);
  expect(summarizeDashboard(subjects,[],[{...baseline,cutoff_date:date}],week,[],date).planned[0].outcome).toBe("baseline");
 });
 it("applies holidays and cancellation/replacement without changing actuals",()=>{
  const holiday:ScheduleException={id:"holiday",type:"holiday",student_subject_id:null,start_period:null,end_period:null,reason:null};
  const d=summarizeDashboard(subjects,[row],[],week,[holiday],date);
  expect(d.planned).toEqual([]);expect(d.holiday).toBe(true);expect(d.recordedToday).toBe(1);expect(d.summaries.find(s=>s.id==="math")).toMatchObject({attended:1,total:1,percentage:100});expect(d.markedPlanned).toBe(0);
  const cancellation={...holiday,type:"cancelled",student_subject_id:"lab",start_period:2,end_period:4};
  const extra={...holiday,id:"extra",type:"extra",student_subject_id:"new",start_period:2,end_period:3};
  expect(summarizeDashboard(subjects,[],[],week,[cancellation,extra],date).planned.map(e=>e.subject_id)).toEqual(["math","new"]);
 });
});
