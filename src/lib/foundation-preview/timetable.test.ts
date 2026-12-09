import {describe,expect,it} from "vitest";
import {validDate,todayIndia,dayOfWeek,parseEntries,parseTimings,readWeek,readTimings,readException,readDeleteException,effectiveSchedule,type Entry,type ScheduleException} from "./timetable";
const sem="10000000-0000-0000-0000-000000000001", subject="10000000-0000-0000-0000-000000000002", other="10000000-0000-0000-0000-000000000003";
const lab:Entry={subject_id:subject,day:7,start_period:2,end_period:4};
const free:Entry={subject_id:other,day:7,start_period:5,end_period:5};
function form(fields:Record<string,string>) {const f=new FormData();for(const [k,v] of Object.entries(fields))f.set(k,v);return f;}
describe("foundation timetable",()=>{
 it("uses ISO weekdays and India calendar dates, rejects invalid dates",()=>{
   expect(dayOfWeek("2026-12-06")).toBe(7);expect(dayOfWeek("2026-12-07")).toBe(1);
   expect(validDate("2024-02-29")).toBe(true);expect(validDate("2026-02-29")).toBe(false);expect(validDate("2026-2-1")).toBe(false);
   expect(todayIndia(new Date("2026-12-08T19:00:00Z"))).toBe("2026-12-09");
 });
 it("allows adjacent periods, weekends and multi-period classes but rejects overlaps",()=>{
   expect(parseEntries([free,lab])).toEqual([lab,free]);
   expect(parseEntries([lab,{...free,start_period:4}])).toBeNull();
   expect(parseEntries([{...lab,end_period:8}])).toBeNull();
   expect(parseEntries([{...lab,day:0}])).toBeNull();
   expect(parseEntries([{...lab,start_period:4,end_period:3}])).toBeNull();
   expect(parseEntries([{...lab,subject_id:"bad"}])).toBeNull();
 });
 it("requires snapshot and explicit confirmation for clearing a week",()=>{
   const f=form({semester_id:sem,entries:"[]",expected_ids:JSON.stringify([other])});
   expect(readWeek(f)).toBeNull();f.set("confirm_empty","yes");
   expect(readWeek(f)).toEqual({semester_id:sem,entries:[],expected_ids:[other]});
   f.set("expected_ids",JSON.stringify([other,other]));expect(readWeek(f)).toBeNull();
 });
 it("rejects partial, reversed and overlapping timings and allows gaps",()=>{
   expect(parseTimings({"1":{start:"09:00",end:"10:00"},"3":{start:"11:00",end:"12:00"}})).not.toBeNull();
   for(const v of [{"1":{start:"09:00",end:""}},{"1":{start:"10:00",end:"09:00"}},{"1":{start:"09:00",end:"10:00"},"2":{start:"09:30",end:"10:30"}},{"8":{start:"09:00",end:"10:00"}}])expect(parseTimings(v)).toBeNull();
   const f=form({semester_id:sem,expected_timings:"null"});for(let p=1;p<=7;p++){f.set("start_"+p,"");f.set("end_"+p,"");}
   expect(readTimings(f)).toEqual({semester_id:sem,timings:null,expected_timings:null});
   f.set("start_1","09:00");expect(readTimings(f)).toBeNull();
 });
 it("validates exception inputs and explicit removal",()=>{
   const f=form({semester_id:sem,date:"2026-12-06",type:"holiday",reason:" Campus closed ",subject_id:subject});
   expect(readException(f)).toEqual({semester_id:sem,date:"2026-12-06",type:"holiday",reason:"Campus closed",subject_id:null,start_period:null,end_period:null});
   f.set("type","extra");expect(readException(f)).toBeNull();f.set("start_period","2");f.set("end_period","4");expect(readException(f)?.subject_id).toBe(subject);
   f.set("date","2026-02-30");expect(readException(f)).toBeNull();
   const d=form({semester_id:sem,exception_id:other});expect(readDeleteException(d)).toBeNull();d.set("confirm_delete","yes");expect(readDeleteException(d)).toEqual({semester_id:sem,exception_id:other});
 });
 it("derives effective classes without mutating weekly entries",()=>{
   const cancel:ScheduleException={id:sem,type:"cancelled",student_subject_id:subject,start_period:2,end_period:4,reason:null};
   const extra:ScheduleException={id:other,type:"extra",student_subject_id:other,start_period:2,end_period:3,reason:null};
   const result=effectiveSchedule([lab,free],[cancel,extra],"2026-12-06");
   expect(result.cancelled).toEqual([lab]);expect(result.planned.map(e=>[e.start_period,e.kind])).toEqual([[2,"extra"],[5,"regular"]]);
   expect(effectiveSchedule([lab,free],[],"2026-12-07").planned).toEqual([]);
   expect(effectiveSchedule([lab],[{...cancel,type:"holiday",student_subject_id:null,start_period:null,end_period:null}],"2026-12-06").planned).toEqual([]);
   expect(lab.end_period).toBe(4);
 });
});
