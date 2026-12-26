import {WorkspaceNav} from "../workspace-nav";
import "./subjects.css";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { previewClient, verifiedPreviewUser } from "@/lib/foundation-preview/server";
import { previewPath } from "@/lib/foundation-preview/config";
import { groupCourses } from "@/lib/foundation-preview/input";
import { nextAvailableSemester } from "@/lib/foundation-preview/subject-input";
import { addSubject, savePreferences, replaceSubject, advanceSemester } from "./actions";
import { SubjectSubmitButton } from "./subject-submit-button";

const path = previewPath+"/subjects";
const field = "subject-field";
const button = "subject-button";
const panel = "subject-panel space-y-3";
const notices: Record<string,string> = {added:"Custom subject added.",preferences:"Subject preferences saved.",replaced:"Choice replaced. Previous attendance remains with the archived subject.",advanced:"Next semester activated. Previous semester archived."};
const errors: Record<string,string> = {invalid:"Check the fields and confirm the operation.",save:"The save could not be confirmed. Reload and verify the current subjects before retrying.",stale:"Your active semester has changed. Review it before retrying."};
const labels: Record<string,string> = {science:"Science subject",wellness:"Wellness subject",hmc:"Humanities subject"};
type Params = Promise<{history?:string;notice?:string;error?:string}>;

async function SubjectsContent({searchParams}:{searchParams:Params}) {
  await connection();
  const client = await previewClient();
  const user = await verifiedPreviewUser(client);
  if (!user) redirect(previewPath);
  const query = await searchParams;
  const semesters = await client.from("student_semesters").select("id,semester,branch_id,status,created_at").eq("user_id",user.id).order("created_at",{ascending:false});
  if (semesters.error) return <main id="foundation-main" tabIndex={-1} className="p-6"><p role="alert">Unable to load your semesters. Try again.</p><Link href={previewPath}>Back to dashboard</Link></main>;
  const active = semesters.data.find(s=>s.status==="active");
  if (!active) redirect(previewPath);
  const archives = semesters.data.filter(s=>s.status==="archived");
  const viewing = query.history ? archives.find(s=>s.id===query.history) : active;
  const message = typeof query.notice==="string" && Object.hasOwn(notices,query.notice) ? notices[query.notice] : null;
  const error = typeof query.error==="string" && Object.hasOwn(errors,query.error) ? errors[query.error] : null;
  if (!viewing) return <main id="foundation-main" tabIndex={-1} className="p-6"><p role="alert">Archived semester unavailable.</p><Link href={path}>Back to active subjects</Link></main>;
  const readonly = viewing.status==="archived";
  const [subjects,catalogue] = await Promise.all([
    client.from("student_subjects").select("id,name,code,type,source,status,curriculum_id,attendance_target,counting_mode").eq("user_id",user.id).eq("student_semester_id",viewing.id).order("name"),
    client.from("curriculum").select("id,semester,allocation_type,selection_slot,minimum_selections,maximum_selections,subjects(code,name)").eq("branch_id",viewing.branch_id).eq("is_active",true).order("id"),
  ]);
  if (subjects.error || catalogue.error) return <main id="foundation-main" tabIndex={-1} className="p-6"><p role="alert">Unable to load subject information. Try again.</p><Link href={previewPath}>Back to dashboard</Link></main>;
  const courses = catalogue.data.filter(c=>c.semester===viewing.semester);
  const next = readonly ? null : nextAvailableSemester(active.semester,[...new Set(catalogue.data.map(c=>c.semester))]);
  const plan = next===null ? null : groupCourses(catalogue.data.filter(c=>c.semester===next));
  const suggestions = next===null ? null : await client.rpc("foundation_rotation_suggestions",{p_branch:active.branch_id,p_semester:next});
  const current = subjects.data.filter(s=>s.status==="active");
  const retired = subjects.data.filter(s=>s.status==="archived");
  return <main id="foundation-main" tabIndex={-1} className="subject-workspace space-y-6" data-semester-state={readonly?"archived":"active"}>
    <WorkspaceNav current="subjects" history={readonly?viewing.id:undefined}/>
    <header className="subject-hero"><p className="subject-eyebrow">ACADEMIC WORKSPACE</p><h1 className="text-2xl font-semibold">My subjects — S{viewing.semester}</h1>
    <p className="subject-intro">Published catalogue subjects. {readonly?"Archived semester — read only.":"Manage your active semester."}</p><p className="subject-context">{readonly?"Review the subjects and saved settings from this semester.":"Review your assigned subjects, attendance preferences and semester choices."}</p><div className="subject-metrics"><div><strong>{current.length}</strong><span>{readonly?"Semester subjects":"Active subjects"}</span></div><div><strong>{retired.length}</strong><span>Archived subjects</span></div></div></header>
    {message && <p className="subject-notice" role="status">{message}</p>}
    {error && <p className="subject-notice subject-error" role="alert">{error}</p>}
    {archives.length>0 && <nav aria-label="Semester history" className="subject-history">
      <Link href={path} aria-current={!readonly?"page":undefined} className="underline">Active semester</Link>
      {archives.map(s=><Link key={s.id} href={path+"?history="+s.id} aria-current={readonly&&s.id===viewing.id?"page":undefined} className="underline">Archived S{s.semester} ({s.created_at.slice(0,10)})</Link>)}
    </nav>}
    <section aria-label="Semester subjects" className="subject-grid">
      <div className="subject-section-heading"><h2 className="ux-section-title">{readonly?"Semester subjects":"Current subjects"}</h2><p className="subject-context">{readonly?"Saved subject information is read only.":"Each subject has its own saved target and counting method."}</p></div>
      {current.length===0 && <p className="subject-empty">No subjects available.</p>}
      {current.map(s=>{
        const course = courses.find(c=>c.id===s.curriculum_id);
        const alternatives = course?.selection_slot && course.allocation_type!=="fixed" ? courses.filter(c=>c.id!==course.id && c.selection_slot===course.selection_slot && c.allocation_type===course.allocation_type && c.subjects && !current.some(other=>other.curriculum_id===c.id || other.code===c.subjects?.code)) : [];
        return <article key={s.id} aria-label={s.name} className={panel+" subject-card"}>
          <div className="subject-card-heading"><span className="subject-eyebrow">{readonly?"READ ONLY":"ACTIVE SUBJECT"}</span><h2 className="font-semibold">{s.name} {s.code && <small>({s.code})</small>}</h2></div>
          <p className="subject-category">{s.source==="custom"?"Personal custom subject":course?.allocation_type==="fixed"?"Compulsory":course?.allocation_type==="rotational"?"Rotational":course?.allocation_type==="elective"?"Elective":"Official subject"} · {s.type}</p>
          {!readonly && <dl className="subject-saved"><div><dt>Saved attendance target</dt><dd>{s.attendance_target}%</dd></div><div><dt>Saved counting method</dt><dd>{s.counting_mode==="per_session"?"Per session":"Per period"}</dd></div></dl>}
          {readonly ? <p className="subject-context">Target {s.attendance_target}% · {s.counting_mode==="per_session"?"Per session":"Per period"}</p> : <>
            <details className="subject-disclosure"><summary>Attendance preferences</summary>
            <form action={savePreferences} className="subject-form space-y-2">
              <h3 className="subject-form-title">Edit saved preferences</h3>
              <p className="subject-context">Edits apply only after you save and the server confirms them.</p>
              <input type="hidden" name="semester_id" value={active.id}/><input type="hidden" name="subject_id" value={s.id}/>
              <label className="block">Attendance target (%)<input name="target" type="number" min={75} max={100} step="0.01" required defaultValue={s.attendance_target} className={field}/></label>
              <label className="block">Counting method<select name="counting_mode" aria-label="Counting method" defaultValue={s.counting_mode} className={field}><option value="per_period">Each period</option><option value="per_session">Entire session once</option></select></label>
              <p className="subject-preservation-note text-sm">Counting changes affect future attendance only. Existing units are preserved.</p>
              <SubjectSubmitButton className={button} pendingLabel="Saving preferences…">Save preferences</SubjectSubmitButton>
            </form></details>
            {alternatives.length>0 && <details className="subject-disclosure space-y-2">
              <summary className="cursor-pointer font-medium">Correct subject choice</summary>
              <form action={replaceSubject} className="subject-form space-y-2">
                <input type="hidden" name="semester_id" value={active.id}/><input type="hidden" name="subject_id" value={s.id}/>
                <label className="block">Replacement subject<select name="curriculum_id" aria-label="Replacement subject" defaultValue="" required className={field}><option value="" disabled>Choose actual assigned subject</option>{alternatives.map(c=><option key={c.id} value={c.id}>{c.subjects?.name} ({c.subjects?.code})</option>)}</select></label>
                <label className="subject-confirmation flex items-start gap-2"><input type="checkbox" name="confirm_archive" value="yes" required className="mt-1"/>I confirm: the old subject is archived, its attendance and baseline are retained, and its timetable entries and exceptions are removed. Nothing is transferred.</label>
                <SubjectSubmitButton className={button+" subject-consequence"} pendingLabel="Replacing subject…">Replace subject</SubjectSubmitButton>
              </form>
            </details>}
            {course?.selection_slot && course.allocation_type!=="fixed" && alternatives.length===0 && <p className="subject-context">No other eligible alternatives are available for this choice.</p>}
          </>}
        </article>;
      })}
    </section>
    {retired.length>0 && <section className={panel+" subject-archive"}><h2 className="font-semibold">Archived subjects</h2><ul>{retired.map(s=><li key={s.id}>{s.name} {s.code && <small>({s.code})</small>} — target {s.attendance_target}% · read only</li>)}</ul></section>}
    {!readonly && <>
      <section className={panel+" subject-management"}>
        <details className="subject-disclosure"><summary>Add personal subject</summary><p className="subject-context">Add a subject that belongs to your personal academic workspace.</p>
        <form action={addSubject} className="subject-form space-y-3">
          <input type="hidden" name="semester_id" value={active.id}/>
          <label className="block">Subject name<input name="name" required maxLength={100} className={field}/></label>
          <label className="block">Optional subject code<input name="code" maxLength={30} className={field}/></label>
          <label className="block">Subject type<select name="type" aria-label="Subject type" className={field}><option value="theory">Theory</option><option value="practical">Practical</option><option value="combined">Combined</option></select></label>
          <SubjectSubmitButton className={button} pendingLabel="Adding subject…">Add custom subject</SubjectSubmitButton>
        </form></details>
      </section>
      <section className={panel+" subject-management"}>
        <details className="subject-disclosure"><summary>Semester progression</summary>
        {next===null || !plan ? <p>Next semester unavailable in the verified test scope. Your current semester stays active.</p> : <form action={advanceSemester} className="subject-form space-y-3">
          <p className="subject-rollover-intro">Start S{next} with these compulsory subjects and confirm your actual choices. The current semester will become read only.</p>
          <input type="hidden" name="branch" value={active.branch_id}/><input type="hidden" name="semester" value={next}/><input type="hidden" name="archive_semester_id" value={active.id}/>
          <ul className="subject-compulsory list-disc pl-5">{plan.fixed.map(c=><li key={c.id}>{c.subjects?.name}</li>)}</ul>
          {suggestions?.error && <p>Rotation suggestions unavailable; confirm choices manually.</p>}
          {plan.groups.map(g=><label key={g.slot} className="block">{labels[g.slot]??g.slot} — S{next}<select name="choice" aria-label={(labels[g.slot]??g.slot)+" — S"+next} defaultValue="" required className={field}><option value="" disabled>Choose actual assigned subject</option>{g.courses.map(c=><option key={c.id} value={c.id}>{c.subjects?.name} ({c.subjects?.code}){suggestions?.data?.some(s=>s.curriculum_id===c.id&&s.suggested)?" — Suggested from previous semester":""}</option>)}</select></label>)}
          <label className="subject-confirmation flex items-start gap-2"><input type="checkbox" name="confirm_rollover" value="yes" required className="mt-1"/>Archive S{active.semester} and start S{next}. Existing subjects and attendance stay in the previous semester.</label>
          <SubjectSubmitButton className={button+" subject-consequence"} pendingLabel="Starting next semester…">Start next semester</SubjectSubmitButton>
        </form>}
      </details></section>
    </>}
  </main>;
}
export default function SubjectsPage({searchParams}:{searchParams:Params}) {
  return <SubjectsContent searchParams={searchParams}/>;
}
