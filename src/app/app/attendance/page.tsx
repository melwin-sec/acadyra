import { WorkspaceLoading } from "../workspace-loading";
import "./attendance.css";
import {WorkspaceNav} from "../workspace-nav";
import {Suspense} from "react";
import Link from "next/link";
import {connection} from "next/server";
import {redirect} from "next/navigation";
import {previewClient,verifiedPreviewUser} from "@/lib/foundation-preview/server";
import {previewPath} from "@/lib/foundation-preview/config";
import {todayIndia,validDate,effectiveSchedule} from "@/lib/foundation-preview/timetable";
import {countsFor,subjectIntelligence,attendanceLevelLabels,formatAttendancePercentage} from "@/lib/foundation-preview/attendance";
import type {Database,Json} from "@/lib/foundation-preview/database.types";
import MarkEditor from "./mark-editor";
import Prediction from "./prediction";
import LeavePlanner from "./leave-planner";
import RecoveryPlanner from "./recovery-planner";
import RiskOverview from "./risk-overview";
import AttendanceInsights from "./attendance-insights";
import AttendanceProvenance from "./attendance-provenance";
import GoalSimulator from "./goal-simulator";
import {InsightsTarget} from "./insights-target";
import {saveBaseline,correctMark,voidMark} from "./actions";

const path=previewPath+"/attendance";
const field="attendance-field";
const button="attendance-button";
const panel="attendance-panel space-y-3";
const notices:Record<string,string>={marked:"Attendance batch saved.",baseline:"Attendance baseline saved.",corrected:"Attendance corrected.",voided:"Attendance record voided."};
const errors:Record<string,string>={invalid:"Check dates, numbers, outcomes and confirmations.",overlap:"One or more periods overlap existing attendance. The batch was rejected.",conflict:"The change conflicts with a baseline, existing record, effective schedule or semester dates. Review your records before retrying.",stale:"The record changed. Reload and review before editing.",save:"The save could not be confirmed. Reload and verify recorded attendance before retrying."};
type Params=Promise<{date?:string;history?:string;notice?:string;error?:string}>;
type Row=Database["public"]["Tables"]["attendance"]["Row"];
type Audit=Database["public"]["Tables"]["attendance_changes"]["Row"];
function auditValues(value:Json){
 if(typeof value!=="object"||value===null||Array.isArray(value))return "Unavailable";
 if(typeof value.status==="string")return value.voided_at?"Voided":value.status+" · "+String(value.units)+" units";
 if(typeof value.attended_classes==="number"&&typeof value.total_classes==="number")return value.attended_classes+"/"+value.total_classes+" through "+String(value.cutoff_date);
 return "Recorded change";
}
async function AttendanceContent({searchParams}:{searchParams:Params}){
 await connection();
 const client=await previewClient();
 const user=await verifiedPreviewUser(client);
 if(!user)redirect(previewPath);
 const q=await searchParams,today=todayIndia(),date=validDate(q.date)?q.date:today;
 const semesters=await client.from("student_semesters").select("id,semester,status,start_date,end_date,created_at",{count:"exact"}).eq("user_id",user.id).order("created_at",{ascending:false});
 const unavailable=<main id="foundation-main" tabIndex={-1} className="p-6"><p role="alert">Unable to load complete attendance data. Reload before making changes.</p><Link href={previewPath}>Back to preview</Link></main>;
 if(semesters.error||semesters.count!==semesters.data.length)return unavailable;
 const active=semesters.data.find(s=>s.status==="active");
 if(!active)redirect(previewPath);
 const archives=semesters.data.filter(s=>s.status==="archived");
 const viewing=q.history?archives.find(s=>s.id===q.history):active;
 if(!viewing)return <main id="foundation-main" tabIndex={-1} className="p-6"><p role="alert">Archived semester unavailable.</p><Link href={path}>Back to attendance</Link></main>;
 const readonly=viewing.status==="archived";
 const inBounds=(!viewing.start_date||date>=viewing.start_date)&&(!viewing.end_date||date<=viewing.end_date);
 const [subjects,week,exceptions]=await Promise.all([
  client.from("student_subjects").select("id,name,code,status,attendance_target,counting_mode",{count:"exact"}).eq("user_id",user.id).eq("student_semester_id",viewing.id).order("name"),
  client.from("timetable").select("student_subject_id,day_of_week,start_period,end_period").eq("user_id",user.id).eq("student_semester_id",viewing.id),
  client.from("timetable_exceptions").select("id,type,student_subject_id,start_period,end_period,reason").eq("user_id",user.id).eq("student_semester_id",viewing.id).eq("exception_date",date)
 ]);
 if(subjects.error||subjects.count!==subjects.data.length||week.error||exceptions.error)return unavailable;
 // PostgREST may cap results at 1000. Fetch deterministic pages, never calculate
 // from a silently truncated result. Count and page limits fail closed.
 const rows:Row[]=[];
 let expectedCount:number|null=null;
 for(let offset=0;;offset+=500){
  const page=await client.from("attendance").select("*",{count:"exact"}).eq("user_id",user.id).eq("student_semester_id",viewing.id).order("id").range(offset,offset+499);
  if(page.error||page.count===null||page.count>20000)return unavailable;
  if(expectedCount!==null&&page.count!==expectedCount)return unavailable;
  expectedCount=page.count;
  rows.push(...page.data);
  if(rows.length>=page.count){if(rows.length!==page.count)return unavailable;break;}
  if(page.data.length!==500)return unavailable;
 }
 if(new Set(rows.map(e=>e.id)).size!==rows.length)return unavailable;
 const ids=subjects.data.map(s=>s.id);
 const baselines:Pick<Database["public"]["Tables"]["attendance_baselines"]["Row"],"id"|"student_subject_id"|"cutoff_date"|"total_classes"|"attended_classes">[]=[];
 for(let i=0;i<ids.length;i+=100){
  const result=await client.from("attendance_baselines").select("id,student_subject_id,cutoff_date,total_classes,attended_classes",{count:"exact"}).eq("user_id",user.id).in("student_subject_id",ids.slice(i,i+100));
  if(result.error||result.count!==result.data.length)return unavailable;
  baselines.push(...result.data);
 }
 const baselinesBySubject=new Map(baselines.map(b=>[b.student_subject_id,b]));
 const cutoffs=Object.fromEntries(baselines.map(b=>[b.student_subject_id,b.cutoff_date]));
 const eligible=subjects.data.filter(s=>s.status==="active");
 const dayRows=rows.filter(e=>e.attendance_date===date).sort((a,b)=>(a.start_period??0)-(b.start_period??0));
 const occupied=dayRows.filter(e=>!e.voided_at);
 const plan=effectiveSchedule(week.data.map(e=>({subject_id:e.student_subject_id,day:e.day_of_week,start_period:e.start_period,end_period:e.end_period})),exceptions.data,date);
 const name=(id:string)=>subjects.data.find(s=>s.id===id)?.name??"Unavailable subject";
 // Only audit rows belonging to this selected semester. Partition ID filters
 // into short requests and page each response; don't expose raw snapshots.
 const audit:Audit[]=[];
 for(const [column,values] of [["attendance_id",rows.map(e=>e.id)],["baseline_id",baselines.map(e=>e.id)]] as const){
  for(let i=0;i<values.length;i+=100){
   for(let offset=0;;offset+=500){
    const result=await client.from("attendance_changes").select("*",{count:"exact"}).eq("user_id",user.id).in(column,values.slice(i,i+100)).order("id").range(offset,offset+499);
    if(result.error||result.count===null||audit.length+result.data.length>20000)return unavailable;
    audit.push(...result.data);
    if(offset+result.data.length>=result.count)break;
    if(result.data.length!==500)return unavailable;
   }
  }
 }
 audit.sort((a,b)=>b.created_at.localeCompare(a.created_at)||b.id.localeCompare(a.id));
 const notice=typeof q.notice==="string"&&Object.hasOwn(notices,q.notice)?notices[q.notice]:null;
 const error=typeof q.error==="string"&&Object.hasOwn(errors,q.error)?errors[q.error]:null;
 const context=<><input type="hidden" name="semester_id" value={viewing.id}/><input type="hidden" name="view_date" value={date}/></>;
 const markingAllowed=!readonly&&inBounds&&date<=today;
 const dateState=readonly?"archived":date===today?"today":date<today?"historical":"future";
 const dateLabel=readonly?"Archived record":dateState==="today"?"Today":dateState==="historical"?"Historical date":"Future date";
 return <main id="foundation-main" tabIndex={-1} className="attendance-workspace mx-auto max-w-6xl space-y-6 px-4 py-8">
  <WorkspaceNav current="attendance" history={readonly?viewing.id:undefined}/>
  <header className="attendance-page-header">
   <p className="attendance-eyebrow">Daily attendance and records</p>
   <h1 className="attendance-heading">My attendance — S{viewing.semester}</h1>
   <p className="attendance-page-description">{readonly?"Archived semester — read only.":"Recorded outcomes only. Planned classes are not attendance."}</p>
  </header>
  {notice&&<p className="attendance-notice attendance-notice-success" role="status">{notice}</p>}
  {error&&<p className="attendance-notice attendance-notice-error" role="alert">{error}</p>}
  {archives.length>0&&<nav className="flex flex-wrap gap-3" aria-label="Attendance history"><Link href={path} className="underline">Active attendance</Link>{archives.map(s=><Link key={s.id} href={path+"?history="+s.id} className="underline">Archived S{s.semester} ({s.created_at.slice(0,10)})</Link>)}</nav>}
  <div className="attendance-current-layout">
   <div className="attendance-current-work">
    <section className={panel+" attendance-date-panel"}>
     <div className="attendance-date-heading">
      <div><p className="attendance-eyebrow">Selected academic day</p><h2 className="text-xl font-semibold">Choose attendance date</h2></div>
      <span className="attendance-date-state" data-date-state={dateState}>{dateLabel}</span>
     </div>
     <form action={path} method="get" className="attendance-date-form">{readonly&&<input name="history" type="hidden" value={viewing.id}/>}<label className="block">Attendance date<input className={field} aria-label="Attendance date" name="date" type="date" defaultValue={date} max={today} required/></label><button className={button}>View attendance date</button></form>
     <p className="attendance-date-context">{date}{date>today?" — Future recording is unavailable.":!inBounds?" — Outside semester dates.":plan.holiday?" — Timetable holiday; manual recording remains available.":""}</p>
    </section>
    {markingAllowed&&<p className="attendance-timetable-note">Class replaced or a special working day? <Link className="underline" href={previewPath+"/timetable?date="+date}>Adjust this date’s timetable</Link> before marking. If the original class was already recorded, correct or void it first.</p>}
    {markingAllowed&&<MarkEditor key={viewing.id+":"+date+":"+occupied.map(e=>e.id+":"+e.updated_at).join(",")+":"+JSON.stringify(cutoffs)} semesterId={viewing.id} date={date} subjects={eligible} planned={plan.planned.map(e=>({subject_id:e.subject_id,start_period:e.start_period,end_period:e.end_period}))} occupied={occupied.map(e=>({start_period:e.start_period,end_period:e.end_period}))} cutoffs={cutoffs}/>}
   </div>
   <section className={panel+" attendance-saved-records"}><h2 className="text-xl font-semibold">Recorded attendance for {date}</h2>
   {dayRows.length===0?<p className="ux-message ux-message-empty">No attendance recorded for this date.</p>:dayRows.map(e=>{
    const mutable=markingAllowed&&!e.voided_at&&eligible.some(s=>s.id===e.student_subject_id);
    return <article key={e.id} aria-label={name(e.student_subject_id)+" P"+(e.start_period??"unknown")} className="attendance-record space-y-2">
      <h3 className="font-semibold">{name(e.student_subject_id)} · {e.start_period===null?"Unknown historical periods":"P"+e.start_period+"–P"+e.end_period}</h3>
      <p className="attendance-record-details"><span className="attendance-record-outcome" data-attendance-status={e.voided_at?"voided":e.status}>{e.voided_at?"Voided":e.status}</span>{" · "}{e.units} stored units{" · "}{e.source}</p>
      {e.void_reason&&<p>Void reason: {e.void_reason}</p>}
      {mutable&&<details><summary className="cursor-pointer font-medium">Correct or void record</summary>
       {e.source!=="legacy"&&<form action={correctMark} className="space-y-2 py-2">{context}<input type="hidden" name="subject_id" value={e.student_subject_id}/><input type="hidden" name="attendance_id" value={e.id}/><label className="block">Corrected outcome<select aria-label="Corrected outcome" name="status" defaultValue={e.status} className={field}><option value="present">Present</option><option value="absent">Absent</option><option value="cancelled">Cancelled</option></select></label><label className="block">Correction reason<input className={field} name="reason" required maxLength={300}/></label><label className="attendance-confirmation flex gap-2"><input name="confirm_correction" type="checkbox" value="yes" required/>Confirm correction.</label><button className={button}>Save correction</button></form>}
       <form action={voidMark} className="space-y-2 py-2">{context}<input type="hidden" name="subject_id" value={e.student_subject_id}/><input type="hidden" name="attendance_id" value={e.id}/><label className="block">Void reason<input className={field} name="reason" required maxLength={300}/></label><label className="attendance-confirmation flex gap-2"><input name="confirm_correction" type="checkbox" value="yes" required/>Confirm voiding; the audit record remains.</label><button className={button}>Void attendance record</button></form>
      </details>}
    </article>;
   })}
   </section>
  </div>
  <InsightsTarget>
   {eligible.length===0
    ?<p className="ux-message ux-message-empty">No active subjects are available for attendance insights.</p>
    :<>
      <RiskOverview subjects={eligible.map(s=>({id:s.id,name:s.name,counts:countsFor(rows.filter(e=>e.student_subject_id===s.id),baselinesBySubject.get(s.id)??null),target:s.attendance_target}))}/>
      <AttendanceInsights subjects={eligible.map(s=>({id:s.id,name:s.name,counts:countsFor(rows.filter(e=>e.student_subject_id===s.id),baselinesBySubject.get(s.id)??null),target:s.attendance_target,countingMode:s.counting_mode==="per_session"?"per_session" as const:"per_period" as const}))}/>
     </>}
  </InsightsTarget>
  <section className="space-y-3" aria-label="Subject attendance summaries"><h2 className="text-xl font-semibold">Subject attendance</h2>
  {subjects.data.map(s=>{
   const baseline=baselinesBySubject.get(s.id)??null, own=rows.filter(e=>e.student_subject_id===s.id),c=countsFor(own,baseline),info=subjectIntelligence(c,s.attendance_target),canEdit=!readonly&&s.status==="active";
   return <article key={s.id} aria-label={s.name+" attendance summary"} className={panel}>
    <h3 className="font-semibold">{s.name} {s.code&&<small>({s.code})</small>}</h3>
    {s.status==="archived"&&<p>Archived replacement subject — read only</p>}
    <p className="attendance-percentage">{info.percentage===null?"Not started":formatAttendancePercentage(c)}</p>
    {info.percentage!==null&&<progress className="attendance-progress" value={info.percentage} max={100} aria-label={s.name+" attendance percentage"}/>}
    {info.percentage===null?<p>No attendance recorded.</p>:<p>{attendanceLevelLabels[info.level]}</p>}
    <p>{c.attended} attended / {c.total} counted units · {info.missed} missed</p>
    <div className="attendance-target-grid" aria-label="Attendance targets">
     {info.targets.map(t=><div key={t.target} className="attendance-target">
      <p className="font-medium">{t.target}% {t.target===75||t.target===85?"reference target":"configured target"}{t.target===s.attendance_target&&(t.target===75||t.target===85)?" (configured)":""}</p>
      {t.meets===null?<p className="text-sm">Not assessed — no counted attendance.</p>:<p className="text-sm">{t.meets?"Target met":"Below target"}</p>}{t.meets!==null&&<div className="attendance-target-values"><span>Allowable absences: <strong>{t.safe}</strong></span><span>Recovery units: <strong>{t.recovery===null?"Unattainable":t.recovery}</strong></span></div>}
     </div>)}
    </div>
    <p className="text-sm">Targets are assessed before rounding. Attendance status is not an examination eligibility decision.</p>
    <p className="text-sm">Current counting: {s.counting_mode==="per_session"?"Per session":"Per period"}. Past units are not recalculated.</p>
    <p>{baseline?"Baseline "+baseline.attended_classes+"/"+baseline.total_classes+" through "+baseline.cutoff_date+" (inclusive).":"No baseline recorded."}</p>
    {baseline&&own.some(e=>!e.voided_at&&e.attendance_date<=baseline.cutoff_date)&&<p role="alert">Historical rows overlap the baseline. They are excluded from this total to avoid double counting. Review imported data before relying on this summary.</p>}
    {canEdit&&<details><summary className="cursor-pointer font-medium">{baseline?"Revise existing baseline":"Enter previous attendance baseline"}</summary>
      <form action={saveBaseline} className="space-y-2 py-2">{context}<input type="hidden" name="subject_id" value={s.id}/>
       <p className="text-sm">Use verified historical totals in counted units. The cutoff includes the entire date. Recorded non-voided rows on or before it must be reconciled first; no records are silently deleted.</p>
       <label className="block">Baseline cutoff date<input type="date" name="cutoff_date" className={field} defaultValue={baseline?.cutoff_date??date} max={today} required/></label>
       <div className="grid grid-cols-2 gap-2"><label>Total counted units<input className={field} name="total" type="number" min="0" max="1000000" step="1" required defaultValue={baseline?.total_classes??""}/></label><label>Attended units<input className={field} name="attended" type="number" min="0" max="1000000" step="1" required defaultValue={baseline?.attended_classes??""}/></label></div>
       <label className="block">Baseline reason{baseline?" (required)":" (optional)"}<input className={field} name="reason" required={!!baseline} maxLength={300}/></label>
       <label className="attendance-confirmation flex gap-2"><input name="confirm_baseline" type="checkbox" value="yes" required/>Confirm totals and inclusive cutoff.</label><button className={button}>Save baseline</button>
      </form>
    </details>}
    {canEdit&&<p className="text-sm text-muted-foreground">Planning tools: simulate a future result, estimate leave impact, calculate recovery, or compare goal scenarios. Expand each planner for its inputs. All estimates are read-only.</p>}
    <AttendanceProvenance rows={own} baseline={baseline} unit={s.counting_mode==="per_session"?"sessions":"periods"}/>
    {canEdit&&<Prediction counts={c} target={s.attendance_target} countingMode={s.counting_mode==="per_session"?"per_session":"per_period"}/>}
    {canEdit&&<LeavePlanner counts={c} target={s.attendance_target} countingMode={s.counting_mode==="per_session"?"per_session":"per_period"}/>}
    {canEdit&&<RecoveryPlanner counts={c} target={s.attendance_target} countingMode={s.counting_mode==="per_session"?"per_session":"per_period"}/>}
    {canEdit&&<GoalSimulator counts={c} target={s.attendance_target} countingMode={s.counting_mode==="per_session"?"per_session":"per_period"}/>}
   </article>;
  })}</section>
  <section className={panel}><h2 className="text-xl font-semibold">Correction and baseline audit history</h2>
   {audit.length===0?<p>No corrections or baseline revisions.</p>:<ul className="space-y-2">{audit.map(a=><li key={a.id} className="break-words rounded-lg border border-current/20 p-2"><strong>{a.change_type==="baseline_revision"?"Baseline revision":a.change_type==="invalidation"?"Invalidation":"Correction"}</strong><p>{name(rows.find(e=>e.id===a.attendance_id)?.student_subject_id??baselines.find(e=>e.id===a.baseline_id)?.student_subject_id??"")}</p><p>{auditValues(a.previous_values)} → {auditValues(a.new_values)}</p><p>{a.reason}</p><small>{a.created_at.slice(0,10)}</small></li>)}</ul>}
  </section>
 </main>;
}
export default function AttendancePage({searchParams}:{searchParams:Params}){return <Suspense fallback={<WorkspaceLoading message="Loading attendance…"/>}><AttendanceContent searchParams={searchParams}/></Suspense>;}
