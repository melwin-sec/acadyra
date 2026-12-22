"use client";
import {useState} from "react";
import {simulate,formatAttendancePercentage,type Counts} from "@/lib/foundation-preview/attendance";

export default function Prediction({counts,target,countingMode}:{counts:Counts;target:number;countingMode:"per_period"|"per_session"}){
 const [present,setPresent]=useState("0"),[absent,setAbsent]=useState("0");
 const valid=/^\d{1,5}$/;
 const result=valid.test(present)&&valid.test(absent)?simulate(counts,Number(present),Number(absent),target):null;
 const field="attendance-field";
 const unit=countingMode==="per_session"?"sessions":"periods";
 return <section className="attendance-prediction attendance-scenario space-y-3" aria-label="Attendance prediction">
  <h3 className="font-semibold">Future attendance simulation</h3>
  <p className="text-sm">Scenario only — saved attendance stays unchanged. Enter future counted {unit}, not calendar days. Planned timetable entries are not automatically counted.</p>
  <p className="text-sm">Current: {formatAttendancePercentage(counts)} ({counts.attended}/{counts.total} counted {unit}) · Target: {target}%</p>
  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
   <label className="space-y-1">Future attended {unit}<input className={field} type="number" inputMode="numeric" min="0" max="10000" step="1" aria-invalid={!result} value={present} onChange={e=>setPresent(e.target.value)}/></label>
   <label className="space-y-1">Future missed {unit}<input className={field} type="number" inputMode="numeric" min="0" max="10000" step="1" aria-invalid={!result} value={absent} onChange={e=>setAbsent(e.target.value)}/></label>
  </div>
  <button type="button" className="attendance-scenario-reset underline text-sm" onClick={()=>{setPresent("0");setAbsent("0");}}>Reset scenario</button>
  {result?<div className="attendance-prediction-result space-y-2 text-sm" role="status" aria-live="polite">
   <p><strong>Projected attendance: {formatAttendancePercentage(result)}</strong> ({result.attended}/{result.total} {unit})</p>
   <p>{result.meets===null?"No recorded or simulated attendance to assess":result.meets?"At or above target":"Below target"}</p>
   {result.meets!==null&&<p>{result.meets?`You could miss up to ${result.safe} additional counted ${unit} and still meet ${target}%.`:result.recovery===null?`The ${target}% target cannot be reached by attending more ${unit} after missed attendance.`:`Attend at least ${result.recovery} more counted ${unit} without missing any to reach ${target}%.`}</p>}
   <p className="text-xs">These estimates assume all future {unit} count equally under this subject’s current counting mode. They are not an official eligibility determination.</p>
  </div>:<p role="alert">Enter whole numbers from 0 to 10,000 for each field.</p>}
 </section>;
}
