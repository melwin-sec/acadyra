import Link from "next/link";
import {previewPath} from "@/lib/foundation-preview/config";
import {previewClient} from "@/lib/foundation-preview/server";
import {todayIndia} from "@/lib/foundation-preview/timetable";
import {DashboardOverview,DashboardWelcome} from "@/components/app/dashboard/dashboard-overview";
import {summarizeDashboard,type DashboardRow,type DashboardBaseline} from "@/lib/foundation-preview/dashboard";
import {WorkspaceNav} from "./workspace-nav";

export default async function StudentDashboard({client,userId,semesterId,semester,fullName}:{client:Awaited<ReturnType<typeof previewClient>>;userId:string;semesterId:string;semester:number;fullName:string}){
 const date=todayIndia();
 const unavailable=<section className="dashboard-unavailable"><p role="alert">Unable to load complete dashboard totals. Open attendance to review records or reload this page.</p><Link className="underline" href={previewPath}>Reload dashboard</Link></section>;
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
   overview=<DashboardOverview view={view} date={date} archives={archives.data}/>;
  }
 }
 return <section className="acadyra-dashboard" aria-label="Student dashboard">
  <DashboardWelcome fullName={fullName} semester={semester}/>
  <WorkspaceNav current="dashboard"/>
  {overview}
  {!week.error && week.count === 0 && <p className="entry-note">Timetable setup is optional. <Link className="ux-link" href={previewPath+"/timetable"}>Set up your timetable</Link> now or return later.</p>}
 </section>;
}
