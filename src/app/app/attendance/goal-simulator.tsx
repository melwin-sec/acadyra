"use client";
import {useState} from "react";
import {compareAttendanceGoals} from "@/lib/foundation-preview/goal-simulator";
import {formatAttendancePercentage,type Counts} from "@/lib/foundation-preview/attendance";

export default function GoalSimulator({counts,target,countingMode,embedded=false}:{counts:Counts;target:number;countingMode:"per_period"|"per_session";embedded?:boolean}){
 const [future,setFuture]=useState("4");
 const [missed,setMissed]=useState("1");
 const unit=countingMode==="per_session"?"sessions":"periods";
 const valid=/^\d{1,5}$/.test(future)&&/^\d{1,5}$/.test(missed);
 const scenarios=valid?compareAttendanceGoals(counts,target,Number(future),Number(missed)):null;
 const Panel=embedded?"section":"details";
 return <Panel className="attendance-panel attendance-scenario space-y-2" aria-label="Attendance goal simulator">
  {embedded?<h3 className="font-semibold">Attendance goal simulator</h3>:<summary className="cursor-pointer font-semibold">Attendance goal simulator</summary>}
  <div className="space-y-3 pt-3 text-sm">
   <p>Compare three possible outcomes over the same number of future counted {unit}. These are hypothetical scenarios, not a timetable forecast or a leave request.</p>
   <div className="grid gap-3 sm:grid-cols-2">
    <label className="block space-y-1">Future counted {unit}<input className="attendance-field" type="number" min="0" max="10000" step="1" inputMode="numeric" aria-invalid={!scenarios} value={future} onChange={e=>setFuture(e.target.value)}/></label>
    <label className="block space-y-1">Planned missed {unit}<input className="attendance-field" type="number" min="0" max="10000" step="1" inputMode="numeric" aria-invalid={!scenarios} value={missed} onChange={e=>setMissed(e.target.value)}/></label>
   </div>
   <button type="button" className="attendance-scenario-reset underline" onClick={()=>{setFuture("4");setMissed("1");}}>Reset comparison</button>
   {scenarios?<div role="status" aria-live="polite" className="attendance-scenario-result space-y-3">
    <p>Configured attendance target: <strong>{target}%</strong></p>
    <ul className="attendance-scenario-comparison">{scenarios.map(s=><li key={s.id} className="attendance-scenario-option">
     <strong>{s.label}</strong>
     <p>{formatAttendancePercentage(s.result)}</p>
     <p>{s.result.attended}/{s.result.total} counted {unit}</p>
     <p>{s.result.meets===null?"Not assessed":s.result.meets?"Target met":"Below target"}</p>
    </li>)}</ul>
    <p className="text-xs">Only the entered future units are compared. Actual attendance and university eligibility are not modified or guaranteed.</p>
   </div>:<p role="alert">Enter whole numbers from 0 to 10,000, with planned misses no greater than future units.</p>}
  </div>
 </Panel>;
}
