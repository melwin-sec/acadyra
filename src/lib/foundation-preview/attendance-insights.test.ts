import {describe,it,expect} from "vitest";
import {attendanceInsights} from "./attendance-insights";
describe("AI-07 deterministic attendance insights",()=>{
 it("distinguishes five actionable states without mutating source",()=>{
  const input=[
   {id:"s",name:"Stable",counts:{attended:9,total:10},target:75,countingMode:"per_session" as const},
   {id:"n",name:"None",counts:{attended:0,total:0},target:75,countingMode:"per_period" as const},
   {id:"r",name:"Recover",counts:{attended:7,total:10},target:75,countingMode:"per_period" as const},
   {id:"u",name:"Unreachable",counts:{attended:9,total:10},target:100,countingMode:"per_period" as const},
   {id:"c",name:"Caution",counts:{attended:3,total:4},target:75,countingMode:"per_session" as const}
  ];
  const results=attendanceInsights(input);
  expect(results.map(x=>x.kind)).toEqual(["unreachable","recover","caution","unassessed","stable"]);
  expect(results.find(x=>x.id==="r")?.message).toContain("2 more counted periods");
  expect(results.find(x=>x.id==="c")?.message).toContain("another counted absence");
  expect(results.find(x=>x.id==="s")?.message).toContain("sessions");
  expect(input.map(x=>x.id)).toEqual(["s","n","r","u","c"]);
 });
 it("uses configured target instead of a hard-coded 75 percent",()=>{
  const x=attendanceInsights([{id:"x",name:"Example",counts:{attended:8,total:10},target:85,countingMode:"per_period"}])[0];
  expect(x.kind).toBe("recover");
  expect(x.message).toContain("4 more counted periods");
 });
});
