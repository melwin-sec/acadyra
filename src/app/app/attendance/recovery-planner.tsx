"use client";
import {useState} from "react";
import {recoveryForecast} from "@/lib/foundation-preview/recovery-planner";
import {formatAttendancePercentage,type Counts} from "@/lib/foundation-preview/attendance";

export default function RecoveryPlanner({counts,target,countingMode,embedded=false}:{counts:Counts;target:number;countingMode:"per_period"|"per_session";embedded?:boolean}){
 const [available,setAvailable]=useState("0");
 const unit=countingMode==="per_session"?"sessions":"periods";
 const valid=/^\d{1,5}$/.test(available)&&Number(available)<=10000;
 const plan=valid?recoveryForecast(counts,target,Number(available)):null;
 const Panel=embedded?"section":"details";
 return <Panel className="attendance-panel attendance-scenario space-y-2" aria-label="Attendance recovery planner">
  {embedded?<h3 className="font-semibold">Attendance recovery planner</h3>:<summary className="cursor-pointer font-semibold">Attendance recovery planner</summary>}
  <div className="space-y-3 pt-3 text-sm">
   <p>Estimate recovery by attending every remaining counted {unit}. Enter an estimate of future available {unit}; timetable entries are not automatically counted.</p>
   <label className="block space-y-1">Remaining available {unit}
    <input className="attendance-field" type="number" inputMode="numeric" min="0" max="10000" step="1" aria-invalid={!valid} value={available} onChange={e=>setAvailable(e.target.value)}/>
   </label>
   <button type="button" className="attendance-scenario-reset underline" onClick={()=>setAvailable("0")}>Reset recovery plan</button>
   {plan?<div role="status" aria-live="polite" className="attendance-scenario-result space-y-2">
    <p>Configured target: <strong>{target}%</strong></p>
    <p>Minimum uninterrupted attendance needed: <strong>{plan.required===null?"Unattainable":plan.required+" counted "+unit}</strong></p>
    <p>Best-case projected attendance: <strong>{formatAttendancePercentage(plan.best)}</strong> ({plan.best.attended}/{plan.best.total})</p>
    <p>{plan.achievable===null?"No recorded attendance to assess yet.":plan.achievable?"Target is achievable within this estimate if all remaining units are attended.":plan.required===null?"A 100% target cannot be recovered after a counted absence.":`Target cannot be reached within this estimate; at least ${plan.shortfall} additional attended ${unit} would be needed.`}</p>
    <p className="text-xs">Advisory only. Future classes, exemptions and university examination eligibility are not guaranteed.</p>
   </div>:<p role="alert">Enter a whole number from 0 to 10,000.</p>}
  </div>
 </Panel>;
}
