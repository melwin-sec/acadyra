import {describe,expect,it} from "vitest";
import {countsFor,intelligence,simulate,periodUnits,parseMarks,readMarks,readBaseline,readCorrection} from "./attendance";
const sem="10000000-0000-0000-0000-000000000001",subject="10000000-0000-0000-0000-000000000002",key="10000000-0000-0000-0000-000000000003",other="10000000-0000-0000-0000-000000000004";
const entry={subject_id:subject,request_key:key,start_period:2,end_period:4,status:"present",source:"manual"};
function form(values:Record<string,string>){const f=new FormData();for(const [k,v] of Object.entries(values))f.set(k,v);return f;}
describe("foundation attendance",()=>{
 it("uses inclusive baselines, late as present, excludes cancelled/excused/voided",()=>{
  const row={attendance_date:"2026-12-02",status:"present",units:3,voided_at:null};
  expect(countsFor([row,{...row,attendance_date:"2026-12-01"},{...row,status:"late",units:1},{...row,status:"absent",units:2},{...row,status:"cancelled",units:0},{...row,status:"excused",units:0},{...row,voided_at:"2026-12-03"}],{cutoff_date:"2026-12-01",total_classes:4,attended_classes:3})).toEqual({attended:7,total:10});
 });
 it("handles exact targets and safe misses",()=>{
  expect(intelligence({attended:3,total:4},75)).toEqual({percentage:75,meets:true,safe:0,recovery:0});
  expect(intelligence({attended:9,total:10},75).safe).toBe(2);
  expect(intelligence({attended:7999,total:10000},80).meets).toBe(false);
 });
 it("calculates recovery, including impossible 100% and no data",()=>{
  expect(intelligence({attended:7,total:10},75).recovery).toBe(2);
  expect(intelligence({attended:9,total:10},100).recovery).toBeNull();
  expect(intelligence({attended:0,total:0},75)).toEqual({percentage:null,meets:null,safe:0,recovery:0});
  expect(intelligence({attended:5,total:7},75.25).recovery).toBe(2);
 });
 it("simulates without changing original counts",()=>{
  const c={attended:7,total:10};
  expect(simulate(c,2,0,75)?.percentage).toBe(75);
  expect(simulate(c,0,1,75)?.meets).toBe(false);
  expect(simulate(c,-1,0,75)).toBeNull();expect(simulate(c,1.5,0,75)).toBeNull();
  expect(c).toEqual({attended:7,total:10});
  expect(periodUnits(entry,"per_session")).toBe(1);expect(periodUnits(entry,"per_period")).toBe(3);
 });
 it("rejects overlapping and duplicate-key batches, unsupported outcomes and invalid spans",()=>{
  expect(parseMarks([entry,{...entry,request_key:other,start_period:5,end_period:5,status:"absent"}])).toHaveLength(2);
  expect(parseMarks([entry,{...entry,request_key:other,start_period:4}])).toBeNull();
  expect(parseMarks([entry,{...entry,start_period:5,end_period:5}])).toBeNull();
  for(const bad of [{...entry,status:"late"},{...entry,source:"legacy"},{...entry,start_period:0},{...entry,end_period:8}])expect(parseMarks([bad])).toBeNull();
 });
 it("requires explicit confirmation and disallows future or malformed dates",()=>{
  const f=form({semester_id:sem,date:"2026-12-09",entries:JSON.stringify([entry])});
  expect(readMarks(f,"2026-12-09")).toBeNull();f.set("confirm_marks","yes");
  expect(readMarks(f,"2026-12-09")?.entries).toEqual([entry]);
  f.set("date","2026-12-10");expect(readMarks(f,"2026-12-09")).toBeNull();
  f.set("date","2026-02-30");expect(readMarks(f,"2026-12-09")).toBeNull();
 });
 it("validates baseline totals and audited correction confirmations",()=>{
  const f=form({semester_id:sem,subject_id:subject,cutoff_date:"2026-12-08",total:"4",attended:"3",reason:"",confirm_baseline:"yes"});
  expect(readBaseline(f,"2026-12-09")?.attended).toBe(3);f.set("attended","5");expect(readBaseline(f,"2026-12-09")).toBeNull();
  const q=form({semester_id:sem,subject_id:subject,attendance_id:key,status:"absent",reason:"  Wrong outcome  ",confirm_correction:"yes"});
  expect(readCorrection(q,false)?.reason).toBe("Wrong outcome");q.set("reason"," ");expect(readCorrection(q,true)).toBeNull();
 });
});
