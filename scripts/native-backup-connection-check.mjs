import { fileURLToPath } from "node:url";
import { readFile } from "node:fs/promises";
import pg from "pg";

// Accept the connection only through stdin. Never include it in output or argv.
export function backupTarget(value) {
  let url;
  try { url = new URL(value.trim()); } catch { throw new Error("Invalid connection configuration."); }
  const projectRef = "nlhxpjqnydtypwszycsa";
  const direct = url.hostname === `db.${projectRef}.supabase.co`;
  const session = /^aws-[0-9]+-ap-south-1\.pooler\.supabase\.com$/.test(url.hostname) &&
    decodeURIComponent(url.username).endsWith(`.${projectRef}`);
  if (!["postgres:", "postgresql:"].includes(url.protocol) || (!direct && !session) ||
      (url.port && url.port !== "5432") || url.pathname !== "/postgres" || !url.username || url.hash ||
      [...url.searchParams.keys()].some((key) => key !== "sslmode")) {
    throw new Error("Refusing an unexpected backup database target.");
  }
  // Use an explicit TLS object so URL options cannot weaken verification.
  url.searchParams.delete("sslmode");
  return { connectionString: url.toString(), host: url.hostname, category: direct ? "direct" : "session pooler" };
}

export async function inspectBackupRole(client) {
  await client.query("BEGIN TRANSACTION READ ONLY");
  try {
    const result = await client.query(`SELECT
      current_database() AS database,
      current_setting('server_version_num')::int / 10000 AS postgres_major,
      COALESCE((SELECT ssl FROM pg_stat_ssl WHERE pid=pg_backend_pid()),false) AS postgres_backend_tls,
      current_setting('default_transaction_read_only')='on' AS default_read_only,
      current_user='postgres' AS postgres_role,
      r.rolsuper OR r.rolcreatedb OR r.rolcreaterole AS administrative_role,
      r.rolbypassrls AS bypasses_rls,
      EXISTS(SELECT 1 FROM pg_roles member WHERE member.oid<>r.oid AND
        (member.rolsuper OR member.rolcreatedb OR member.rolcreaterole) AND
        pg_has_role(current_user,member.oid,'MEMBER')) AS can_assume_admin_role,
      has_database_privilege(current_user,current_database(),'CREATE') AS database_create,
      EXISTS (SELECT 1 FROM pg_namespace s WHERE s.nspname IN ('public','auth','foundation_private','acadyra_auth_private','supabase_migrations') AND has_schema_privilege(current_user,s.oid,'CREATE')) AS schema_create,
      (SELECT count(*)=5 AND bool_and(has_schema_privilege(current_user,s.oid,'USAGE')) FROM pg_namespace s WHERE s.nspname IN ('public','auth','foundation_private','acadyra_auth_private','supabase_migrations')) AS backup_schema_usage,
      (SELECT count(*)::int FROM pg_largeobject_metadata) AS large_objects,
      count(*) FILTER (WHERE has_table_privilege(current_user,c.oid,'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN')
        OR pg_has_role(current_user,c.relowner,'USAGE'))::int AS writable_or_owned_tables,
      count(*) FILTER (WHERE NOT has_table_privilege(current_user,c.oid,'SELECT'))::int AS unreadable_tables,
      count(*) FILTER (WHERE row_security_active(c.oid))::int AS rls_filtered_tables
      FROM pg_roles r CROSS JOIN pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
      WHERE r.rolname=current_user AND n.nspname IN ('public','auth','foundation_private','acadyra_auth_private','supabase_migrations') AND c.relkind IN ('r','p')
      GROUP BY r.oid,r.rolsuper,r.rolcreatedb,r.rolcreaterole,r.rolbypassrls`);
    const report = result.rows[0];
    if (!report || report.database !== "postgres" || report.postgres_major !== 17) throw new Error("Unexpected server identity.");
    return report;
  } finally { await client.query("ROLLBACK"); }
}

let phase = "input";
async function main() {
  let input = "";
  for await (const chunk of process.stdin) { input += chunk; if (input.length > 16384) throw new Error("Invalid input."); }
  phase = "target";
  const target = backupTarget(input);
  input = "";
  phase = "trusted-ca";
  const ca = process.env.ACADYRA_BACKUP_CA_FILE ? await readFile(process.env.ACADYRA_BACKUP_CA_FILE, "utf8") : undefined;
  const client = new pg.Client({ connectionString: target.connectionString,
    ssl: { rejectUnauthorized: true, servername: target.host, ...(ca ? { ca } : {}) },
    application_name: "acadyra-backup-readonly-check", connectionTimeoutMillis: 15000 });
  try {
    phase = "tls-or-connection";
    await client.connect();
    phase = "role-query";
    const report = await inspectBackupRole(client);
    const eligible = report.postgres_backend_tls && !report.postgres_role && !report.administrative_role && !report.can_assume_admin_role &&
      !report.database_create && !report.schema_create && report.backup_schema_usage && report.default_read_only &&
      report.writable_or_owned_tables === 0 && report.unreadable_tables === 0 && report.rls_filtered_tables === 0;
    console.log(JSON.stringify({ category: target.category, tls: "verified", ...report,
      selected_role_checks_passed: eligible, public_function_write_risk: "not evaluated", backup_performed: false }));
    if (!eligible) process.exitCode = 1;
  } finally { await client.end(); }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((error) => {
    const codes = new Set(["ENOTFOUND", "ECONNREFUSED", "ETIMEDOUT", "ECONNRESET", "SELF_SIGNED_CERT_IN_CHAIN", "UNABLE_TO_VERIFY_LEAF_SIGNATURE", "CERT_HAS_EXPIRED", "ERR_TLS_CERT_ALTNAME_INVALID", "28P01", "42501"]);
    const code = codes.has(error?.code) ? error.code : "unclassified";
    console.error(`Backup verification failed at ${phase} (${code}). No export was attempted.`);
    process.exitCode = 1;
  });
}
