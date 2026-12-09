"use client";
import { useState } from "react";
import { DAYS, PERIODS, overlaps, sortedEntries, type Entry } from "@/lib/foundation-preview/timetable";
import { saveWeek } from "./actions";

const field="w-full rounded-lg border border-current/30 bg-transparent p-2";
const button="rounded-lg border border-current/40 px-3 py-2 font-medium disabled:opacity-50";
type Subject={id:string;name:string;code:string|null};
export default function WeeklyEditor({semesterId,initial,expectedIds,subjects,date}:{semesterId:string;initial:Entry[];expectedIds:string[];subjects:Subject[];date:string}) {
  const [entries,setEntries]=useState(initial);
  const [day,setDay]=useState(1);
  const [start,setStart]=useState(1);
  const [end,setEnd]=useState(1);
  const [subject,setSubject]=useState("");
  const [editing,setEditing]=useState<number|null>(null);
  const [emptyConfirmed,setEmptyConfirmed]=useState(false);
  const candidate={subject_id:subject,day,start_period:start,end_period:end};
  const conflict=entries.some((e,i)=>i!==editing&&overlaps(e,candidate));
  const dirty=JSON.stringify(entries)!==JSON.stringify(initial);
  function resetEdit(){setEditing(null);setSubject("");}
  function apply(){if(!subject||conflict)return;setEntries(old=>sortedEntries([...old.filter((_,i)=>i!==editing),candidate]));resetEdit();setEmptyConfirmed(false);}
  return <section aria-label="Weekly timetable editor" className="space-y-4 rounded-xl border border-current/20 p-4">
    <h2 className="text-xl font-semibold">Weekly timetable</h2>
    <p className="text-sm">Choose any day, including weekends. A lab can span several consecutive periods. Blank periods stay free.</p>
    <div className="grid gap-3 sm:grid-cols-2">
      {DAYS.map((name,i)=><section key={name} aria-label={name} className="min-w-0 rounded-lg border border-current/20 p-3">
        <h3 className="font-semibold">{name}</h3>
        {entries.every(e=>e.day!==i+1)?<p className="text-sm">No classes</p>:<ul className="space-y-2">{entries.map((e,index)=>e.day===i+1&&<li key={e.start_period} className="rounded-md bg-current/5 p-2">
          <p className="break-words text-sm"><strong>P{e.start_period}{e.end_period!==e.start_period?"–P"+e.end_period:""}</strong> {subjects.find(s=>s.id===e.subject_id)?.name??"Unavailable subject"}</p>
          <div className="flex flex-wrap gap-2"><button type="button" className="underline text-sm" onClick={()=>{setEditing(index);setDay(e.day);setStart(e.start_period);setEnd(e.end_period);setSubject(e.subject_id);}}>Edit class</button><button type="button" className="underline text-sm" onClick={()=>{setEntries(old=>old.filter((_,j)=>j!==index));resetEdit();setEmptyConfirmed(false);}}>Remove class</button></div>
        </li>)}</ul>}
      </section>)}
    </div>
    <div className="space-y-3 border-t border-current/20 pt-4">
      <h3 className="font-semibold">{editing===null?"Add a class":"Edit selected class"}</h3>
      <label className="block">Day<select aria-label="Weekly day" className={field} value={day} onChange={e=>setDay(Number(e.target.value))}>{DAYS.map((d,i)=><option key={d} value={i+1}>{d}</option>)}</select></label>
      <label className="block">Subject<select aria-label="Weekly subject" className={field} value={subject} onChange={e=>setSubject(e.target.value)}><option value="">Select subject</option>{subjects.map(s=><option key={s.id} value={s.id}>{s.name}{s.code?" ("+s.code+")":""}</option>)}</select></label>
      <div className="grid grid-cols-2 gap-2">
        <label className="block">Start period<select aria-label="Weekly start period" className={field} value={start} onChange={e=>{const n=Number(e.target.value);setStart(n);setEnd(old=>Math.max(old,n));}}>{PERIODS.map(p=><option key={p} value={p}>{p}</option>)}</select></label>
        <label className="block">End period<select aria-label="Weekly end period" className={field} value={end} onChange={e=>setEnd(Number(e.target.value))}>{PERIODS.filter(p=>p>=start).map(p=><option key={p} value={p}>{p}</option>)}</select></label>
      </div>
      {conflict&&subject&&<p role="alert">This class overlaps another class on the same day.</p>}
      <div className="flex flex-wrap gap-2"><button type="button" className={button} disabled={!subject||conflict} onClick={apply}>{editing===null?"Add class to draft":"Apply class edit"}</button>{editing!==null&&<button type="button" className={button} onClick={resetEdit}>Cancel edit</button>}</div>
    </div>
    <form action={saveWeek} className="space-y-3 border-t border-current/20 pt-4">
      <input type="hidden" name="semester_id" value={semesterId}/><input type="hidden" name="view_date" value={date}/>
      <input type="hidden" name="entries" value={JSON.stringify(entries)}/><input type="hidden" name="expected_ids" value={JSON.stringify(expectedIds)}/>
      <p role="status">{dirty?"Unsaved weekly changes.":"Weekly schedule is saved."}</p>
      {dirty&&entries.length===0&&<label className="flex gap-2"><input type="checkbox" name="confirm_empty" value="yes" checked={emptyConfirmed} onChange={e=>setEmptyConfirmed(e.target.checked)}/>Confirm removal of all recurring classes.</label>}
      <div className="flex flex-wrap gap-2"><button className={button} disabled={!dirty||editing!==null||(entries.length===0&&!emptyConfirmed)}>Save weekly timetable</button><button type="button" className={button} disabled={!dirty&&editing===null} onClick={()=>{setEntries(initial);resetEdit();setEmptyConfirmed(false);}}>Discard draft</button></div>
    </form>
  </section>;
}
