import { test } from "node:test";
import assert from "node:assert/strict";
import { backupTarget } from "./native-backup-connection-check.mjs";
test("accepts active direct and session endpoints", () => {
  assert.equal(backupTarget("postgresql://backup:fake@db.nlhxpjqnydtypwszycsa.supabase.co:5432/postgres").category, "direct");
  assert.equal(backupTarget("postgresql://backup.nlhxpjqnydtypwszycsa:fake@aws-0-ap-south-1.pooler.supabase.com:5432/postgres").category, "session pooler");
});
test("rejects retired project, transaction pooler and unsafe parameters", () => {
  for (const url of [
    "postgresql://backup:fake@db.yydcpkktnfeknzdvzurs.supabase.co:5432/postgres",
    "postgresql://backup.nlhxpjqnydtypwszycsa:fake@aws-0-ap-south-1.pooler.supabase.com:6543/postgres",
    "postgresql://backup:fake@localhost:5432/postgres",
    "postgresql://backup:fake@db.nlhxpjqnydtypwszycsa.supabase.co/postgres?options=unsafe"
  ]) assert.throws(() => backupTarget(url));
});
