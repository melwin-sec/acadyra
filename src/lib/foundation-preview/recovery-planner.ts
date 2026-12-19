import {intelligence,simulate,type Counts} from "./attendance";

/** Read-only recovery forecast; never assumes future timetable sessions are completed. */
export function recoveryForecast(counts:Counts,target:number,availableUnits:number){
 if(!Number.isSafeInteger(availableUnits)||availableUnits<0||availableUnits>10000)return null;
 if(!Number.isFinite(target)||target<=0||target>100)return null;
 const now=intelligence(counts,target);
 const best=simulate(counts,availableUnits,0,target);
 if(!best)return null;
 const required=now.recovery;
 return {
  now,best,required,availableUnits,
  achievable:now.meets===null?null:now.meets?true:required!==null&&required<=availableUnits,
  shortfall:required===null?null:Math.max(0,required-availableUnits)
 };
}
