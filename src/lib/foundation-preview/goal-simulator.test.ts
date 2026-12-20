import {describe,it,expect} from "vitest";
import {compareAttendanceGoals} from "./goal-simulator";
describe("AI-06 goal scenario comparisons",()=>{
 it("compares the same counted-unit horizon and leaves original counts untouched",()=>{
  const counts={attended:7,total:10};
  const results=compareAttendanceGoals(counts,75,4,1)!;
  expect(results.map(x=>[x.id,x.result.attended,x.result.total,x.result.meets])).toEqual([
   ["all_attended",11,14,true],["some_missed",10,14,false],["all_missed",7,14,false]
  ]);
  expect(counts).toEqual({attended:7,total:10});
 });
 it("supports zero horizon and exact target equality",()=>{
  const results=compareAttendanceGoals({attended:3,total:4},75,0,0)!;
  expect(results).toHaveLength(3);
  expect(results.every(x=>x.result.meets===true)).toBe(true);
 });
 it("does not claim 100 percent can be recovered after an absence",()=>{
  expect(compareAttendanceGoals({attended:9,total:10},100,10,0)?.[0].result.recovery).toBeNull();
 });
 it("rejects invalid horizons, misses and targets",()=>{
  expect(compareAttendanceGoals({attended:7,total:10},75,2,3)).toBeNull();
  for(const n of [-1,1.5,10001,NaN,Infinity])expect(compareAttendanceGoals({attended:7,total:10},75,n,0)).toBeNull();
  for(const n of [0,-1,101,NaN,Infinity])expect(compareAttendanceGoals({attended:7,total:10},n,2,0)).toBeNull();
 });
});
