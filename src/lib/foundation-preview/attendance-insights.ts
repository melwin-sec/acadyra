import {intelligence,type Counts} from "./attendance";
export type InsightInput={id:string;name:string;counts:Counts;target:number;countingMode:"per_period"|"per_session"};
export type InsightKind="unassessed"|"unreachable"|"recover"|"caution"|"stable";
export type AttendanceInsight=InsightInput&{kind:InsightKind;message:string};
/** Explanations are based only on recorded counts, never inferred timetable events. */
export function attendanceInsights(subjects:InsightInput[]):AttendanceInsight[]{
 return subjects.map(s=>{
  const {meets,recovery,safe}=intelligence(s.counts,s.target);
  const unit=s.countingMode==="per_session"?"sessions":"periods";
  let kind:InsightKind;
  let message:string;
  if(meets===null){kind="unassessed";message="No counted attendance recorded yet. Add or verify attendance before planning.";}
  else if(!meets&&recovery===null){kind="unreachable";message="This target cannot be recovered by attending future counted "+unit+" alone. Check applicable institutional rules.";}
  else if(!meets){kind="recover";message="Attend at least "+recovery+" more counted "+unit+" without additional absences to reach the configured target.";}
  else if(safe===0){kind="caution";message="You currently meet the target, but another counted absence would put you below it.";}
  else {kind="stable";message="You meet the configured target. Up to "+safe+" additional counted "+unit+" could be missed before dropping below it.";}
  return {...s,kind,message};
 }).sort((a,b)=>{
  const priority:Record<InsightKind,number>={unreachable:0,recover:1,caution:2,unassessed:3,stable:4};
  return priority[a.kind]-priority[b.kind]||a.name.localeCompare(b.name)||a.id.localeCompare(b.id);
 });
}
