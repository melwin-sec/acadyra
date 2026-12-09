import {countsFor,intelligence,type AttendanceRow,type Baseline} from "./attendance";
import {effectiveSchedule,type Entry,type ScheduleException} from "./timetable";

export type DashboardSubject={id:string;name:string;code:string|null;attendance_target:number;counting_mode:string};
export type DashboardRow=AttendanceRow&{student_subject_id:string;start_period:number|null;end_period:number|null};
export type DashboardBaseline=Baseline&{student_subject_id:string};
export function summarizeDashboard(subjects:DashboardSubject[],rows:DashboardRow[],baselines:DashboardBaseline[],week:Entry[],exceptions:ScheduleException[],date:string){
 const bySubject=new Map<string,DashboardRow[]>();
 for(const row of rows){
  const list=bySubject.get(row.student_subject_id);
  if(list)list.push(row);else bySubject.set(row.student_subject_id,[row]);
 }
 const byBaseline=new Map(baselines.map(b=>[b.student_subject_id,b]));
 const summaries=subjects.map(s=>{
  const own=bySubject.get(s.id)??[],baseline=byBaseline.get(s.id)??null;
  const counts=countsFor(own,baseline);
  return {...s,...counts,...intelligence(counts,s.attendance_target),overlap:!!baseline&&own.some(e=>!e.voided_at&&e.attendance_date<=baseline.cutoff_date)};
 });
 const totals=summaries.reduce((a,s)=>({attended:a.attended+s.attended,total:a.total+s.total}),{attended:0,total:0});
 const effective=effectiveSchedule(week,exceptions,date);
 const actual=rows.filter(e=>e.attendance_date===date&&!e.voided_at);
 // Occupancy alone is not proof of a match: manual records and old timetable
 // entries may cover the same periods but refer to a different subject.
 const planned=effective.planned.map(e=>{
  const exact=actual.find(a=>a.student_subject_id===e.subject_id&&a.start_period===e.start_period&&a.end_period===e.end_period);
  const occupied=actual.some(a=>a.start_period===null||a.end_period===null||a.start_period<=e.end_period&&a.end_period>=e.start_period);
  const covered=byBaseline.get(e.subject_id);
  return {...e,outcome:exact?exact.status:covered&&date<=covered.cutoff_date?"baseline":occupied?"review":"unrecorded"};
 });
 return {summaries,totals,percentage:totals.total?totals.attended/totals.total*100:null,below:summaries.filter(s=>s.meets===false).length,unmeasured:summaries.filter(s=>s.meets===null).length,overlap:summaries.some(s=>s.overlap),holiday:effective.holiday,planned,recordedToday:actual.length};
}
