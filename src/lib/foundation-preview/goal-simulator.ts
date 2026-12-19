import {simulate,type Counts} from "./attendance";
export type GoalScenario={id:"all_attended"|"some_missed"|"all_missed";label:string;attended:number;missed:number};
/** Compare the same future counted-unit horizon without altering recorded attendance. */
export function compareAttendanceGoals(counts:Counts,target:number,futureUnits:number,plannedMisses:number){
 if(!Number.isSafeInteger(futureUnits)||futureUnits<0||futureUnits>10000)return null;
 if(!Number.isSafeInteger(plannedMisses)||plannedMisses<0||plannedMisses>futureUnits)return null;
 if(!Number.isFinite(target)||target<=0||target>100)return null;
 const scenarios:GoalScenario[]=[
  {id:"all_attended",label:"Attend all",attended:futureUnits,missed:0},
  {id:"some_missed",label:"Planned absences",attended:futureUnits-plannedMisses,missed:plannedMisses},
  {id:"all_missed",label:"Miss all",attended:0,missed:futureUnits}
 ];
 return scenarios.map(s=>({...s,result:simulate(counts,s.attended,s.missed,target)!}));
}
