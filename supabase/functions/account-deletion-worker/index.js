import postgres from "npm:postgres@3.4.7";
import { createClient } from "npm:@supabase/supabase-js@2.120.1";
import { processJob } from "./process-job.js";

// No environment variable can activate this candidate.
const ENABLED = false;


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
    await sql`select foundation_private.expire_deletion_metadata()`;
    return new Response(null, { status: 204 });
  } catch {
    return new Response("Retry required", { status: 503 });
  } finally {
    await sql.end({ timeout: 5 });
  }
});
