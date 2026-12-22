"use client";
import {useState} from "react";
import {useFormStatus} from "react-dom";
import {PERIODS} from "@/lib/foundation-preview/timetable";
import {periodUnits,type MarkEntry,type MarkStatus} from "@/lib/foundation-preview/attendance";
import {markDay} from "./actions";

type Subject={id:string;name:string;code:string|null;counting_mode:string};
type Planned={subject_id:string;start_period:number;end_period:number};
type Draft=Omit<MarkEntry,"status">&{status:MarkStatus|""};
type Occupied={start_period:number|null;end_period:number|null};
const field="attendance-field";
const button="attendance-button";
const statuses=["present","absent","cancelled"] as const;
function intersects(a:{start_period:number;end_period:number},b:Occupied){return b.start_period===null||b.end_period===null||a.start_period<=b.end_period&&b.start_period<=a.end_period;}
function AttendanceSubmitButton({disabled}:{disabled:boolean}){
 const {pending}=useFormStatus();
 return <><button className={button+" attendance-primary"} type="submit" disabled={disabled||pending} aria-busy={pending}>{pending?"Saving attendance…":"Save attendance"}</button>{pending&&<p className="attendance-save-pending" role="status">Saving attendance. Please wait for confirmation.</p>}</>;
}
export default function MarkEditor({semesterId,date,subjects,planned,occupied,cutoffs}:{semesterId:string;date:string;subjects:Subject[];planned:Planned[];occupied:Occupied[];cutoffs:Record<string,string>}){
 // Load the effective schedule without assigning attendance outcomes.
 const available=(e:Planned)=>subjects.some(s=>s.id===e.subject_id)&&!(cutoffs[e.subject_id]&&date<=cutoffs[e.subject_id])&&!occupied.some(o=>intersects(e,o));
 const [draft,setDraft]=useState<Draft[]>(()=>planned.filter(available).map(e=>({...e,source:"timetable",status:"",request_key:""})));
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
 const name=(id:string)=>subjects.find(s=>s.id===id)?.name??"Unavailable subject";
 const selected=draft.filter(e=>e.status!=="");
 const unmarked=draft.length-selected.length;
 function chooseOutcome(startPeriod:number,status:Draft["status"]){
  const current=draft.find(e=>e.start_period===startPeriod);
  if(!current)return;
  const key=current.request_key||crypto.randomUUID();
  setDraft(old=>old.map(e=>e.start_period===startPeriod?{...e,status,request_key:key}:e));
  setConfirmed(false);
 }
 function markRemaining(status:MarkStatus){
  const next=draft.map(e=>e.status===""?{...e,status,request_key:e.request_key||crypto.randomUUID()}:e);
  setDraft(next);setConfirmed(false);
 }
 return <section className="attendance-panel attendance-mark-editor space-y-4" aria-label="Attendance recording">
   <h2 className="text-xl font-semibold">Record attendance</h2>
   <p className="text-sm">Your scheduled classes are loaded automatically. Choose actual outcomes and save the marked classes. Selected outcomes remain drafts until the save is confirmed; unmarked scheduled classes remain pending.</p>
   {planned.length===0?<p>No effective classes in the timetable. You can add an actual class manually below.</p>:planned.some(e=>!available(e))&&<p className="text-sm">Some planned classes are already recorded, covered by a baseline or overlap recorded periods. Review the recorded attendance below before adding a replacement.</p>}
   <form action={markDay} className="space-y-3 border-t border-current/20 pt-3">
    <input type="hidden" name="semester_id" value={semesterId}/><input type="hidden" name="date" value={date}/><input type="hidden" name="view_date" value={date}/><input type="hidden" name="entries" value={JSON.stringify(selected)}/>
    <h3 className="font-semibold">Classes for {date}</h3>
    {draft.length===0?<p>No unrecorded classes available. Add an additional class if needed.</p>:<>
      <p className="attendance-bulk-note">Bulk actions affect only the {unmarked} unmarked classes. Previously recorded classes and individually marked draft outcomes are left unchanged.</p>
      <div className="attendance-bulk-actions">
       {statuses.map(status=><button key={status} className={button} type="button" disabled={selected.length===draft.length} onClick={()=>markRemaining(status)}>Mark remaining {status}</button>)}
      </div>
      <p role="status">{selected.length} of {draft.length} available classes marked for saving.</p><progress className="attendance-progress" aria-label="Classes marked for saving" value={selected.length} max={draft.length}/>
      {draft.map(e=><fieldset key={e.start_period} className="attendance-record attendance-draft-record space-y-2" data-draft-status={e.status||"unmarked"}>
       <legend className="font-medium">{name(e.subject_id)} · P{e.start_period}–P{e.end_period}</legend>
       <p className="attendance-draft-details"><span>{e.source==="manual"?"Manual":"Timetable"} · {e.status==="cancelled"?0:periodUnits(e,subjects.find(s=>s.id===e.subject_id)?.counting_mode??"per_period")} counted units</span><strong className="attendance-draft-state" data-draft-status={e.status||"unmarked"}>{e.status===""?"Not marked":e.status[0].toUpperCase()+e.status.slice(1)}</strong></p>
       <div className="attendance-outcomes" role="group" aria-label={"Quick outcomes for "+name(e.subject_id)+" P"+e.start_period+"–P"+e.end_period}>{statuses.map(status=><button key={status} className="attendance-outcome-button" type="button" data-outcome={status} aria-pressed={e.status===status} onClick={()=>chooseOutcome(e.start_period,status)}>{status[0].toUpperCase()+status.slice(1)}</button>)}</div>
       <label className="block">Actual outcome<select aria-label={"Outcome P"+e.start_period} className={field} value={e.status} onChange={v=>chooseOutcome(e.start_period,v.target.value as Draft["status"])}><option value="">Unmarked</option>{statuses.map(s=><option key={s} value={s}>{s[0].toUpperCase()+s.slice(1)}</option>)}</select></label>
       {e.source==="manual"&&<button type="button" className="text-sm underline" onClick={()=>{setDraft(old=>old.filter(x=>x.start_period!==e.start_period));setConfirmed(false);}}>Remove additional class</button>}
      </fieldset>)}
      <label className="attendance-confirmation flex gap-2"><input type="checkbox" name="confirm_marks" value="yes" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)} required/>I confirm these are the actual attendance outcomes.</label>
    </>}
    <AttendanceSubmitButton disabled={selected.length===0||!confirmed}/>
   </form>
   <div className="attendance-manual-entry space-y-2 border-t border-current/20 pt-3">
    <h3 className="font-semibold">Add additional class</h3>
    <label className="block">Subject<select aria-label="Manual attendance subject" value={subject} onChange={e=>setSubject(e.target.value)} className={field}><option value="">Choose subject</option>{subjects.map(s=><option key={s.id} value={s.id}>{s.name}{s.code?" ("+s.code+")":""}</option>)}</select></label>
    <div className="grid grid-cols-2 gap-2">
     <label>Start period<select aria-label="Manual start period" className={field} value={start} onChange={e=>{const p=Number(e.target.value);setStart(p);setEnd(old=>Math.max(old,p));}}>{PERIODS.map(p=><option key={p} value={p}>{p}</option>)}</select></label>
     <label>End period<select aria-label="Manual end period" className={field} value={end} onChange={e=>setEnd(Number(e.target.value))}>{PERIODS.filter(p=>p>=start).map(p=><option key={p} value={p}>{p}</option>)}</select></label>
    </div>
    <button type="button" className={button} disabled={!subject||blocked(candidate)} onClick={()=>add(candidate,"manual")}>Add manual class</button>
    {subject&&blocked(candidate)&&<p className="text-sm">Selected periods are occupied, or the date is covered by a baseline.</p>}
   </div>
   {problem&&<p role="alert">{problem}</p>}
  </section>;
}
