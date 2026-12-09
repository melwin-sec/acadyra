import Link from "next/link";
import {previewPath} from "@/lib/foundation-preview/config";
import {previewClient} from "@/lib/foundation-preview/server";
import {todayIndia} from "@/lib/foundation-preview/timetable";
import {summarizeDashboard,type DashboardRow,type DashboardBaseline} from "@/lib/foundation-preview/dashboard";
import {WorkspaceNav} from "./workspace-nav";

const panel="space-y-3 rounded-xl border border-current/20 p-4";
const outcomeLabels:Record<string,string>={present:"Present",absent:"Absent",cancelled:"Cancelled outcome",late:"Late",excused:"Excused",baseline:"Included in baseline",review:"Review recorded periods",unrecorded:"Not recorded"};
export default async function StudentDashboard({client,userId,semesterId,semester,fullName}:{client:Awaited<ReturnType<typeof previewClient>>;userId:string;semesterId:string;semester:number;fullName:string}){
 const date=todayIndia();
 const unavailable=<section className={panel}><p role="alert">Unable to load complete dashboard totals. Open attendance to review records or reload this page.</p><Link className="underline" href={previewPath}>Reload dashboard</Link></section>;
 const [subjects,week,exceptions,archives]=await Promise.all([
  client.from("student_subjects").select("id,name,code,attendance_target,counting_mode",{count:"exact"}).eq("user_id",userId).eq("student_semester_id",semesterId).eq("status","active").order("name"),
  client.from("timetable").select("student_subject_id,day_of_week,start_period,end_period",{count:"exact"}).eq("user_id",userId).eq("student_semester_id",semesterId),
  client.from("timetable_exceptions").select("id,type,student_subject_id,start_period,end_period,reason",{count:"exact"}).eq("user_id",userId).eq("student_semester_id",semesterId).eq("exception_date",date),
  client.from("student_semesters").select("id,semester,created_at",{count:"exact"}).eq("user_id",userId).eq("status","archived").order("created_at",{ascending:false})
 ]);
 let overview=unavailable;
 if(!subjects.error&&subjects.count===subjects.data.length&&!week.error&&week.count===week.data.length&&!exceptions.error&&exceptions.count===exceptions.data.length&&!archives.error&&archives.count===archives.data.length){
  const rows:DashboardRow[]=[];
  let expected:number|null=null,complete=true;
  // Include archived replacement rows for occupied-period detection; totals
  // only use the current allocation. No raw notes or audit payloads fetched.
  const seen=new Set<string>();
  for(let offset=0;;offset+=500){
   const page=await client.from("attendance").select("id,student_subject_id,attendance_date,status,units,voided_at,start_period,end_period",{count:"exact"}).eq("user_id",userId).eq("student_semester_id",semesterId).order("id").range(offset,offset+499);
   if(page.error||page.count===null||page.count>20000||(expected!==null&&page.count!==expected)||page.data.some(r=>seen.has(r.id))){complete=false;break;}
   expected=page.count;
   for(const row of page.data){seen.add(row.id);rows.push(row);}
   if(rows.length===expected)break;
   if(rows.length>expected||page.data.length!==500){complete=false;break;}
  }
  const ids=subjects.data.map(s=>s.id),baselines:DashboardBaseline[]=[];
  if(complete)for(let offset=0;offset<ids.length;offset+=100){
   const result=await client.from("attendance_baselines").select("student_subject_id,cutoff_date,total_classes,attended_classes",{count:"exact"}).eq("user_id",userId).in("student_subject_id",ids.slice(offset,offset+100));
   if(result.error||result.count!==result.data.length){complete=false;break;}
   baselines.push(...result.data);
  }
  if(complete){
   const view=summarizeDashboard(subjects.data,rows,baselines,week.data.map(e=>({subject_id:e.student_subject_id,day:e.day_of_week,start_period:e.start_period,end_period:e.end_period})),exceptions.data,date);
   overview=<>
    <section aria-label="Semester dashboard" className="space-y-3">
     <h3 className="text-xl font-semibold">Semester overview</h3>
     <dl className="foundation-dashboard-grid">
      <div className="foundation-metric"><dt>Overall attendance</dt><dd>{view.percentage===null?"—":view.percentage.toFixed(2)+"%"}</dd><span className="text-sm">{view.totals.attended}/{view.totals.total} counted units</span></div>
      <div className="foundation-metric"><dt>Below target</dt><dd>{view.below}</dd><span className="text-sm">Subjects needing attention</span></div>
      <div className="foundation-metric"><dt>Active subjects</dt><dd>{subjects.data.length}</dd><span className="text-sm">{view.unmeasured} without counted attendance</span></div>
      <div className="foundation-metric"><dt>Today’s recorded sessions</dt><dd>{view.recordedToday}</dd><span className="text-sm">{view.planned.length} effective planned classes</span></div>
     </dl>
     <p className="text-sm text-muted">Combined attendance is informational. Each subject has its own target; cancelled and voided records do not contribute units.</p>
     {view.overlap&&<p role="alert">Some historical records overlap a baseline. Review attendance before relying on totals.</p>}
    </section>
    <div className="foundation-dashboard-columns">
     <section className={panel} aria-label="Today's schedule"><h3 className="font-semibold">Today’s schedule · {date}</h3>
      {view.holiday?<p>Timetable holiday.</p>:view.planned.length===0?<p>No effective classes planned today. Manual attendance remains available.</p>:<div className="space-y-2">{view.planned.map(e=><div key={e.start_period} className="rounded-lg border border-current/20 p-2"><p className="font-medium">P{e.start_period}–P{e.end_period} · {subjects.data.find(s=>s.id===e.subject_id)?.name??"Unavailable subject"}</p><p className="text-sm">{outcomeLabels[e.outcome]??"Review outcome"}</p></div>)}</div>}
      <Link className="underline font-medium" href={previewPath+"/attendance?date="+date}>Record today’s attendance</Link>
     </section>
     <section className={panel} aria-label="Attendance priorities"><h3 className="font-semibold">Attendance priorities</h3>
      {view.below===0?<p>{view.unmeasured===subjects.data.length?"No counted attendance yet. Enter a baseline or record classes to assess targets.":"No measured subject is below its target."}</p>:<div className="space-y-2">{view.summaries.filter(s=>s.meets===false).sort((a,b)=>(a.percentage??0)-(b.percentage??0)).map(s=><div key={s.id} className="rounded-lg border border-current/20 p-2"><p className="font-medium">{s.name}</p><p className="text-sm">{s.percentage?.toFixed(2)}% · Target {s.attendance_target}%</p><p className="text-sm">Recovery: {s.recovery===null?"Unattainable":s.recovery+" attended units"}</p></div>)}</div>}
      <Link href={previewPath+"/attendance"} className="underline font-medium">Review subject intelligence</Link>
     </section>
    </div>
    <section className={panel} aria-label="Active academic subjects"><h3 className="font-semibold">Your subjects</h3><ul className="space-y-2">{view.summaries.map(s=><li key={s.id} className="flex flex-wrap justify-between gap-2 border-b border-current/10 py-2"><span>{s.name} {s.code&&<small>({s.code})</small>}</span><span className="text-sm font-medium">{s.percentage===null?"No counted attendance":s.percentage.toFixed(2)+"%"} · {s.meets===null?"Not assessed":s.meets?"At target":"Below target"}</span></li>)}</ul></section>
    {archives.data.length>0&&<section className={panel}><h3 className="font-semibold">Academic history</h3><p className="text-sm">Archived semesters are read only.</p>{archives.data.map(s=><Link key={s.id} className="block underline" href={previewPath+"/attendance?history="+s.id}>View archived S{s.semester} attendance ({s.created_at.slice(0,10)})</Link>)}</section>}
   </>;
  }
 }
 return <section className="space-y-6">
  <h2 className="text-xl font-semibold">Welcome, {fullName}</h2>
  <p>Semester {semester} is active. Your profile and subject list are saved.</p>
  <WorkspaceNav current="dashboard"/>
  {overview}
 </section>;
}
