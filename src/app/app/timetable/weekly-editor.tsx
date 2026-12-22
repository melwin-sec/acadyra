"use client";
import { useState } from "react";
import { useFormStatus } from "react-dom";
import { DAYS, PERIODS, overlaps, sortedEntries, type Entry, type Timings } from "@/lib/foundation-preview/timetable";
import { saveWeek } from "./actions";

const field="tt-field";
const button="tt-button";
type Subject={id:string;name:string;code:string|null};
function WeeklySaveControls({dirty,editing,emptyConfirmed,hasEntries,onDiscard}:{dirty:boolean;editing:boolean;emptyConfirmed:boolean;hasEntries:boolean;onDiscard:()=>void}){
  const {pending}=useFormStatus();
  return <>
    <p className="tt-save-status" role="status" data-save-state={pending?"pending":dirty?"draft":"saved"}>
      {pending?"Saving weekly timetable…":dirty?"Unsaved weekly changes. The daily schedule continues to use the saved version.":"Weekly schedule is saved."}
    </p>
    <div className="tt-save-actions">
      <button type="submit" className={button+" tt-primary"} disabled={!dirty||editing||(!hasEntries&&!emptyConfirmed)||pending} aria-busy={pending}>{pending?"Saving…":"Save weekly timetable"}</button>
      <button type="button" className={button} disabled={!dirty&&!editing||pending} onClick={onDiscard}>Discard draft</button>
    </div>
  </>;
}
export default function WeeklyEditor({semesterId,initial,expectedIds,subjects,date,timings}:{semesterId:string;initial:Entry[];expectedIds:string[];subjects:Subject[];date:string;timings:Timings}) {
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
  const displaySubject=(id:string)=>{
    const item=subjects.find(s=>s.id===id);
    return <><span>{item?.name??"Unavailable subject"}</span>{item?.code&&<small className="tt-subject-code">{item.code}</small>}</>;
  };
  const timeLabel=(entry:Entry)=>timings[entry.start_period]&&timings[entry.end_period]
    ?timings[entry.start_period].start+"–"+timings[entry.end_period].end
    :"Time not specified";
  function resetEdit(){setEditing(null);setSubject("");}
  function apply(){if(!subject||conflict)return;setEntries(old=>sortedEntries([...old.filter((_,i)=>i!==editing),candidate]));resetEdit();setEmptyConfirmed(false);}
  return <section aria-label="Weekly timetable editor" className="tt-panel space-y-4">
    <h2 className="text-xl font-semibold">Weekly timetable</h2>
    <p className="tt-panel-description">This editor shows the recurring weekly schedule and its current draft. The effective daily schedule below continues to use the saved week and selected-date exceptions until changes are saved.</p>
    <p className="tt-panel-description">Choose any day, including weekends. A class can span consecutive periods. Blank periods stay free; timings are shown only when they have been saved.</p>
    <nav className="tt-day-links" aria-label="Jump to weekday">{DAYS.map((name,i)=><a key={name} aria-label={"Jump to "+name+" weekly schedule"} href={"#tt-day-"+i}>{name.slice(0,3)}</a>)}</nav>
    <div className="tt-days">
      {DAYS.map((name,i)=><section key={name} id={"tt-day-"+i} aria-label={name} className="tt-day">
        <h3 className="font-semibold">{name}</h3>
        {entries.every(e=>e.day!==i+1)?<p className="tt-empty-day">No classes</p>:<ul className="tt-class-list">{entries.map((e,index)=>e.day===i+1&&<li key={e.start_period} className="tt-class">
          <span className="tt-class-title"><strong className="tt-period">P{e.start_period}{e.end_period!==e.start_period?"–P"+e.end_period:""}</strong>{" "}<span className="tt-class-subject">{displaySubject(e.subject_id)}</span></span>
          <span className="tt-class-time">{timeLabel(e)}</span>
          <div className="tt-class-actions"><button type="button" className="tt-text-action" onClick={()=>{setEditing(index);setDay(e.day);setStart(e.start_period);setEnd(e.end_period);setSubject(e.subject_id);}}>Edit class</button><button type="button" className="tt-text-action" onClick={()=>{setEntries(old=>old.filter((_,j)=>j!==index));resetEdit();setEmptyConfirmed(false);}}>Remove class</button></div>
        </li>)}</ul>}
      </section>)}
    </div>
    <div className="tt-edit-form space-y-3">
      <h3 className="font-semibold">{editing===null?"Add a class":"Edit selected class"}</h3>
      <label className="block">Day<select aria-label="Weekly day" className={field} value={day} onChange={e=>setDay(Number(e.target.value))}>{DAYS.map((d,i)=><option key={d} value={i+1}>{d}</option>)}</select></label>
      <label className="block">Subject<select aria-label="Weekly subject" className={field} value={subject} onChange={e=>setSubject(e.target.value)}><option value="">Select subject</option>{subjects.map(s=><option key={s.id} value={s.id}>{s.name}{s.code?" ("+s.code+")":""}</option>)}</select></label>
      <div className="grid grid-cols-2 gap-2">
        <label className="block">Start period<select aria-label="Weekly start period" className={field} value={start} onChange={e=>{const n=Number(e.target.value);setStart(n);setEnd(old=>Math.max(old,n));}}>{PERIODS.map(p=><option key={p} value={p}>{p}</option>)}</select></label>
        <label className="block">End period<select aria-label="Weekly end period" className={field} value={end} onChange={e=>setEnd(Number(e.target.value))}>{PERIODS.filter(p=>p>=start).map(p=><option key={p} value={p}>{p}</option>)}</select></label>
      </div>
      {conflict&&subject&&<p role="alert">This class overlaps another class on the same day.</p>}
      <div className="tt-edit-actions"><button type="button" className={button} disabled={!subject||conflict} onClick={apply}>{editing===null?"Add class to draft":"Apply class edit"}</button>{editing!==null&&<button type="button" className={button} onClick={resetEdit}>Cancel edit</button>}</div>
    </div>
    <form action={saveWeek} className="space-y-3 border-t border-current/20 pt-4">
      <input type="hidden" name="semester_id" value={semesterId}/><input type="hidden" name="view_date" value={date}/>
      <input type="hidden" name="entries" value={JSON.stringify(entries)}/><input type="hidden" name="expected_ids" value={JSON.stringify(expectedIds)}/>
      {dirty&&entries.length===0&&<label className="tt-confirmation flex gap-2"><input type="checkbox" name="confirm_empty" value="yes" checked={emptyConfirmed} onChange={e=>setEmptyConfirmed(e.target.checked)}/>Confirm removal of all recurring classes.</label>}
      <WeeklySaveControls dirty={dirty} editing={editing!==null} emptyConfirmed={emptyConfirmed} hasEntries={entries.length>0} onDiscard={()=>{setEntries(initial);resetEdit();setEmptyConfirmed(false);}}/>
    </form>
  </section>;
}
