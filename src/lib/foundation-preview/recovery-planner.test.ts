import {describe,it,expect} from "vitest";
import {recoveryForecast} from "./recovery-planner";
describe("AI-04 recovery forecast",()=>{
 it("calculates feasible recovery without modifying recorded counts",()=>{
  const c={attended:7,total:10};
  expect(recoveryForecast(c,75,2)).toMatchObject({required:2,achievable:true,shortfall:0,best:{attended:9,total:12,meets:true}});
  expect(recoveryForecast(c,75,1)).toMatchObject({required:2,achievable:false,shortfall:1});
  expect(c).toEqual({attended:7,total:10});
 });
 it("keeps already-met and unassessed states separate",()=>{
  expect(recoveryForecast({attended:3,total:4},75,0)).toMatchObject({required:0,achievable:true,shortfall:0});
  expect(recoveryForecast({attended:0,total:0},75,0)).toMatchObject({achievable:null});
 });
 it("reports impossible recovery at a perfect target",()=>{
  expect(recoveryForecast({attended:9,total:10},100,10000)).toMatchObject({required:null,achievable:false,shortfall:null});
 });
 it("rejects invalid future availability or targets",()=>{
  for(const n of [-1,1.5,10001,NaN,Infinity])expect(recoveryForecast({attended:7,total:10},75,n)).toBeNull();
  for(const n of [0,-1,101,NaN,Infinity])expect(recoveryForecast({attended:7,total:10},n,2)).toBeNull();
 });
});
