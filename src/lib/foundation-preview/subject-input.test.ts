import { describe, expect, it } from "vitest";
import { readCustomSubject, readSubjectPreferences, readReplacement, readRollover, nextAvailableSemester } from "./subject-input";
const id="10000000-0000-0000-0000-000000000001", other="10000000-0000-0000-0000-000000000002";
function form(values:Record<string,string>) { const f=new FormData(); for(const [k,v] of Object.entries(values)) f.set(k,v);return f; }
describe("subject management inputs",()=>{
 it("normalizes custom subject fields, rejects excess lengths and invalid types",()=>{
   const f=form({semester_id:id,name:"  Personal lab  ",code:" ",type:"practical",user_id:other});
   expect(readCustomSubject(f)).toEqual({semester_id:id,name:"Personal lab",code:null,type:"practical"});
   f.set("name","x".repeat(101));expect(readCustomSubject(f)).toBeNull();
   f.set("name","Lab");f.set("type","invalid");expect(readCustomSubject(f)).toBeNull();
 });
 it("rejects ambiguous submitted fields",()=>{
   const f=form({semester_id:id,name:"Lab",code:"",type:"practical"});
   f.append("name","Other");expect(readCustomSubject(f)).toBeNull();
 });
 it("validates decimal targets and counting mode",()=>{
   const f=form({semester_id:id,subject_id:other,target:"82.50",counting_mode:"per_session"});
   expect(readSubjectPreferences(f)).toEqual({semester_id:id,subject_id:other,target:82.5,counting_mode:"per_session"});
   for(const v of ["74.99","100.01","NaN","Infinity","1e2","80.001",""]) {f.set("target",v);expect(readSubjectPreferences(f)).toBeNull();}
 });
 it("requires explicit archive confirmation for a choice correction",()=>{
   const f=form({semester_id:id,subject_id:other,curriculum_id:id});
   expect(readReplacement(f)).toBeNull();f.set("confirm_archive","yes");
   expect(readReplacement(f)).toEqual({semester_id:id,subject_id:other,curriculum_id:id,confirm_archive:true});
 });
 it("validates rollover identity, choice and confirmation",()=>{
   const f=form({branch:id,semester:"2",choice:other,archive_semester_id:id,confirm_rollover:"yes",user_id:other});
   expect(readRollover(f)).toEqual({branch_id:id,semester:2,choices:[other],archive_semester_id:id});
   f.set("semester","6");expect(readRollover(f)).toBeNull();
   f.set("semester","2");f.delete("confirm_rollover");expect(readRollover(f)).toBeNull();
 });
 it("only offers the immediately following available test semester",()=>{
   expect(nextAvailableSemester(1,[1,2,3])).toBe(2);
   expect(nextAvailableSemester(1,[1,3])).toBeNull();
   expect(nextAvailableSemester(5,[5,6])).toBeNull();
 });
});
