import {describe,expect,it,vi} from "vitest";
import {collectDashboardBaselines,readDashboardPages} from "./dashboard-reads";

const rows=(offset:number,length:number)=>Array.from({length},(_,i)=>({id:String(offset+i)}));
describe("bounded dashboard reads",()=>{
  it("uses a single request for a small or empty semester",async()=>{
    for(const count of [0,12,500]){
      const fetch=vi.fn(async()=>({count,data:rows(0,count)}));
      expect(await readDashboardPages(fetch)).toHaveLength(count);
      expect(fetch).toHaveBeenCalledTimes(1);
    }
  });
  it("starts four remaining ranges together after the count and preserves order",async()=>{
    const pending:(()=>void)[]=[];
    const fetch=vi.fn(async(offset:number)=>{
      if(offset>0&&offset<2500)await new Promise<void>(resolve=>pending.push(resolve));
      return {count:2501,data:rows(offset,Math.min(500,2501-offset))};
    });
    const result=readDashboardPages(fetch);
    await Promise.resolve();
    expect(pending).toHaveLength(4);
    pending.reverse().forEach(resolve=>resolve());
    expect(await result).toEqual(rows(0,2501));
    expect(fetch).toHaveBeenCalledTimes(6);
  });
  it("rejects missing, truncated, inconsistent, oversized or duplicate data",async()=>{
    expect(await readDashboardPages(async()=>null)).toBeNull();
    expect(await readDashboardPages(async()=>({count:null,data:[]}))).toBeNull();
    expect(await readDashboardPages(async()=>({count:20001,data:[]}))).toBeNull();
    expect(await readDashboardPages(async()=>({count:501,data:rows(0,499)}))).toBeNull();
    expect(await readDashboardPages(async n=>n===0?{count:501,data:rows(0,500)}:{count:502,data:rows(500,1)})).toBeNull();
    expect(await readDashboardPages(async n=>n===0?{count:501,data:rows(0,500)}:{count:501,data:rows(0,1)})).toBeNull();
  });
});
describe("embedded baseline integrity",()=>{
  const baseline={student_subject_id:"a",cutoff_date:"2026-12-01",total_classes:10,attended_classes:8};
  it("retains absent baselines and handles both supported relation shapes",()=>{
    for(const value of [baseline,[baseline]]){
      expect(collectDashboardBaselines([{id:"a",baselines:value},{id:"b",baselines:[]},{id:"c",baselines:null}])).toEqual([baseline]);
    }
  });
  it("rejects invalid relationships rather than assuming missing attendance",()=>{
    for(const value of [undefined,[baseline,baseline],{...baseline,student_subject_id:"other"},{...baseline,attended_classes:11}]){
      expect(collectDashboardBaselines([{id:"a",baselines:value}])).toBeNull();
    }
    expect(collectDashboardBaselines([{id:"a",baselines:[]},{id:"a",baselines:[]}])).toBeNull();
  });
});
