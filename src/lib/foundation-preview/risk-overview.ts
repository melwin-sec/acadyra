import {intelligence,type Counts} from "./attendance";
export type RiskPriority="unreachable"|"needs_recovery"|"not_started"|"on_target";
export type RiskInput={id:string;name:string;counts:Counts;target:number};
/** Deterministic, read-only triage; a risk indicator is not an eligibility verdict. */
export function attendanceRiskOverview(subjects:RiskInput[]){
 return subjects.map(subject=>{
  const {counts,target}=subject;
  const info=intelligence(counts,target);
  const priority:RiskPriority=info.meets===null?"not_started":info.meets?"on_target":info.recovery===null?"unreachable":"needs_recovery";
  return {...subject,priority,recovery:info.recovery,safe:info.safe,meets:info.meets};
 }).sort((a,b)=>{
  const order={unreachable:0,needs_recovery:1,not_started:2,on_target:3};
  const delta=order[a.priority]-order[b.priority];
  if(delta)return delta;
  if(a.priority==="needs_recovery"&&b.priority==="needs_recovery"&&a.recovery!==b.recovery)return (b.recovery??0)-(a.recovery??0);
  return a.name.localeCompare(b.name)||a.id.localeCompare(b.id);
 });
}
