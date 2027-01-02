import {describe,expect,it} from "vitest";
import {formatAttendancePercentage,countsFor,intelligence,subjectIntelligence,attendanceLevel,simulate,periodUnits,parseMarks,readMarks,readBaseline,readCorrection} from "./attendance";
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
 it("classifies subject attendance using unrounded exact boundaries",()=>{
  const cases=[[0,0,"not_started"],[0,10,"critical"],[5999,10000,"critical"],[6,10,"below_minimum"],[7499,10000,"below_minimum"],[3,4,"threshold_met"],[8499,10000,"threshold_met"],[17,20,"excellent"],[10,10,"excellent"]] as const;
  for(const [attended,total,level] of cases)expect(attendanceLevel({attended,total})).toBe(level);
 });
 it("evaluates independent reference and configured targets without duplicates",()=>{
  const info=subjectIntelligence({attended:34,total:40},90);
  expect(info.missed).toBe(6);
  expect(info.level).toBe("excellent");
  expect(info.targets.map(({target,safe,recovery})=>({target,safe,recovery}))).toEqual([{target:75,safe:5,recovery:0},{target:85,safe:0,recovery:0},{target:90,safe:0,recovery:20}]);
  expect(subjectIntelligence({attended:3,total:4},75).targets.map(t=>t.target)).toEqual([75,85]);
  expect(subjectIntelligence({attended:3,total:4},85).targets).toHaveLength(2);
  expect(subjectIntelligence({attended:3,total:4},100).targets.at(-1)?.recovery).toBeNull();
  expect(subjectIntelligence({attended:0,total:0},90).targets.every(t=>t.meets===null&&t.percentage===null)).toBe(true);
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
  expect(readBaseline(f,"2026-12-09")?.attended).toBe(3);
  f.set("official_percentage","75.00");expect(readBaseline(f,"2026-12-09")?.attended).toBe(3);
  f.set("official_percentage","80");expect(readBaseline(f,"2026-12-09")).toBeNull();
  f.set("official_percentage","75");f.append("official_percentage","75");expect(readBaseline(f,"2026-12-09")).toBeNull();
  f.set("official_percentage","");expect(readBaseline(f,"2026-12-09")?.attended).toBe(3);
  f.set("attended","5");expect(readBaseline(f,"2026-12-09")).toBeNull();
  const q=form({semester_id:sem,subject_id:subject,attendance_id:key,status:"absent",reason:"  Wrong outcome  ",confirm_correction:"yes"});
  expect(readCorrection(q,false)?.reason).toBe("Wrong outcome");q.set("reason"," ");expect(readCorrection(q,true)).toBeNull();
 });
});

describe("AI-01 exact attendance boundaries",()=>{
 it("never displays a rounded-up threshold",()=>{
  expect(formatAttendancePercentage({attended:74999,total:100000})).toBe("74.99%");
  expect(formatAttendancePercentage({attended:84999,total:100000})).toBe("84.99%");
  expect(formatAttendancePercentage({attended:99999,total:100000})).toBe("99.99%");
  expect(formatAttendancePercentage({attended:3,total:4})).toBe("75.00%");
  expect(formatAttendancePercentage({attended:0,total:0})).toBe("Not started");
 });
 it("checks maximal safe absences and minimal recovery across integer and decimal targets",()=>{
  for(const target of [75,75.25,80,85,99.99,100]){
   const bps=Math.round(target*100);
   for(let total=1;total<=40;total++)for(let attended=0;attended<=total;attended++){
    const result=intelligence({attended,total},target);
    const meets=(a:number,t:number)=>a*10000>=t*bps;
    if(result.meets){
     if(!meets(attended,total+result.safe)||meets(attended,total+result.safe+1))throw new Error("Safe absence boundary incorrect");
    }else{
     if(result.safe!==0)throw new Error("Unsafe absence allowance");
     if(target===100){if(result.recovery!==null)throw new Error("Impossible recovery");}
     else{
      const n=result.recovery!;
      if(n<1||!meets(attended+n,total+n)||meets(attended+n-1,total+n-1))throw new Error("Recovery boundary incorrect");
     }
    }
   }
  }
 });
});

describe("AI-02 read-only future scenarios",()=>{
 it("uses counted units for both attendance modes without modifying the source",()=>{
  const source={attended:14,total:20};
  expect(periodUnits({start_period:2,end_period:4},"per_period")).toBe(3);
  expect(periodUnits({start_period:2,end_period:4},"per_session")).toBe(1);
  const period=simulate(source,3,0,75);
  const session=simulate(source,1,0,75);
  expect(period).toMatchObject({attended:17,total:23,meets:false,recovery:1});
  expect(session).toMatchObject({attended:15,total:21,meets:false,recovery:3});
  expect(source).toEqual({attended:14,total:20});
 });
 it("keeps unassessed zero, unreachable 100%, and exact threshold distinct",()=>{
  expect(simulate({attended:0,total:0},0,0,75)).toMatchObject({percentage:null,meets:null});
  expect(simulate({attended:9,total:10},0,0,100)).toMatchObject({meets:false,recovery:null});
  expect(simulate({attended:3,total:4},0,0,75)).toMatchObject({meets:true,safe:0});
  expect(simulate({attended:3,total:4},0,1,75)).toMatchObject({meets:false,recovery:3});
 });
 it("rejects invalid or excessive simulation input",()=>{
  const counts={attended:3,total:4};
  for(const n of [-1,1.5,NaN,Infinity,10001]){
   expect(simulate(counts,n,0,75)).toBeNull();
   expect(simulate(counts,0,n,75)).toBeNull();
  }
 });
});
