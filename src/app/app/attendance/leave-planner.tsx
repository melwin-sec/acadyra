"use client";
import {useState} from "react";
import {planLeave} from "@/lib/foundation-preview/leave-planner";
import {formatAttendancePercentage,type Counts} from "@/lib/foundation-preview/attendance";

export default function LeavePlanner({counts,target,countingMode,embedded=false}:{counts:Counts;target:number;countingMode:"per_period"|"per_session";embedded?:boolean}){
 const [missed,setMissed]=useState("0");
 const unit=countingMode==="per_session"?"sessions":"periods";
 const valid=/^\d{1,5}$/.test(missed)&&Number(missed)<=10000;
 const plan=valid?planLeave(counts,Number(missed),target):null;
 const Panel=embedded?"section":"details";
 return <Panel className="attendance-panel attendance-scenario space-y-2" aria-label="Smart leave planner">
  {embedded?<h3 className="font-semibold">Smart leave planner (advisory)</h3>:<summary className="cursor-pointer font-semibold">Smart leave planner (advisory)</summary>}
  <div className="space-y-3 pt-3 text-sm">
   <p>Check the attendance impact of missing future counted {unit}. This does not submit leave, change attendance or account for approved leave exemptions.</p>
   <label className="block space-y-1">Planned missed {unit}
    <input className="attendance-field" type="number" min="0" max="10000" step="1" inputMode="numeric" aria-invalid={!valid} value={missed} onChange={e=>setMissed(e.target.value)}/>
   </label>
   <button type="button" className="attendance-scenario-reset underline" onClick={()=>setMissed("0")}>Reset leave plan</button>
   {plan?<div role="status" aria-live="polite" className="attendance-scenario-result space-y-2">
    <p><strong>After planned absence: {formatAttendancePercentage(plan.projected)}</strong> ({plan.projected.attended}/{plan.projected.total} counted {unit})</p>
    <ul className="space-y-2">{plan.targets.map(t=><li key={t.target}>
     <strong>{t.target}% {t.target===target?"configured target":"reference target"}</strong>: {t.meets===null?"Not assessed":t.meets?`Target met; ${t.safe} more counted ${unit} could be missed.`:t.recovery===null?"Target cannot be recovered through future attendance alone.":`Below target; attend ${t.recovery} more counted ${unit} without misses to recover.`}
    </li>)}</ul>
    <p className="text-xs">Calculations assume future missed units count as absences. Actual university leave approval, condonation and examination eligibility are determined separately.</p>
   </div>:<p role="alert">Enter a whole number from 0 to 10,000.</p>}
  </div>
 </Panel>;
}
