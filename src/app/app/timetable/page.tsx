import "./timetable.css";
import {WorkspaceNav} from "../workspace-nav";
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
const field="tt-field";
const button="tt-button";
const panel="tt-panel space-y-3";
const notices:Record<string,string>={week:"Weekly timetable saved.",timings:"Period timings saved.",exception:"Schedule exception saved.",removed:"Schedule exception removed."};
const errors:Record<string,string>={invalid:"Check the fields and confirmations.",stale:"The saved schedule changed in another tab. Review the latest version and try again.",overlap:"Classes overlap. The schedule was not replaced.",conflict:"The change conflicts with the schedule, another exception or semester dates. Review the selected date and existing exceptions before retrying.",save:"The save could not be confirmed. Reload before retrying."};
type Params=Promise<{date?:string;history?:string;notice?:string;error?:string}>;

async function TimetableContent({searchParams}:{searchParams:Params}) {
  await connection();
  const client=await previewClient();
  const user=await verifiedPreviewUser(client);
  if(!user)redirect(previewPath);
  const q=await searchParams;
  const today=todayIndia();
  const date=validDate(q.date)?q.date:today;
  const semesters=await client.from("student_semesters").select("id,semester,status,period_timings,start_date,end_date,created_at").eq("user_id",user.id).order("created_at",{ascending:false});
  if(semesters.error)return <main id="foundation-main" tabIndex={-1} className="p-6"><p role="alert">Unable to load your semesters.</p><Link href={previewPath}>Back to preview</Link></main>;
  const active=semesters.data.find(s=>s.status==="active");
  if(!active)redirect(previewPath);
  const archives=semesters.data.filter(s=>s.status==="archived");
  const viewing=q.history?archives.find(s=>s.id===q.history):active;
  if(!viewing)return <main id="foundation-main" tabIndex={-1} className="p-6"><p role="alert">Archived semester unavailable.</p><Link href={path}>Back to timetable</Link></main>;
  const readonly=viewing.status==="archived";
  const [subjects,week,exceptions]=await Promise.all([
    client.from("student_subjects").select("id,name,code,status").eq("user_id",user.id).eq("student_semester_id",viewing.id).order("name"),
    client.from("timetable").select("id,student_subject_id,day_of_week,start_period,end_period").eq("user_id",user.id).eq("student_semester_id",viewing.id).order("day_of_week").order("start_period"),
    client.from("timetable_exceptions").select("id,type,student_subject_id,start_period,end_period,reason").eq("user_id",user.id).eq("student_semester_id",viewing.id).eq("exception_date",date).order("start_period"),
  ]);
  if(subjects.error||week.error||exceptions.error)return <main id="foundation-main" tabIndex={-1} className="p-6"><p role="alert">Unable to load your schedule. Reload before making changes.</p><Link href={previewPath}>Back to preview</Link></main>;
  const entries:Entry[]=sortedEntries(week.data.map(e=>({subject_id:e.student_subject_id,day:e.day_of_week,start_period:e.start_period,end_period:e.end_period})));
  const ids=week.data.map(e=>e.id).sort();
  const eligible=subjects.data.filter(s=>s.status==="active");
  const subjectName=(id:string|null)=>subjects.data.find(s=>s.id===id)?.name??"Unavailable subject";
  const subjectCode=(id:string|null)=>subjects.data.find(s=>s.id===id)?.code;
  const subject=(id:string|null)=><><span>{subjectName(id)}</span>{subjectCode(id)&&<small className="tt-subject-code">{subjectCode(id)}</small>}</>;
  const timings=parseTimings(viewing.period_timings??{})??{};
  const schedule=effectiveSchedule(entries,exceptions.data,date);
  const inBounds=(!viewing.start_date||date>=viewing.start_date)&&(!viewing.end_date||date<=viewing.end_date);
  const notice=typeof q.notice==="string"&&Object.hasOwn(notices,q.notice)?notices[q.notice]:null;
  const error=typeof q.error==="string"&&Object.hasOwn(errors,q.error)?errors[q.error]:null;
  const range=(start:number,end:number)=>"P"+start+(start===end?"":"–P"+end);
  function timeText(start:number,end:number){return timings[start]&&timings[end]?" · "+timings[start].start+"–"+timings[end].end:"";}
  function timeLabel(start:number,end:number){return timeText(start,end).replace(/^ · /,"")||"Time not specified";}
  const dateState=readonly?"archived":date===today?"today":date<today?"historical":"future";
  const dateLabel=readonly?"Archived date":dateState==="today"?"Today":dateState==="historical"?"Historical date":"Future date";
  const context=<><input type="hidden" name="semester_id" value={viewing.id}/><input type="hidden" name="view_date" value={date}/></>;
  const exceptionContext=<>{context}<input type="hidden" name="date" value={date}/></>;
  return <main id="foundation-main" tabIndex={-1} className="timetable-workspace mx-auto max-w-6xl space-y-6 px-4 py-8">
    <WorkspaceNav current="timetable" history={readonly?viewing.id:undefined}/>
    <header className="tt-page-header">
      <p className="tt-eyebrow">Weekly planning and daily schedule</p>
      <h1 className="tt-heading">My timetable — S{viewing.semester}</h1>
      <p className="tt-page-description">{readonly?"Archived semester — read only.":"Edit your recurring weekly classes and review the saved schedule for a selected date."} Planned classes never create attendance records.</p>
    </header>
    {notice&&<p className="tt-notice tt-notice-success" role="status">{notice}</p>}
    {error&&<p className="tt-notice tt-notice-error" role="alert">{error}</p>}
    {archives.length>0&&<nav aria-label="Timetable history" className="tt-history flex flex-wrap gap-3"><Link href={path} className="underline">Active timetable</Link>{archives.map(s=><Link key={s.id} href={path+"?history="+s.id} className="underline">Archived S{s.semester} ({s.created_at.slice(0,10)})</Link>)}</nav>}
    {readonly?<section className={panel+" tt-archive-panel"}><div><p className="tt-eyebrow">Read-only record</p><h2 className="text-xl font-semibold">Archived weekly timetable</h2></div><div className="tt-days">{DAYS.map((d,i)=><section key={d} className="tt-day"><h3 className="font-semibold">{d}</h3>{entries.filter(e=>e.day===i+1).length===0?<p className="tt-empty-day">No classes</p>:<ul className="tt-class-list">{entries.filter(e=>e.day===i+1).map(e=><li key={e.start_period} className="tt-class"><span className="tt-class-title"><strong className="tt-period">{range(e.start_period,e.end_period)}</strong>{" "}<span className="tt-class-subject"><span>{subjectName(e.subject_id)}</span></span></span>{subjectCode(e.subject_id)&&<small className="tt-subject-code">{subjectCode(e.subject_id)}</small>}<span className="tt-class-time">{timeLabel(e.start_period,e.end_period)}</span></li>)}</ul>}</section>)}</div></section>:<WeeklyEditor key={viewing.id+":"+ids.join(",")} semesterId={viewing.id} initial={entries} expectedIds={ids} subjects={eligible} date={date} timings={timings}/>}
    <section className={panel}>
      <div><p className="tt-eyebrow">Saved schedule details</p><h2 className="text-xl font-semibold">Optional period timings</h2></div>
      <p className="text-sm">Leave both fields blank for an unspecified period. Times are local (India). Periods must be in order without overlap.</p>
      {readonly?<ul>{PERIODS.map(p=><li key={p}>Period {p}: {timings[p]?timings[p].start+"–"+timings[p].end:"Not specified"}</li>)}</ul>:<form action={saveTimings} key={JSON.stringify(viewing.period_timings)} className="space-y-3">
        {context}<input type="hidden" name="expected_timings" value={JSON.stringify(viewing.period_timings)}/>
        {PERIODS.map(p=><fieldset key={p} className="grid min-w-0 grid-cols-2 gap-2"><legend className="font-medium">Period {p}</legend><label>Start<input type="time" aria-label={"Period "+p+" start"} name={"start_"+p} defaultValue={timings[p]?.start??""} className={field}/></label><label>End<input type="time" aria-label={"Period "+p+" end"} name={"end_"+p} defaultValue={timings[p]?.end??""} className={field}/></label></fieldset>)}
        <button className={button+" tt-primary"}>Save period timings</button>
      </form>}
    </section>
    <section className={panel+" tt-daily-panel"}>
      <div className="tt-daily-heading"><div><p className="tt-eyebrow">Effective schedule</p><h2 className="text-xl font-semibold">Daily schedule</h2></div><span className="tt-date-state" data-date-state={dateState}>{dateLabel}</span></div>
      <form action={path} method="get" className="tt-date">{readonly&&<input type="hidden" name="history" value={viewing.id}/>}<label className="block">Schedule date<input type="date" name="date" aria-label="Schedule date" defaultValue={date} required className={field}/></label><button className={button+" tt-primary"}>View date</button></form>
      <h3 className="tt-selected-date">{DAYS[dayOfWeek(date)-1]} · {date}</h3>
      <p className="tt-muted-copy">Based on the saved weekly schedule and date-specific exceptions, not the editor draft or a historical attendance record.</p>
      {!inBounds?<p className="tt-empty-state">Selected date is outside the semester dates.</p>:schedule.holiday?<p className="tt-day-state tt-day-state-holiday">Holiday — no planned classes.</p>:schedule.planned.length===0?<p className="tt-empty-state">No planned classes for this date.</p>:<ul aria-label="Effective daily classes" className="tt-class-list">{schedule.planned.map(e=><li className={"tt-class "+(e.kind==="extra"?"tt-extra":"")} key={e.kind+":"+e.subject_id+":"+e.start_period}><span className="tt-period">{range(e.start_period,e.end_period)}</span><span className="tt-class-subject">{subject(e.subject_id)}{e.kind==="extra"&&<span className="tt-class-kind">Extra class</span>}</span><span className="tt-class-time">{timeLabel(e.start_period,e.end_period)}</span></li>)}</ul>}
      {inBounds&&schedule.cancelled.length>0&&<ul aria-label="Cancelled classes" className="tt-class-list">{schedule.cancelled.map(e=><li className="tt-class tt-cancelled" key={e.start_period}><span className="tt-period">Cancelled · {range(e.start_period,e.end_period)}</span><span className="tt-class-subject">{subject(e.subject_id)}</span><span className="tt-class-time">{timeLabel(e.start_period,e.end_period)}</span></li>)}</ul>}
      <h3 className="font-semibold">Saved exceptions for this date</h3>
      {exceptions.data.length===0?<p className="tt-empty-state">No exceptions saved for this date.</p>:<ul className="tt-exception-list">{exceptions.data.map(e=><li key={e.id} className="tt-card space-y-2"><p className="tt-exception-description"><strong>{e.type==="holiday"?"Holiday":e.type==="cancelled"?"Cancelled class":"Extra class"}</strong>{e.student_subject_id&&<> · {subject(e.student_subject_id)}</>}{e.start_period!==null&&e.end_period!==null&&<> · {range(e.start_period,e.end_period)} · {timeLabel(e.start_period,e.end_period)}</>}{e.reason&&<span className="tt-exception-reason"> — {e.reason}</span>}</p>{!readonly&&<form action={removeException} className="space-y-2">{context}<input type="hidden" name="exception_id" value={e.id}/><label className="tt-confirmation flex gap-2"><input type="checkbox" name="confirm_delete" value="yes" required/>Confirm removal of this exception.</label><button className={button}>{e.type==="cancelled"?"Restore scheduled class":"Remove "+(e.type==="holiday"?"holiday":"extra class")}</button></form>}</li>)}</ul>}
      {!readonly&&inBounds&&!schedule.holiday&&<>
        {exceptions.data.length===0&&<form action={addException} className="tt-exception-form space-y-2">{exceptionContext}<input type="hidden" name="type" value="holiday"/><label className="block">Holiday reason (optional)<input name="reason" maxLength={300} className={field}/></label><button className={button}>Mark date as holiday</button></form>}
        {schedule.planned.filter(e=>e.kind==="regular").map(e=><form key={e.start_period} action={addException} className="tt-card space-y-2">{exceptionContext}<input type="hidden" name="type" value="cancelled"/><input type="hidden" name="subject_id" value={e.subject_id}/><input type="hidden" name="start_period" value={e.start_period}/><input type="hidden" name="end_period" value={e.end_period}/><p className="tt-exception-description"><strong>{range(e.start_period,e.end_period)}</strong> · {subject(e.subject_id)} · {timeLabel(e.start_period,e.end_period)}</p><label className="block">Cancellation reason (optional)<input name="reason" maxLength={300} className={field}/></label><button className={button}>Cancel scheduled class</button></form>)}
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
export default function TimetablePage({searchParams}:{searchParams:Params}){return <Suspense fallback={<main id="foundation-main" tabIndex={-1} className="p-6" aria-busy="true"><p role="status">Loading timetable…</p></main>}><TimetableContent searchParams={searchParams}/></Suspense>;}
