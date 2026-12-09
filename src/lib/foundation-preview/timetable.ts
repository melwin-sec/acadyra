import type { Json } from "./database.types";

export const DAYS = ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
export const PERIODS = [1,2,3,4,5,6,7];
export type Entry = {subject_id:string;day:number;start_period:number;end_period:number};
export type Timing = {start:string;end:string};
export type Timings = Record<string,Timing>;
export type ScheduleException = {id:string;type:string;student_subject_id:string|null;start_period:number|null;end_period:number|null;reason:string|null};
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const time = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;
function single(form:FormData,name:string) {
  const values=form.getAll(name);
  return values.length===1 && typeof values[0]==="string" ? values[0] : null;
}
function id(form:FormData,name:string) {
  const v=single(form,name);
  return v && uuid.test(v) ? v : null;
}
function jsonField(form:FormData,name:string):unknown {
  const raw=single(form,name);
  if (raw===null || raw.length>16000) return undefined;
  try {return JSON.parse(raw);} catch {return undefined;}
}
function isPeriod(n:unknown):n is number {return typeof n==="number" && Number.isInteger(n) && n>=1 && n<=7;}
function isRecord(x:unknown):x is Record<string,unknown> {return typeof x==="object" && x!==null && !Array.isArray(x);}
export function validDate(value:unknown):value is string {
  if (typeof value!=="string" || !/^[1-9][0-9]{3}-[0-9]{2}-[0-9]{2}$/.test(value)) return false;
  const date=new Date(value+"T00:00:00Z");
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0,10)===value;
}
export function todayIndia(now=new Date()) {
  const p=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now);
  const get=(key:string)=>p.find(x=>x.type===key)?.value;
  return get("year")+"-"+get("month")+"-"+get("day");
}
export function dayOfWeek(date:string) {
  return new Date(date+"T00:00:00Z").getUTCDay() || 7;
}
export function overlaps(a:Entry,b:Entry) {
  return a.day===b.day && a.start_period<=b.end_period && b.start_period<=a.end_period;
}
export function sortedEntries(entries:Entry[]) {
  return [...entries].sort((a,b)=>a.day-b.day || a.start_period-b.start_period);
}
export function parseEntries(value:unknown):Entry[]|null {
  if (!Array.isArray(value) || value.length>49) return null;
  const entries:Entry[]=[];
  for (const row of value) {
    if (!isRecord(row) || typeof row.subject_id!=="string" || !uuid.test(row.subject_id) || !isPeriod(row.day) || !isPeriod(row.start_period) || !isPeriod(row.end_period) || row.end_period<row.start_period) return null;
    const entry={subject_id:row.subject_id,day:row.day,start_period:row.start_period,end_period:row.end_period};
    if (entries.some(e=>overlaps(e,entry))) return null;
    entries.push(entry);
  }
  return sortedEntries(entries);
}
export function parseTimings(value:unknown):Timings|null {
  if (!isRecord(value)) return null;
  const result:Timings={};
  let previousEnd="";
  for(const key of Object.keys(value).sort()) {
    const row=value[key];
    if (!/^[1-7]$/.test(key)||!isRecord(row)||typeof row.start!=="string"||typeof row.end!=="string"||!time.test(row.start)||!time.test(row.end)||row.start>=row.end||previousEnd>row.start) return null;
    result[key]={start:row.start,end:row.end};
    previousEnd=row.end;
  }
  return result;
}
export function readWeek(form:FormData) {
  const semester_id=id(form,"semester_id"), entries=parseEntries(jsonField(form,"entries")), expected_ids=jsonField(form,"expected_ids");
  if(!semester_id||!entries||!Array.isArray(expected_ids)||expected_ids.length>49||expected_ids.some(v=>typeof v!=="string"||!uuid.test(v))||new Set(expected_ids).size!==expected_ids.length) return null;
  if (entries.length===0 && single(form,"confirm_empty")!=="yes") return null;
  return {semester_id,entries,expected_ids:(expected_ids as string[]).sort()};
}
export function readTimings(form:FormData) {
  const semester_id=id(form,"semester_id"), expected=jsonField(form,"expected_timings");
  if (!semester_id|| (expected!==null && !parseTimings(expected))) return null;
  const timings:Timings={};
  for(const p of PERIODS) {
    const start=single(form,"start_"+p),end=single(form,"end_"+p);
    if(start===null||end===null) return null;
    if(start||end) timings[String(p)]={start,end};
  }
  const parsed=parseTimings(timings);
  if(!parsed) return null;
  return {semester_id,timings:Object.keys(parsed).length?parsed:null,expected_timings:expected as Json};
}
export function readException(form:FormData) {
  const semester_id=id(form,"semester_id"),date=single(form,"date"),type=single(form,"type"),reason=single(form,"reason");
  if (!semester_id||!validDate(date)||reason===null||reason.length>300) return null;
  const base={semester_id,date,type,reason:reason.trim()||null};
  if(type==="holiday") return {...base,subject_id:null,start_period:null,end_period:null};
  if(type!=="extra"&&type!=="cancelled") return null;
  const rawStart=single(form,"start_period"),rawEnd=single(form,"end_period");
  if (!rawStart||!rawEnd||!/^[1-7]$/.test(rawStart)||!/^[1-7]$/.test(rawEnd)) return null;
  const subject_id=id(form,"subject_id"), start_period=Number(rawStart),end_period=Number(rawEnd);
  if(!subject_id||!isPeriod(start_period)||!isPeriod(end_period)||end_period<start_period) return null;
  return {...base,subject_id,start_period,end_period};
}
export function readDeleteException(form:FormData) {
  const semester_id=id(form,"semester_id"),exception_id=id(form,"exception_id");
  return semester_id&&exception_id&&single(form,"confirm_delete")==="yes"?{semester_id,exception_id}:null;
}
export function effectiveSchedule(entries:Entry[], exceptions:ScheduleException[], date:string) {
  const day=dayOfWeek(date);
  const holiday=exceptions.some(e=>e.type==="holiday");
  const regular=sortedEntries(entries.filter(e=>e.day===day));
  const cancelled=regular.filter(row=>exceptions.some(e=>e.type==="cancelled"&&e.student_subject_id===row.subject_id&&e.start_period===row.start_period&&e.end_period===row.end_period));
  const extra=exceptions.flatMap(e=>e.type==="extra"&&e.student_subject_id&&isPeriod(e.start_period)&&isPeriod(e.end_period)&&e.start_period<=e.end_period?[{subject_id:e.student_subject_id,day,start_period:e.start_period,end_period:e.end_period,kind:"extra" as const}]:[]);
  const planned=holiday?[]:[...regular.filter(e=>!cancelled.includes(e)).map(e=>({...e,kind:"regular" as const})),...extra].sort((a,b)=>a.start_period-b.start_period);
  return {holiday,regular,cancelled,planned};
}
