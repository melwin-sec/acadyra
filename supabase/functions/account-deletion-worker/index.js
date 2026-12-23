import postgres from "npm:postgres@3.4.7";
import { createClient } from "npm:@supabase/supabase-js@2.120.1";

// No environment variable can activate this candidate.
const ENABLED = false;

async function processJob(sql, admin) {
  // One worker at a time. Session lock is separate from personal write locks.
  const connection = await sql.reserve();
  try {
    const [lock] = await connection`select pg_try_advisory_lock(52705, 15) as acquired`;
    if (!lock.acquired) return;
    try {
      const [job] = await connection`
        select user_id, stage from foundation_private.account_deletion_fence
        where stage <> 'complete' order by created_at, user_id limit 1`;
      if (!job) return;
      const u = job.user_id;
      let stage = job.stage;
      const advance = async (next) => {
        await connection`select foundation_private.deletion_checkpoint(${u}::uuid,${stage},${next})`;
        stage = next;
      };
      if (stage === "fenced") {
        // Ban new sign-ins before revoking sessions. A ban alone is insufficient.
        const { error } = await admin.auth.admin.updateUserById(u, { ban_duration: "876000h" });
        if (error) throw new Error("Auth restriction failed");
        await connection`begin`;
        try {
          await connection`delete from auth.sessions where user_id=${u}::uuid`;
          await connection`select foundation_private.deletion_checkpoint(${u}::uuid,'fenced','sessions-revoked')`;
          await connection`commit`;
        } catch (error) {
          await connection`rollback`;
          throw error;
        }
        stage = "sessions-revoked";
      }
      if (stage === "sessions-revoked") {
        await connection`select foundation_private.deletion_purge_step(${u}::uuid)`;
        stage = "records-purged";
      }
      if (stage === "records-purged") {
        const { error } = await admin.auth.admin.deleteUser(u, false);
        // A previous attempt may have succeeded before its checkpoint.
        if (error && error.code !== "user_not_found") throw new Error("Auth removal failed");
        await advance("auth-removed");
      }
      if (stage === "auth-removed") {
        const [result] = await connection`select not exists(select 1 from auth.users where id=${u}::uuid)
          and not exists(select 1 from auth.sessions where user_id=${u}::uuid) as removed`;
        if (!result.removed) throw new Error("Auth removal not verified");
        await advance("complete");
      }
    } finally {
      await connection`select pg_advisory_unlock(52705,15)`;
    }
  } finally {
    connection.release();
  }
}

Deno.serve(async request => {
  if (!ENABLED) return new Response("Unavailable", { status: 503 });
  // Only a separately provisioned worker credential may trigger processing.
  // No request body, user ID or bearer user session is accepted as a target.
  const secret = Deno.env.get("ACADYRA_DELETION_WORKER_TOKEN");
  if (request.method !== "POST" || !secret || secret.length < 32 ||
      request.headers.get("Authorization") !== "Bearer " + secret) {
    return new Response("Forbidden", { status: 403 });
  }
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("ACADYRA_DELETION_AUTH_KEY");
  const database = Deno.env.get("ACADYRA_DELETION_DATABASE_URL");
  if (!url || !key || !database) return new Response("Unavailable", { status: 503 });
  const sql = postgres(database, { max: 1, prepare: false, connect_timeout: 5 });
  try {
    const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    await processJob(sql, admin);
    return new Response(null, { status: 204 });
  } catch {
    return new Response("Retry required", { status: 503 });
  } finally {
    await sql.end({ timeout: 5 });
  }
});
