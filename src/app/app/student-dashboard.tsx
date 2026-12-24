import { Suspense } from "react";
import Link from "next/link";
import {previewPath} from "@/lib/foundation-preview/config";
import {previewClient} from "@/lib/foundation-preview/server";
import {todayIndia} from "@/lib/foundation-preview/timetable";
import {DashboardOverview,DashboardWelcome} from "@/components/app/dashboard/dashboard-overview";
import {summarizeDashboard,type DashboardRow,type DashboardBaseline} from "@/lib/foundation-preview/dashboard";
import {WorkspaceNav} from "./workspace-nav";

type DashboardProps = {client:Awaited<ReturnType<typeof previewClient>>;userId:string;semesterId:string;semester:number;fullName:string};
type OverviewProps = Omit<DashboardProps,"fullName"> & {date:string};

export default function StudentDashboard({client,userId,semesterId,semester,fullName}:DashboardProps){
 const date=todayIndia();
 // This component is reached only after verified user/profile/active semester reads.
 // Keep private data request-scoped; let the verified navigation render before totals.
 return <section className="acadyra-dashboard" aria-label="Student dashboard">
  <DashboardWelcome fullName={fullName} semester={semester} date={date}/>
  <WorkspaceNav current="dashboard"/>
  <Suspense fallback={<div className="dashboard-overview-placeholder"><p role="status" className="sr-only">Loading dashboard summaries…</p><div aria-hidden="true" className="workspace-placeholder-panel"/></div>}>
   <StudentDashboardOverview client={client} userId={userId} semesterId={semesterId} semester={semester} date={date}/>
  </Suspense>
 </section>;
}

async function StudentDashboardOverview({client,userId,semesterId,semester,date}:OverviewProps){
 const unavailable=<section className="dashboard-unavailable"><p role="alert">Unable to load complete dashboard totals. Open attendance to review records or reload this page.</p><Link className="underline" href={previewPath}>Reload dashboard</Link></section>;
 const readRows=async()=>{
  const rows:DashboardRow[]=[];
  let expected:number|null=null;
  // Include archived replacement rows for occupied-period detection; totals
  // only use the current allocation. No raw notes or audit payloads fetched.
  const seen=new Set<string>();
  for(let offset=0;;offset+=500){
   const page=await client.from("attendance").select("id,student_subject_id,attendance_date,status,units,voided_at,start_period,end_period",{count:"exact"}).eq("user_id",userId).eq("student_semester_id",semesterId).order("id").range(offset,offset+499);
   if(page.error||page.count===null||page.count>20000||(expected!==null&&page.count!==expected)||page.data.some(r=>seen.has(r.id))){return null;}
   expected=page.count;
   for(const row of page.data){seen.add(row.id);rows.push(row);}
   if(rows.length===expected)break;
   if(rows.length>expected||page.data.length!==500){return null;}
  }
  return rows;
 };
 const [subjects,week,exceptions,archives,rows]=await Promise.all([
  client.from("student_subjects").select("id,name,code,attendance_target,counting_mode",{count:"exact"}).eq("user_id",userId).eq("student_semester_id",semesterId).eq("status","active").order("name"),
  client.from("timetable").select("student_subject_id,day_of_week,start_period,end_period",{count:"exact"}).eq("user_id",userId).eq("student_semester_id",semesterId),
  client.from("timetable_exceptions").select("id,type,student_subject_id,start_period,end_period,reason",{count:"exact"}).eq("user_id",userId).eq("student_semester_id",semesterId).eq("exception_date",date),
  client.from("student_semesters").select("id,semester,created_at",{count:"exact"}).eq("user_id",userId).eq("status","archived").order("created_at",{ascending:false}),
  readRows()
 ]);
 let overview=unavailable;
 if(rows!==null&&!subjects.error&&subjects.count===subjects.data.length&&!week.error&&week.count===week.data.length&&!exceptions.error&&exceptions.count===exceptions.data.length&&!archives.error&&archives.count===archives.data.length){
  let complete=true;
  const ids=subjects.data.map(s=>s.id),baselines:DashboardBaseline[]=[];
  if(complete)for(let offset=0;offset<ids.length;offset+=100){
   const result=await client.from("attendance_baselines").select("student_subject_id,cutoff_date,total_classes,attended_classes",{count:"exact"}).eq("user_id",userId).in("student_subject_id",ids.slice(offset,offset+100));
   if(result.error||result.count!==result.data.length){complete=false;break;}
   baselines.push(...result.data);
  }
  if(complete){
   const view=summarizeDashboard(subjects.data,rows,baselines,week.data.map(e=>({subject_id:e.student_subject_id,day:e.day_of_week,start_period:e.start_period,end_period:e.end_period})),exceptions.data,date);
   overview=<DashboardOverview view={view} date={date} archives={archives.data} semester={semester} emptyWeek={week.count===0}/>;
  }
 }
 return overview;
}
