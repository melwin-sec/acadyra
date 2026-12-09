"use client";
import {useState} from "react";
import {PERIODS} from "@/lib/foundation-preview/timetable";
import {periodUnits,type MarkEntry,type MarkStatus} from "@/lib/foundation-preview/attendance";
import {markDay} from "./actions";

type Subject={id:string;name:string;code:string|null;counting_mode:string};
type Planned={subject_id:string;start_period:number;end_period:number};
type Draft=Omit<MarkEntry,"status">&{status:MarkStatus|""};
type Occupied={start_period:number|null;end_period:number|null};
const field="min-w-0 w-full rounded-lg border border-current/30 bg-transparent p-2";
const button="rounded-lg border border-current/40 px-3 py-2 font-medium disabled:opacity-50";
const statuses=["present","absent","cancelled"] as const;
function intersects(a:{start_period:number;end_period:number},b:Occupied){return b.start_period===null||b.end_period===null||a.start_period<=b.end_period&&b.start_period<=a.end_period;}
export default function MarkEditor({semesterId,date,subjects,planned,occupied,cutoffs}:{semesterId:string;date:string;subjects:Subject[];planned:Planned[];occupied:Occupied[];cutoffs:Record<string,string>}){
 const [draft,setDraft]=useState<Draft[]>([]);
 const [subject,setSubject]=useState("");
 const [start,setStart]=useState(1);
 const [end,setEnd]=useState(1);
 const [confirmed,setConfirmed]=useState(false);
 const [problem,setProblem]=useState("");
 const candidate={subject_id:subject,start_period:start,end_period:end};
 const blocked=(e:Planned)=>!!(cutoffs[e.subject_id]&&date<=cutoffs[e.subject_id])||occupied.some(o=>intersects(e,o))||draft.some(o=>intersects(e,o));
 function add(e:Planned,source:"manual"|"timetable"){
  if(!subjects.some(s=>s.id===e.subject_id)||blocked(e)){setProblem("This class overlaps recorded or draft attendance, or is included in a baseline.");return;}
  const entry:Draft={...e,source,status:"",request_key:crypto.randomUUID()};
  setDraft(old=>[...old,entry].sort((a,b)=>a.start_period-b.start_period));setConfirmed(false);setProblem("");
 }
 function loadDay(){
  const available=planned.filter(e=>!blocked(e)&&subjects.some(s=>s.id===e.subject_id));
  setDraft(old=>[...old,...available.map(e=>({...e,source:"timetable" as const,status:"" as const,request_key:crypto.randomUUID()}))].sort((a,b)=>a.start_period-b.start_period));setConfirmed(false);setProblem("");
 }
 const name=(id:string)=>subjects.find(s=>s.id===id)?.name??"Unavailable subject";
 const complete=draft.length>0&&draft.every(e=>e.status!=="");
 return <section className="space-y-4 rounded-xl border border-current/20 p-4" aria-label="Attendance recording">
   <h2 className="text-xl font-semibold">Record attendance</h2>
   <p className="text-sm">Select actual outcomes yourself. No planned class is marked automatically. All selected records are saved together or rejected together.</p>
   <div className="space-y-2">
    <h3 className="font-semibold">Planned classes</h3>
    {planned.length===0?<p>No effective classes in the timetable. You can record manually below.</p>:<>
      <button type="button" className={button} disabled={!planned.some(e=>!blocked(e))} onClick={loadDay}>Load unrecorded planned classes</button>
      <ul className="space-y-2">{planned.map(e=><li key={e.start_period} className="flex flex-wrap items-center justify-between gap-2"><span>P{e.start_period}–P{e.end_period} · {name(e.subject_id)}</span><button type="button" className={button} disabled={blocked(e)} onClick={()=>add(e,"timetable")}>{blocked(e)?"Unavailable":"Add planned class"}</button></li>)}</ul>
    </>}
   </div>
   <div className="space-y-2 border-t border-current/20 pt-3">
    <h3 className="font-semibold">Manual class</h3>
    <label className="block">Subject<select aria-label="Manual attendance subject" value={subject} onChange={e=>setSubject(e.target.value)} className={field}><option value="">Choose subject</option>{subjects.map(s=><option key={s.id} value={s.id}>{s.name}{s.code?" ("+s.code+")":""}</option>)}</select></label>
    <div className="grid grid-cols-2 gap-2">
     <label>Start period<select aria-label="Manual start period" className={field} value={start} onChange={e=>{const p=Number(e.target.value);setStart(p);setEnd(old=>Math.max(old,p));}}>{PERIODS.map(p=><option key={p} value={p}>{p}</option>)}</select></label>
     <label>End period<select aria-label="Manual end period" className={field} value={end} onChange={e=>setEnd(Number(e.target.value))}>{PERIODS.filter(p=>p>=start).map(p=><option key={p} value={p}>{p}</option>)}</select></label>
    </div>
    <button type="button" className={button} disabled={!subject||blocked(candidate)} onClick={()=>add(candidate,"manual")}>Add manual class</button>
    {subject&&blocked(candidate)&&<p className="text-sm">Selected periods are occupied, or the date is covered by a baseline.</p>}
   </div>
   {problem&&<p role="alert">{problem}</p>}
   <form action={markDay} className="space-y-3 border-t border-current/20 pt-3">
    <input type="hidden" name="semester_id" value={semesterId}/><input type="hidden" name="date" value={date}/><input type="hidden" name="view_date" value={date}/><input type="hidden" name="entries" value={JSON.stringify(draft)}/>
    <h3 className="font-semibold">Attendance draft</h3>
    {draft.length===0?<p>No classes selected.</p>:<>
      <button className={button} type="button" onClick={()=>{setDraft(old=>old.map(e=>({...e,status:"present"})));setConfirmed(false);}}>Set all draft classes present</button>
      {draft.map(e=><fieldset key={e.request_key} className="space-y-2 rounded-lg border border-current/20 p-3">
       <legend className="font-medium">{name(e.subject_id)} · P{e.start_period}–P{e.end_period}</legend>
       <p className="text-sm">{e.source==="manual"?"Manual":"Timetable"} · {e.status==="cancelled"?0:periodUnits(e,subjects.find(s=>s.id===e.subject_id)?.counting_mode??"per_period")} counted units</p>
       <label className="block">Actual outcome<select aria-label={"Outcome P"+e.start_period} className={field} required value={e.status} onChange={v=>{setDraft(old=>old.map(row=>row.request_key===e.request_key?{...row,status:v.target.value as MarkStatus|""}:row));setConfirmed(false);}}><option value="">Choose outcome</option>{statuses.map(s=><option key={s} value={s}>{s[0].toUpperCase()+s.slice(1)}</option>)}</select></label>
       <button type="button" className="text-sm underline" onClick={()=>{setDraft(old=>old.filter(x=>x.request_key!==e.request_key));setConfirmed(false);}}>Remove draft class</button>
      </fieldset>)}
      <label className="flex gap-2"><input type="checkbox" name="confirm_marks" value="yes" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)} required/>I confirm these are the actual attendance outcomes.</label>
    </>}
    <button className={button} disabled={!complete||!confirmed}>Save attendance batch</button>
   </form>
  </section>;
}
