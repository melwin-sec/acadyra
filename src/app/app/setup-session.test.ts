import { describe, expect, it } from "vitest";
import { freshSetupDeadline, SETUP_WINDOW_MS } from "./setup-session";

describe("fresh Google setup deadline", () => {
  const now = 1_800_000_000_000;
  const user = "student-a";
  const claims = { sub: user, session_id: "verified-session", amr: [{ method: "oauth", timestamp: now / 1000 }] };
  it("accepts a fresh verified OAuth method and uses an absolute 15-minute limit", () => {
    expect(freshSetupDeadline(claims, user, now)).toBe(now + SETUP_WINDOW_MS);
    expect(freshSetupDeadline(claims, user, now + SETUP_WINDOW_MS - 1)).toBe(now + SETUP_WINDOW_MS);
    expect(freshSetupDeadline(claims, user, now + SETUP_WINDOW_MS)).toBeNull();
  });
  it("rejects wrong identity, missing session and non-OAuth or malformed methods", () => {
    for (const value of [null, {}, {...claims, sub:"student-b"}, {...claims, session_id:""}, {...claims, amr:[]}, {...claims, amr:[{method:"password",timestamp:now/1000}]}, {...claims, amr:[{method:"oauth",timestamp:"1800000000"}]}, {...claims, amr:[{method:"oauth",timestamp:now/1000+60}]}]) {
      expect(freshSetupDeadline(value, user, now)).toBeNull();
    }
  });
  it("does not extend the setup window when the access token is refreshed", () => {
    const later = now + SETUP_WINDOW_MS;
    expect(freshSetupDeadline({...claims, iat:later/1000, amr:[...claims.amr,{method:"token_refresh",timestamp:later/1000}]}, user, later)).toBeNull();
  });
});
