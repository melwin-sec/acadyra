import {intelligence,simulate,type Counts} from "./attendance";

/** Advisory only: a leave plan counts missed units, never grants leave or changes records. */
export function planLeave(counts:Counts,missedUnits:number,configuredTarget:number){
 if(!Number.isSafeInteger(missedUnits)||missedUnits<0||missedUnits>10000)return null;
 if(!Number.isFinite(configuredTarget)||configuredTarget<=0||configuredTarget>100)return null;
 const projected=simulate(counts,0,missedUnits,configuredTarget);
 if(!projected)return null;
 const targets=[...new Set([75,85,configuredTarget])].sort((a,b)=>a-b).map(target=>({
  target,...intelligence(projected,target)
 }));
 return {projected,targets};
}
