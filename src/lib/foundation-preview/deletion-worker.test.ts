import { describe, expect, it, vi } from "vitest";
import { processJob } from "../../../supabase/functions/account-deletion-worker/process-job.js";

function fixture() {
  const owner = "12345678-1234-1234-1234-123456789abc";
  let stage = "fenced", acquired = true, photo = true, auth = true;
  const events: string[] = [];
  let failure = "";
  const failAt = (name: string) => { if (failure === name) { failure = ""; throw new Error(name); } };
  const connection = Object.assign(async (parts: TemplateStringsArray, ...values: unknown[]) => {
    const query = parts.join(" ").trim();
    if (query.includes("pg_try_advisory_lock")) return [{ acquired }];
    if (query.includes("pg_advisory_unlock")) { events.push("unlock"); return []; }
    if (query.includes("next_deletion_job")) return stage === "complete" ? [] : [{ user_id: owner, stage }];
    expect(values[0]).toBe(owner);
    if (query.includes("worker_revoke_sessions")) {
      expect(stage).toBe("fenced");
      events.push("revoke"); failAt("revoke"); stage = "sessions-revoked";
    } else if (query.includes("worker_purge")) {
      expect(stage).toBe("sessions-revoked");
      expect(photo).toBe(false);
      events.push("purge"); failAt("purge"); stage = "records-purged";
    } else if (query.includes("worker_checkpoint")) {
      expect(values.slice(1)).toEqual(["records-purged", "auth-removed"]);
      expect(auth).toBe(false);
      events.push("checkpoint"); failAt("checkpoint"); stage = "auth-removed";
    } else if (query.includes("worker_verify_complete")) {
      expect(stage).toBe("auth-removed");
      expect(auth).toBe(false); expect(photo).toBe(false);
      events.push("verify"); failAt("verify"); stage = "complete";
    } else throw new Error("Unexpected worker query");
    return [];
  }, { release: vi.fn(() => events.push("release")) });
  const sql = { reserve: async () => connection };
  const admin = {
    auth: { admin: {
      updateUserById: async (id: string, options: { ban_duration: string }) => {
        expect(id).toBe(owner); expect(options.ban_duration).toBe("876000h");
        events.push("ban"); failAt("ban"); return { error: null };
      },
      deleteUser: async (id: string, soft: boolean) => {
        expect(id).toBe(owner); expect(soft).toBe(false);
        events.push("delete"); failAt("delete");
        if (!auth) return { error: { code: "user_not_found" } };
        auth = false; return { error: null };
      },
    } },
    storage: { from: (bucket: string) => {
      expect(bucket).toBe("student-avatars");
      return { remove: async (paths: string[]) => {
        expect(paths).toEqual([owner + "/avatar.jpg"]);
        events.push("storage"); failAt("storage"); photo = false; return { error: null };
      } };
    } },
  };
  return { run: () => processJob(sql, admin), events, stage: () => stage,
    fail: (name: string) => { failure = name; }, lockBusy: () => { acquired = false; } };
}

describe("actual deletion worker orchestration", () => {
  it("removes Storage before purging records, then deletes Auth and verifies", async () => {
    const f = fixture();
    await f.run();
    expect(f.stage()).toBe("complete");
    expect(f.events).toEqual(["ban","revoke","storage","purge","delete","checkpoint","verify","unlock","release"]);
    await f.run();
    expect(f.events.slice(9)).toEqual(["unlock","release"]);
  });
  it("does not process a job without the exclusive lock", async () => {
    const f = fixture(); f.lockBusy();
    await f.run();
    expect(f.stage()).toBe("fenced");
    expect(f.events).toEqual(["release"]);
  });
  it.each([["ban","fenced"],["revoke","fenced"],["storage","sessions-revoked"],
    ["purge","sessions-revoked"],["delete","records-purged"],["checkpoint","records-purged"],
    ["verify","auth-removed"]])("recovers from failure at %s without premature completion", async (step, stage) => {
    const f = fixture(); f.fail(step);
    await expect(f.run()).rejects.toThrow(step);
    expect(f.stage()).toBe(stage);
    expect(f.events.slice(-2)).toEqual(["unlock","release"]);
    await f.run();
    expect(f.stage()).toBe("complete");
    if (step === "checkpoint") expect(f.events.filter(x => x === "delete")).toHaveLength(2);
    if (step === "verify") expect(f.events.filter(x => x === "delete")).toHaveLength(1);
  });
});
