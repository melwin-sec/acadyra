/**
 * Validate the operator-supplied identity for a future staging initializer.
 * This function performs no network request and authorizes no database writes.
 */
export function validateHostedStagingTarget({
  connectionString,
  stagingProjectRef,
  productionProjectRef,
  confirmedProjectRef,
}) {
  const projectRefPattern = /^[a-z0-9]{20}$/u;
  if (!projectRefPattern.test(stagingProjectRef ?? "") ||
      !projectRefPattern.test(productionProjectRef ?? "") ||
      stagingProjectRef === productionProjectRef ||
      confirmedProjectRef !== stagingProjectRef) {
    throw new Error("Staging and production project references must be distinct, and the staging reference must be confirmed explicitly.");
  }
  let url;
  try {
    url = new URL(connectionString);
  } catch {
    throw new Error("The staging database URL is invalid.");
  }
  if (!["postgres:", "postgresql:"].includes(url.protocol) ||
      url.hostname !== `db.${stagingProjectRef}.supabase.co` ||
      (url.port && url.port !== "5432") || url.pathname !== "/postgres" ||
      url.hash || !url.username || !url.password) {
    throw new Error("The staging URL must use the confirmed project's direct Supabase PostgreSQL endpoint and database.");
  }
  let username;
  try {
    username = decodeURIComponent(url.username).toLowerCase();
  } catch {
    throw new Error("The staging database URL is invalid.");
  }
  if (["postgres", "supabase_admin", "service_role", "anon", "authenticated"].includes(username)) {
    throw new Error("Use a dedicated least-privilege staging initializer role.");
  }
  const keys = [...url.searchParams.keys()];
  if (keys.length !== 1 || keys[0] !== "sslmode" || url.searchParams.get("sslmode") !== "verify-full") {
    throw new Error("The staging URL must specify only sslmode=verify-full.");
  }
  return { projectRef: stagingProjectRef, hostname: url.hostname, database: "postgres" };
}
