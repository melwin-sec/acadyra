import { describe, expect, it, vi } from "vitest";
import { currentSetupDeadline, freshSetupDeadline, SETUP_WINDOW_MS } from "./setup-session";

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

describe("verified session lookup", () => {
  const user = {id:"student-a", identities:[{provider:"google"}]} as Parameters<typeof currentSetupDeadline>[1];
  it("requires Google identity and independently verified token claims", async () => {
    const timestamp = Math.floor(Date.now()/1000);
    const getClaims = vi.fn().mockResolvedValue({data:{claims:{sub:user.id,session_id:"session",amr:[{method:"oauth",timestamp}]}},error:null});
    const client = {auth:{getClaims}} as unknown as Parameters<typeof currentSetupDeadline>[0];
    expect(await currentSetupDeadline(client,user)).toBe(timestamp*1000+SETUP_WINDOW_MS);
    expect(await currentSetupDeadline(client,{...user,identities:[]})).toBeNull();
    expect(getClaims).toHaveBeenCalledTimes(1);
    getClaims.mockResolvedValueOnce({data:null,error:new Error("invalid")});
    expect(await currentSetupDeadline(client,user)).toBeNull();
    getClaims.mockRejectedValueOnce(new Error("unavailable"));
    expect(await currentSetupDeadline(client,user)).toBeNull();
  });
});
