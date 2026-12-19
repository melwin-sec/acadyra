import {describe,it,expect} from "vitest";
import {attendanceRiskOverview} from "./risk-overview";
describe("AI-05 attendance risk overview",()=>{
 it("orders unreachable, recovery, unassessed and on-target subjects",()=>{
  const subjects=[
   {id:"a",name:"On target",counts:{attended:9,total:10},target:75},
   {id:"b",name:"Unassessed",counts:{attended:0,total:0},target:75},
   {id:"c",name:"Recover",counts:{attended:7,total:10},target:75},
   {id:"d",name:"Impossible",counts:{attended:9,total:10},target:100}
  ];
  const result=attendanceRiskOverview(subjects);
  expect(result.map(x=>x.id)).toEqual(["d","c","b","a"]);
  expect(result[1]).toMatchObject({priority:"needs_recovery",recovery:2});
  expect(result[2]).toMatchObject({priority:"not_started",meets:null});
  expect(subjects.map(x=>x.id)).toEqual(["a","b","c","d"]);
 });
 it("uses exact target boundaries, not displayed rounded percentages",()=>{
  const result=attendanceRiskOverview([{id:"x",name:"Edge",counts:{attended:74999,total:100000},target:75}]);
  expect(result[0]).toMatchObject({priority:"needs_recovery",meets:false});
 });
 it("is stable on equal priorities and prefers larger recovery needs",()=>{
  const result=attendanceRiskOverview([
   {id:"a",name:"Alpha",counts:{attended:7,total:10},target:75},
   {id:"b",name:"Beta",counts:{attended:5,total:10},target:75},
   {id:"c",name:"Gamma",counts:{attended:7,total:10},target:75}
  ]);
  expect(result.map(x=>x.id)).toEqual(["b","a","c"]);
 });
});
