import {describe,it,expect} from "vitest";
import {planLeave} from "./leave-planner";
describe("AI-03 advisory leave planner",()=>{
 it("shows target crossing and recovery without mutating counts",()=>{
  const counts={attended:32,total:40};
  const plan=planLeave(counts,3,75)!;
  expect(plan.projected).toMatchObject({attended:32,total:43,meets:false,safe:0,recovery:1});
  expect(plan.targets.map(x=>x.target)).toEqual([75,85]);
  expect(counts).toEqual({attended:32,total:40});
 });
 it("distinguishes reference and configured targets",()=>{
  const plan=planLeave({attended:17,total:20},0,90)!;
  expect(plan.targets.map(x=>[x.target,x.meets])).toEqual([[75,true],[85,true],[90,false]]);
  expect(plan.projected.recovery).toBe(10);
 });
 it("handles no data and impossible perfect attendance",()=>{
  expect(planLeave({attended:0,total:0},0,75)?.projected.meets).toBeNull();
  expect(planLeave({attended:9,total:10},1,100)?.projected.recovery).toBeNull();
 });
 it("rejects invalid inputs",()=>{
  for(const missed of [-1,1.2,10001,Infinity,NaN])expect(planLeave({attended:3,total:4},missed,75)).toBeNull();
  for(const target of [0,-1,101,Infinity,NaN])expect(planLeave({attended:3,total:4},1,target)).toBeNull();
 });
});
