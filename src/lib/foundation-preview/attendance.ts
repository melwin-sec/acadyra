import {validDate,todayIndia,overlaps,type Entry} from "./timetable";
import {matchesBaselinePercentage} from "./baseline-percentage";

export type MarkStatus="present"|"absent"|"cancelled";
export type MarkEntry={subject_id:string;start_period:number;end_period:number;status:MarkStatus;source:"manual"|"timetable";request_key:string;notes?:string};
export type AttendanceRow={attendance_date:string;status:string;units:number;voided_at:string|null};
export type Baseline={cutoff_date:string;total_classes:number;attended_classes:number};
export type Counts={attended:number;total:number};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
function single(f:FormData,k:string){const a=f.getAll(k);return a.length===1&&typeof a[0]==="string"?a[0]:null;}
function id(f:FormData,k:string){const v=single(f,k);return v&&uuid.test(v)?v:null;}
function integer(v:unknown,max:number){return typeof v==="number"&&Number.isSafeInteger(v)&&v>=0&&v<=max;}
function record(v:unknown):v is Record<string,unknown>{return typeof v==="object"&&v!==null&&!Array.isArray(v);}
function status(v:unknown):v is MarkStatus{return v==="present"||v==="absent"||v==="cancelled";}
export function parseMarks(v:unknown):MarkEntry[]|null {
 if(!Array.isArray(v)||v.length<1||v.length>49)return null;
 const result:MarkEntry[]=[];const keys=new Set<string>();
 for(const e of v){
  if(!record(e)||typeof e.subject_id!=="string"||!uuid.test(e.subject_id)||typeof e.request_key!=="string"||!uuid.test(e.request_key)||keys.has(e.request_key)||!status(e.status)||!(e.source==="manual"||e.source==="timetable")||typeof e.start_period!=="number"||typeof e.end_period!=="number"||!integer(e.start_period,7)||!integer(e.end_period,7)||e.start_period<1||e.end_period<e.start_period)return null;
  if(e.notes!==undefined&&(typeof e.notes!=="string"||e.notes.length>300))return null;
  const entry:MarkEntry={subject_id:e.subject_id,request_key:e.request_key,status:e.status,source:e.source,start_period:e.start_period,end_period:e.end_period,...(typeof e.notes==="string"&&e.notes.trim()?{notes:e.notes.trim()}:{})};
  if(result.some(x=>overlaps({...x,day:1},{...entry,day:1})))return null;
  keys.add(entry.request_key);result.push(entry);
 }
 return result;
}
export function readMarks(f:FormData,today=todayIndia()){
 const semester_id=id(f,"semester_id"),date=single(f,"date"),raw=single(f,"entries");
 if(!semester_id||!validDate(date)||date>today||!raw||raw.length>30000||single(f,"confirm_marks")!=="yes")return null;
 try{const entries=parseMarks(JSON.parse(raw));return entries?{semester_id,date,entries}:null;}catch{return null;}
}
export function readBaseline(f:FormData,today=todayIndia()){
 const semester_id=id(f,"semester_id"),subject_id=id(f,"subject_id"),cutoff_date=single(f,"cutoff_date"),t=single(f,"total"),a=single(f,"attended"),reason=single(f,"reason");
 if(!semester_id||!subject_id||!validDate(cutoff_date)||cutoff_date>today||t===null||a===null||!/^\d{1,7}$/.test(t)||!/^\d{1,7}$/.test(a)||reason===null||reason.length>300)return null;
 const total=Number(t),attended=Number(a);
 if(total>1000000||attended>total||single(f,"confirm_baseline")!=="yes")return null;
 // Optional percentage is a consistency check, not a stored or fabricated total.
 if(f.has("official_percentage")){
  const percentage=single(f,"official_percentage");
  if(percentage===null||(percentage.trim()!==""&&!matchesBaselinePercentage(percentage,total,attended)))return null;
 }
 return {semester_id,subject_id,cutoff_date,total,attended,reason:reason.trim()};
}
export function readCorrection(f:FormData,voiding:boolean){
 const semester_id=id(f,"semester_id"),subject_id=id(f,"subject_id"),attendance_id=id(f,"attendance_id"),reason=single(f,"reason"),next=single(f,"status");
 if(!semester_id||!subject_id||!attendance_id||!reason?.trim()||reason.length>300||single(f,"confirm_correction")!=="yes"||(!voiding&&!status(next)))return null;
 return {semester_id,subject_id,attendance_id,reason:reason.trim(),...(voiding?{}:{status:next})};
}
export function countsFor(rows:AttendanceRow[],baseline:Baseline|null):Counts{
 let total=baseline?.total_classes??0,attended=baseline?.attended_classes??0;
 for(const row of rows){
  if(row.voided_at||(baseline&&row.attendance_date<=baseline.cutoff_date))continue;
  if(row.status==="present"||row.status==="late"){total+=row.units;attended+=row.units;}
  else if(row.status==="absent")total+=row.units;
 }
 return {total,attended};
}
// Integer hundredths of one percent avoid threshold errors at exact boundaries.
export function intelligence({attended,total}:Counts,target:number){
 const bps=Math.round(target*100);
 const percentage=total===0?null:attended/total*100;
 const meets=total===0?null:attended*10000>=total*bps;
 const safe=total===0?0:Math.max(0,Math.floor((attended*10000-total*bps)/bps));
 const deficit=total*bps-attended*10000;
 const recovery=deficit<=0?0:bps===10000?null:Math.ceil(deficit/(10000-bps));
 return {percentage,meets,safe,recovery};
}
export type AttendanceLevel="not_started"|"critical"|"below_minimum"|"threshold_met"|"excellent";
export const attendanceLevelLabels:Record<AttendanceLevel,string>={
 not_started:"Not started",critical:"Critical",below_minimum:"Below minimum",threshold_met:"Attendance threshold met",excellent:"Excellent"
};
export function attendanceLevel({attended,total}:Counts):AttendanceLevel{
 if(total===0)return "not_started";
 if(attended*100>=85*total)return "excellent";
 if(attended*100>=75*total)return "threshold_met";
 if(attended*100>=60*total)return "below_minimum";
 return "critical";
}
// Preserve the existing configured subject target; true preference inheritance
// requires a later schema change. Always include both standard references.
export function subjectIntelligence(c:Counts,configuredTarget:number){
 const targets=[...new Set([75,85,configuredTarget])].sort((a,b)=>a-b).map(target=>({target,...intelligence(c,target)}));
 return {...c,missed:c.total-c.attended,level:attendanceLevel(c),targets,...intelligence(c,configuredTarget)};
}
export function simulate(c:Counts,present:number,absent:number,target:number){
 if(!integer(present,10000)||!integer(absent,10000))return null;
 const projected={attended:c.attended+present,total:c.total+present+absent};
 return {...projected,...intelligence(projected,target)};
}
export function periodUnits(entry:Pick<Entry,"start_period"|"end_period">,mode:string){return mode==="per_session"?1:entry.end_period-entry.start_period+1;}

// Display a conservative two-decimal percentage without rounding across a target.
// Use counted integers, not the floating-point percentage used for progress bars.
export function formatAttendancePercentage({attended,total}:Counts):string {
 if(total===0)return "Not started";
 const hundredths=Number(BigInt(attended)*BigInt(10000)/BigInt(total));
 return (hundredths/100).toFixed(2)+"%";
}
