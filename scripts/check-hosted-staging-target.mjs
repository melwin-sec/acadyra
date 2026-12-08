import { validateHostedStagingTarget } from "./lib/hosted-staging-target.mjs";

// Offline syntax and operator-confirmation check only: no database is contacted.
try {
  const target = validateHostedStagingTarget({
    connectionString: process.env.ACADYRA_STAGING_DATABASE_URL,
    stagingProjectRef: process.env.ACADYRA_STAGING_PROJECT_REF,
    productionProjectRef: process.env.ACADYRA_PRODUCTION_PROJECT_REF,
    confirmedProjectRef: process.env.ACADYRA_CONFIRM_STAGING_PROJECT_REF,
  });
  console.log(JSON.stringify({ mode: "offline-check-only", ...target }));
  console.log("No connection or database changes were made. This check does not authorize initialization.");
} catch (error) {
  console.error(error instanceof Error ? error.message : "Staging target validation failed.");
  process.exitCode = 1;
}
