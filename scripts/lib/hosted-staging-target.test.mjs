import { describe, expect, it } from "vitest";
import { validateHostedStagingTarget } from "./hosted-staging-target.mjs";

const stagingProjectRef = "abcdefghijklmnopqrst";
const productionProjectRef = "zyxwvutsrqponmlkjihg";
const fixture = {
  connectionString: `postgresql://staging_migrator:placeholder@db.${stagingProjectRef}.supabase.co:5432/postgres?sslmode=verify-full`,
  stagingProjectRef,
  productionProjectRef,
  confirmedProjectRef: stagingProjectRef,
};

describe("hosted staging target preflight", () => {
  it("returns only a credential-free target identity", () => {
    expect(validateHostedStagingTarget(fixture)).toEqual({ projectRef: stagingProjectRef, hostname: `db.${stagingProjectRef}.supabase.co`, database: "postgres" });
  });
  it("rejects production identity, unconfirmed identity and localhost forwarding", () => {
    expect(() => validateHostedStagingTarget({ ...fixture, productionProjectRef: stagingProjectRef })).toThrow();
    expect(() => validateHostedStagingTarget({ ...fixture, confirmedProjectRef: productionProjectRef })).toThrow();
    expect(() => validateHostedStagingTarget({ ...fixture, connectionString: "postgresql://user:placeholder@localhost:5432/postgres?sslmode=verify-full" })).toThrow();
  });
  it("rejects administrative users and TLS or host overrides", () => {
    expect(() => validateHostedStagingTarget({ ...fixture, connectionString: fixture.connectionString.replace("staging_migrator", "postgres") })).toThrow();
    expect(() => validateHostedStagingTarget({ ...fixture, connectionString: fixture.connectionString.replace("verify-full", "disable") })).toThrow();
    expect(() => validateHostedStagingTarget({ ...fixture, connectionString: `${fixture.connectionString}&host=localhost` })).toThrow();
    expect(() => validateHostedStagingTarget({ ...fixture, connectionString: fixture.connectionString.replace("staging_migrator", "%xx") })).toThrow("The staging database URL is invalid.");
  });
});
