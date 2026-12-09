import { describe, expect, it } from "vitest";
import { groupCourses, readProfile, readSemester, type Course } from "./input";
import { previewConfig } from "./config";
const id = "10000000-0000-0000-0000-000000000001";
const other = "10000000-0000-0000-0000-000000000002";
const env = { NODE_ENV: "development", ACADYRA_FOUNDATION_PREVIEW: "1", ACADYRA_FOUNDATION_URL: "http://127.0.0.1:54321", ACADYRA_FOUNDATION_ANON_KEY: "sb_publishable_fixture" };
function form(semester = "1", choices = [id, other]) {
  const f = new FormData();
  f.set("branch", id); f.set("semester", semester);
  for (const c of choices) f.append("choice", c);
  return f;
}
describe("local-only foundation preview", () => {
  it("allows only explicitly enabled development loopback", () => {
    expect(previewConfig(env)).not.toBeNull();
    for (const override of [{ NODE_ENV: "production" }, { VERCEL: "1" }, { ACADYRA_FOUNDATION_PREVIEW: "0" }, { ACADYRA_FOUNDATION_URL: "https://example.supabase.co" }, { ACADYRA_FOUNDATION_ANON_KEY: "sb_secret_fixture" }]) expect(previewConfig({...env,...override})).toBeNull();
  });
  it("rejects privileged legacy keys", () => {
    const token = (role: string) => "a."+Buffer.from(JSON.stringify({role})).toString("base64url")+".b";
    expect(previewConfig({...env,ACADYRA_FOUNDATION_ANON_KEY:token("service_role")})).toBeNull();
    expect(previewConfig({...env,ACADYRA_FOUNDATION_ANON_KEY:token("anon")})).not.toBeNull();
  });
  it("uses only validated profile fields", () => {
    const f = new FormData(); f.set("name"," Test Student "); f.set("id",other);
    expect(readProfile(f)).toEqual({full_name:"Test Student"});
    f.set("name"," "); expect(readProfile(f)).toBeNull();
  });
  it("rejects unavailable semesters, duplicate and invalid IDs", () => {
    expect(readSemester(form())).toEqual({branch_id:id,semester:1,choices:[id,other]});
    expect(readSemester(form("6"))).toBeNull();
    expect(readSemester(form("1",[id,id]))).toBeNull();
    expect(readSemester(form("1",["bad"]))).toBeNull();
  });
  it("does not accept identity or archive override fields", () => {
    const f = form(); f.set("user_id",other); f.set("archive_semester_id",other);
    expect(readSemester(f)).toEqual({branch_id:id,semester:1,choices:[id,other]});
  });
  it("groups choices separately and fails on malformed rows", () => {
    const base: Course = {id,semester:1,allocation_type:"fixed",selection_slot:null,minimum_selections:1,maximum_selections:1,subjects:{code:"TEST",name:"Test"}};
    const choice: Course = {...base,id:other,allocation_type:"rotational",selection_slot:"science"};
    expect(groupCourses([base,choice])).toEqual({fixed:[base],groups:[{slot:"science",courses:[choice]}]});
    expect(groupCourses([])).toBeNull();
    expect(groupCourses([{...choice,maximum_selections:2}])).toBeNull();
    expect(groupCourses([{...base,subjects:null}])).toBeNull();
  });
});
