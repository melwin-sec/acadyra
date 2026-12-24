import { describe, expect, it, vi } from "vitest";
import { readAuditBatches } from "./audit-batches";

describe("bounded attendance audit reads", () => {
  it("starts four independent batches together and keeps results in batch order", async () => {
    const releases: (() => void)[] = [];
    const fetchPage = vi.fn(async (_column: string, ids: string[]) => {
      if (releases.length < 4) await new Promise<void>(resolve => releases.push(resolve));
      return { data: [ids[0]], count: 1 };
    });
    const result = readAuditBatches(Array.from({length: 401}, (_, i) => String(i)), [], fetchPage);
    expect(fetchPage).toHaveBeenCalledTimes(4);
    releases.forEach(release => release());
    expect(await result).toEqual(["0","100","200","300","400"]);
    expect(fetchPage).toHaveBeenCalledTimes(5);
  });
  it("does not fetch an empty set", async () => {
    const fetchPage = vi.fn(async () => null);
    expect(await readAuditBatches([], [], fetchPage)).toEqual([]);
    expect(fetchPage).not.toHaveBeenCalled();
  });
  it("preserves paging and separate attendance/baseline filters", async () => {
    const fetchPage = vi.fn(async (column: string, _ids: string[], offset: number) =>
      column === "attendance_id" && offset === 0
        ? {data: Array.from({length:500}, (_, i) => i), count:501}
        : {data:[column === "baseline_id" ? 501 : 500], count:column === "baseline_id" ? 1 : 501});
    expect(await readAuditBatches(["a"], ["b"], fetchPage)).toEqual(Array.from({length:502}, (_, i) => i));
    expect(fetchPage).toHaveBeenCalledWith("attendance_id", ["a"], 500);
    expect(fetchPage).toHaveBeenCalledWith("baseline_id", ["b"], 0);
  });
  it("fails closed on errors, missing counts, short pages and oversized results", async () => {
    for (const result of [null, {data:[], count:null}, {data:[1], count:2}, {data:[], count:20001}]) {
      expect(await readAuditBatches(["a"], [], async () => result)).toBeNull();
    }
  });
});
