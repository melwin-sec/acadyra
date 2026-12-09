import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { previewClient, verifiedPreviewUser } from "@/lib/foundation-preview/server";
import { previewPath } from "@/lib/foundation-preview/config";
import { DAYS, PERIODS, todayIndia, validDate, dayOfWeek, sortedEntries, parseTimings, effectiveSchedule, type Entry } from "@/lib/foundation-preview/timetable";
import WeeklyEditor from "./weekly-editor";
import { saveTimings, addException, removeException } from "./actions";

const path=previewPath+"/timetable";
const field="min-w-0 w-full rounded-lg border border-current/30 bg-transparent p-2";
const button="rounded-lg border border-current/40 px-3 py-2 font-medium disabled:opacity-50";
const panel="space-y-3 rounded-xl border border-current/20 p-4";
const notices:Record<string,string>={week:"Weekly timetable saved.",timings:"Period timings saved.",exception:"Schedule exception saved.",removed:"Schedule exception removed."};
const errors:Record<string,string>={invalid:"Check the fields and confirmations.",stale:"The saved schedule changed in another tab. Review the latest version and try again.",overlap:"Classes overlap. The schedule was not replaced.",conflict:"The change conflicts with the schedule, another exception or semester dates. Review the selected date and existing exceptions before retrying.",save:"The save could not be confirmed. Reload before retrying."};
type Params=Promise<{date?:string;history?:string;notice?:string;error?:string}>;

async function TimetableContent({searchParams}:{searchParams:Params}) {
  await connection();
  const client=await previewClient();
  const user=await verifiedPreviewUser(client);
  if(!user)redirect(previewPath);
  const q=await searchParams;
  const date=validDate(q.date)?q.date:todayIndia();
  const semesters=await client.from("student_semesters").select("id,semester,status,period_timings,start_date,end_date,created_at").eq("user_id",user.id).order("created_at",{ascending:false});
  if(semesters.error)return <main className="p-6"><p role="alert">Unable to load your semesters.</p><Link href={previewPath}>Back to preview</Link></main>;
  const active=semesters.data.find(s=>s.status==="active");
  if(!active)redirect(previewPath);
  const archives=semesters.data.filter(s=>s.status==="archived");
  const viewing=q.history?archives.find(s=>s.id===q.history):active;
  if(!viewing)return <main className="p-6"><p role="alert">Archived semester unavailable.</p><Link href={path}>Back to timetable</Link></main>;
  const readonly=viewing.status==="archived";
  const [subjects,week,exceptions]=await Promise.all([
    client.from("student_subjects").select("id,name,code,status").eq("user_id",user.id).eq("student_semester_id",viewing.id).order("name"),
    client.from("timetable").select("id,student_subject_id,day_of_week,start_period,end_period").eq("user_id",user.id).eq("student_semester_id",viewing.id).order("day_of_week").order("start_period"),
    client.from("timetable_exceptions").select("id,type,student_subject_id,start_period,end_period,reason").eq("user_id",user.id).eq("student_semester_id",viewing.id).eq("exception_date",date).order("start_period"),
  ]);
  if(subjects.error||week.error||exceptions.error)return <main className="p-6"><p role="alert">Unable to load your schedule. Reload before making changes.</p><Link href={previewPath}>Back to preview</Link></main>;
  const entries:Entry[]=sortedEntries(week.data.map(e=>({subject_id:e.student_subject_id,day:e.day_of_week,start_period:e.start_period,end_period:e.end_period})));
  const ids=week.data.map(e=>e.id).sort();
  const eligible=subjects.data.filter(s=>s.status==="active");
  const name=(id:string|null)=>subjects.data.find(s=>s.id===id)?.name??"Unavailable subject";
  const timings=parseTimings(viewing.period_timings??{})??{};
  const schedule=effectiveSchedule(entries,exceptions.data,date);
  const inBounds=(!viewing.start_date||date>=viewing.start_date)&&(!viewing.end_date||date<=viewing.end_date);
  const notice=typeof q.notice==="string"&&Object.hasOwn(notices,q.notice)?notices[q.notice]:null;
  const error=typeof q.error==="string"&&Object.hasOwn(errors,q.error)?errors[q.error]:null;
  const range=(start:number,end:number)=>"P"+start+(start===end?"":"–P"+end);
  function timeText(start:number,end:number){return timings[start]&&timings[end]?" · "+timings[start].start+"–"+timings[end].end:"";}
  const context=<><input type="hidden" name="semester_id" value={viewing.id}/><input type="hidden" name="view_date" value={date}/></>;
  const exceptionContext=<>{context}<input type="hidden" name="date" value={date}/></>;
  return <main className="mx-auto max-w-3xl space-y-6 px-4 py-8">
    <nav aria-label="Foundation navigation" className="flex flex-wrap gap-4 text-sm"><Link className="underline" href={previewPath}>Back to foundation preview</Link><Link className="underline" href={previewPath+"/subjects"+(readonly?"?history="+viewing.id:"")}>Manage subjects</Link><Link className="underline" href={previewPath+"/attendance"+(readonly?"?history="+viewing.id:"")}>Manage attendance</Link></nav>
    <h1 className="text-2xl font-semibold">My timetable — S{viewing.semester}</h1>
    <p className="text-sm">{readonly?"Archived semester — read only.":"Personal weekly schedule."} Planned classes never create attendance records.</p>
    {notice&&<p role="status">{notice}</p>}{error&&<p role="alert">{error}</p>}
    {archives.length>0&&<nav aria-label="Timetable history" className="flex flex-wrap gap-3"><Link href={path} className="underline">Active timetable</Link>{archives.map(s=><Link key={s.id} href={path+"?history="+s.id} className="underline">Archived S{s.semester} ({s.created_at.slice(0,10)})</Link>)}</nav>}
    {readonly?<section className={panel}><h2 className="text-xl font-semibold">Archived weekly timetable</h2>{DAYS.map((d,i)=><div key={d}><h3 className="font-semibold">{d}</h3>{entries.filter(e=>e.day===i+1).map(e=><p key={e.start_period}>{range(e.start_period,e.end_period)} {name(e.subject_id)}</p>)}{entries.every(e=>e.day!==i+1)&&<p>No classes</p>}</div>)}</section>:<WeeklyEditor key={viewing.id+":"+ids.join(",")} semesterId={viewing.id} initial={entries} expectedIds={ids} subjects={eligible} date={date}/>}
    <section className={panel}>
      <h2 className="text-xl font-semibold">Optional period timings</h2>
      <p className="text-sm">Leave both fields blank for an unspecified period. Times are local (India). Periods must be in order without overlap.</p>
      {readonly?<ul>{PERIODS.map(p=><li key={p}>Period {p}: {timings[p]?timings[p].start+"–"+timings[p].end:"Not specified"}</li>)}</ul>:<form action={saveTimings} key={JSON.stringify(viewing.period_timings)} className="space-y-3">
        {context}<input type="hidden" name="expected_timings" value={JSON.stringify(viewing.period_timings)}/>
        {PERIODS.map(p=><fieldset key={p} className="grid min-w-0 grid-cols-2 gap-2"><legend className="font-medium">Period {p}</legend><label>Start<input type="time" aria-label={"Period "+p+" start"} name={"start_"+p} defaultValue={timings[p]?.start??""} className={field}/></label><label>End<input type="time" aria-label={"Period "+p+" end"} name={"end_"+p} defaultValue={timings[p]?.end??""} className={field}/></label></fieldset>)}
        <button className={button}>Save period timings</button>
      </form>}
    </section>
    <section className={panel}>
      <h2 className="text-xl font-semibold">Daily schedule</h2>
      <form action={path} method="get" className="space-y-2">{readonly&&<input type="hidden" name="history" value={viewing.id}/>}<label className="block">Schedule date<input type="date" name="date" aria-label="Schedule date" defaultValue={date} required className={field}/></label><button className={button}>View date</button></form>
      <h3 className="font-semibold">{DAYS[dayOfWeek(date)-1]} · {date}</h3>
      <p className="text-sm">Based on the current saved weekly schedule and exceptions, not a historical attendance record.</p>
      {!inBounds?<p>Selected date is outside the semester dates.</p>:schedule.holiday?<p>Holiday — no planned classes.</p>:schedule.planned.length===0?<p>No planned classes for this date.</p>:<ul aria-label="Effective daily classes" className="space-y-2">{schedule.planned.map(e=><li key={e.kind+":"+e.subject_id+":"+e.start_period}>{range(e.start_period,e.end_period)}{timeText(e.start_period,e.end_period)} · {name(e.subject_id)}{e.kind==="extra"?" (Extra class)":""}</li>)}</ul>}
      {inBounds&&schedule.cancelled.length>0&&<ul aria-label="Cancelled classes">{schedule.cancelled.map(e=><li key={e.start_period}>Cancelled: {range(e.start_period,e.end_period)} · {name(e.subject_id)}</li>)}</ul>}
      <h3 className="font-semibold">Saved exceptions for this date</h3>
      {exceptions.data.length===0?<p>No exceptions.</p>:<ul className="space-y-2">{exceptions.data.map(e=><li key={e.id} className="space-y-2 rounded-lg border border-current/20 p-2"><p>{e.type==="holiday"?"Holiday":e.type==="cancelled"?"Cancelled class":"Extra class"}{e.student_subject_id?" · "+name(e.student_subject_id):""}{e.start_period!==null&&e.end_period!==null?" · "+range(e.start_period,e.end_period):""}{e.reason?" — "+e.reason:""}</p>{!readonly&&<form action={removeException} className="space-y-2">{context}<input type="hidden" name="exception_id" value={e.id}/><label className="flex gap-2"><input type="checkbox" name="confirm_delete" value="yes" required/>Confirm removal of this exception.</label><button className={button}>{e.type==="cancelled"?"Restore scheduled class":"Remove "+(e.type==="holiday"?"holiday":"extra class")}</button></form>}</li>)}</ul>}
      {!readonly&&inBounds&&!schedule.holiday&&<>
        {exceptions.data.length===0&&<form action={addException} className="space-y-2 border-t border-current/20 pt-3">{exceptionContext}<input type="hidden" name="type" value="holiday"/><label className="block">Holiday reason (optional)<input name="reason" maxLength={300} className={field}/></label><button className={button}>Mark date as holiday</button></form>}
        {schedule.planned.filter(e=>e.kind==="regular").map(e=><form key={e.start_period} action={addException} className="space-y-2 rounded-lg border border-current/20 p-3">{exceptionContext}<input type="hidden" name="type" value="cancelled"/><input type="hidden" name="subject_id" value={e.subject_id}/><input type="hidden" name="start_period" value={e.start_period}/><input type="hidden" name="end_period" value={e.end_period}/><p>{range(e.start_period,e.end_period)} · {name(e.subject_id)}</p><label className="block">Cancellation reason (optional)<input name="reason" maxLength={300} className={field}/></label><button className={button}>Cancel scheduled class</button></form>)}
        <form action={addException} className="space-y-2 border-t border-current/20 pt-3">
          <h3 className="font-semibold">Add extra class</h3>{exceptionContext}<input type="hidden" name="type" value="extra"/>
          <label className="block">Extra subject<select name="subject_id" aria-label="Extra subject" required defaultValue="" className={field}><option disabled value="">Choose subject</option>{eligible.map(s=><option key={s.id} value={s.id}>{s.name} {s.code?"("+s.code+")":""}</option>)}</select></label>
          <div className="grid grid-cols-2 gap-2"><label>Start period<select name="start_period" aria-label="Extra start period" className={field}>{PERIODS.map(p=><option key={p} value={p}>{p}</option>)}</select></label><label>End period<select name="end_period" aria-label="Extra end period" className={field}>{PERIODS.map(p=><option key={p} value={p}>{p}</option>)}</select></label></div>
          <label className="block">Extra class reason (optional)<input name="reason" maxLength={300} className={field}/></label><button className={button}>Save extra class</button>
        </form>
      </>}
      {!readonly&&schedule.holiday&&<p>Remove the holiday before adding individual class exceptions.</p>}
    </section>
  </main>;
}
export default function TimetablePage({searchParams}:{searchParams:Params}){return <Suspense fallback={<main className="p-6">Loading timetable…</main>}><TimetableContent searchParams={searchParams}/></Suspense>;}
