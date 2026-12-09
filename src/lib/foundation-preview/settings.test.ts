import {describe,it,expect} from "vitest";
import {readSettings} from "./settings";
function form(){const f=new FormData();for(const [k,v] of Object.entries({name:" Test Student ",college:" College ",admission_year:"2024",target:"85.25",id:"foreign"}))f.set(k,v);return f;}
describe("native profile settings",()=>{
 it("accepts only owned editable fields",()=>expect(readSettings(form())).toEqual({full_name:"Test Student",college_name:"College",admission_year:2024,default_attendance_target:85.25}));
 it("rejects invalid values",()=>{for(const [k,v] of [["name"," "],["target","74.99"],["target","85.123"],["target","NaN"],["admission_year","1900"],["admission_year","2099"]]){const f=form();f.set(k,v);expect(readSettings(f)).toBeNull();}});
 it("allows optional empty fields",()=>{const f=form();f.set("college","");f.set("admission_year","");expect(readSettings(f)).toMatchObject({college_name:null,admission_year:null});});
});
