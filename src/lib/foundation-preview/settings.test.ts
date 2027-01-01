import {describe,it,expect} from "vitest";
import {readSettings,readPersonalDetails,readAttendancePreference} from "./settings";
function form(){const f=new FormData();for(const [k,v] of Object.entries({name:" Test Student ",college:" College ",admission_year:"2024",target:"85.25",id:"foreign"}))f.set(k,v);return f;}
describe("native profile settings",()=>{
 it("accepts only owned editable fields",()=>expect(readSettings(form())).toEqual({full_name:"Test Student",college_name:"College",admission_year:2024,default_attendance_target:85.25}));
 it("rejects invalid values",()=>{for(const [k,v] of [["name"," "],["target","74.99"],["target","85.123"],["target","NaN"],["admission_year","1900"],["admission_year","2099"]]){const f=form();f.set(k,v);expect(readSettings(f)).toBeNull();}});
 it("allows optional empty fields",()=>{const f=form();f.set("college","");f.set("admission_year","");expect(readSettings(f)).toMatchObject({college_name:null,admission_year:null});});
});

describe("independent profile writes",()=>{
 it("ignores attendance and ownership fields in personal updates",()=>expect(readPersonalDetails(form())).toEqual({full_name:"Test Student",college_name:"College",admission_year:2024}));
 it("ignores personal fields in attendance updates",()=>expect(readAttendancePreference(form())).toEqual({default_attendance_target:85.25}));
 it("does not require unrelated fields",()=>{const f=form();f.delete("target");expect(readPersonalDetails(f)).not.toBeNull();const t=new FormData();t.set("target","75");expect(readAttendancePreference(t)).toEqual({default_attendance_target:75});});
});
