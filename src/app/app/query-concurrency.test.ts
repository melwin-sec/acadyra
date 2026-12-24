import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("workspace query concurrency", () => {
  it("starts independent profile and semester reads together", () => {
    const source = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");
    expect(source).toContain("const [profile, active] = await Promise.all([");
    expect(source).toContain('eq("user_id",user.id).eq("status","active")');
  });
  it("starts dashboard attendance pagination alongside independent reads", () => {
    const source = readFileSync(new URL("./student-dashboard.tsx", import.meta.url), "utf8");
    expect(source).toContain("const [subjects,week,exceptions,archives,rows]=await Promise.all([");
    expect(source).toContain("if(rows!==null&&!subjects.error");
    expect(source).toContain("page.count>20000");
  });
  it("starts attendance rows and subjects together and fails closed", () => {
    const source = readFileSync(new URL("../../lib/foundation-preview/attendance-read.ts", import.meta.url), "utf8");
    expect(source).toContain("const [subjects, rows] = await Promise.all([");
    expect(source).toContain("if (rows === null || subjects.error");
    expect(source).toContain("page.count > 20000");
  });
});
