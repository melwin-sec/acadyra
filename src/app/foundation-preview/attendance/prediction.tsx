"use client";
import {useState} from "react";
import {simulate,type Counts} from "@/lib/foundation-preview/attendance";
export default function Prediction({counts,target}:{counts:Counts;target:number}){
 const [present,setPresent]=useState("0"),[absent,setAbsent]=useState("0");
 const result=/^\d{1,5}$/.test(present)&&/^\d{1,5}$/.test(absent)?simulate(counts,Number(present),Number(absent),target):null;
 const field="min-w-0 w-full rounded-lg border border-current/30 bg-transparent p-2";
 return <div className="space-y-2 border-t border-current/20 pt-3">
  <h4 className="font-semibold">Future attendance simulation</h4>
  <p className="text-sm">Enter future counted units, not calendar days. This scenario does not change saved attendance.</p>
  <div className="grid grid-cols-2 gap-2">
   <label>Future attended units<input className={field} type="number" min="0" max="10000" step="1" value={present} onChange={e=>setPresent(e.target.value)}/></label>
   <label>Future missed units<input className={field} type="number" min="0" max="10000" step="1" value={absent} onChange={e=>setAbsent(e.target.value)}/></label>
  </div>
  {result?<div className="text-sm" role="status">Projected attendance: {result.percentage===null?"No counted attendance":result.percentage.toFixed(2)+"%"} ({result.attended}/{result.total}) · {result.meets===null?"No target assessment":result.meets?"At or above target":"Below target"}<p>Recovery units: {result.recovery===null?"Unattainable":result.recovery} · Safe missed units: {result.safe}</p></div>:<p role="alert">Enter whole numbers from 0 to 10,000.</p>}
 </div>;
}
