import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({ createClient: vi.fn(), origin: vi.fn(), exchange: vi.fn(), claims: vi.fn(), user: vi.fn(), signOut: vi.fn(), sync: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: mocks.createClient }));
vi.mock("@/lib/supabase/config", () => ({ getSiteOrigin: mocks.origin }));
vi.mock("@/lib/auth/account", () => ({ syncAcadyraAccount: mocks.sync }));
vi.mock("@/lib/auth/account-mapping", () => ({ AccountLinkConflictError: class AccountLinkConflictError extends Error {} }));
import { GET } from "./route";

function request(path: string) { return new NextRequest(`https://acadyra.test${path}`); }

describe("confirmation callback", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    mocks.origin.mockReturnValue("https://acadyra.test");
    mocks.createClient.mockResolvedValue({ auth: { exchangeCodeForSession: mocks.exchange, getClaims: mocks.claims, getUser: mocks.user, signOut: mocks.signOut } });
    mocks.exchange.mockResolvedValue({ error: null });
    mocks.claims.mockResolvedValue({ data: { claims: { sub: "auth-id" } }, error: null });
    mocks.user.mockResolvedValue({ data: { user: { id: "auth-id", email_confirmed_at: "2026-01-01" } }, error: null });
    mocks.signOut.mockResolvedValue({ error: null });
    mocks.sync.mockResolvedValue({});
  });

  it("rejects missing and expired codes without exposing them", async () => {
    expect((await GET(request("/auth/callback"))).headers.get("location")).toBe("/login?error=callback");
    mocks.exchange.mockResolvedValue({ error: { code: "flow_state_expired" } });
    expect((await GET(request("/auth/callback?code=secret"))).headers.get("location")).toBe("/login?error=callback");
    mocks.exchange.mockResolvedValue({ error: { code: "pkce_code_verifier_not_found" } });
    expect((await GET(request("/auth/callback?code=secret"))).headers.get("location")).toBe("/login?error=callback");
    expect(JSON.stringify(vi.mocked(console.warn).mock.calls)).not.toContain("secret");
  });

  it("handles invalid configuration and provider failures without an open redirect", async () => {
    mocks.origin.mockImplementationOnce(() => { throw new Error("private config"); });
    expect((await GET(request("/auth/callback?code=secret"))).headers.get("location")).toBe("/login?error=unavailable");
    mocks.exchange.mockRejectedValueOnce(new Error("private provider detail"));
    mocks.signOut.mockRejectedValueOnce(new Error("private cleanup detail"));
    expect((await GET(request("/auth/callback?code=secret"))).headers.get("location")).toBe("/login?error=unavailable");
    expect(JSON.stringify(vi.mocked(console.warn).mock.calls)).not.toContain("private");
  });

  it("clears the session when account synchronization fails", async () => {
    mocks.sync.mockRejectedValue(new Error("private database detail"));
    expect((await GET(request("/auth/callback?code=secret"))).headers.get("location")).toBe("/login?error=unavailable");
    expect(mocks.signOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("synchronizes only verified identities and redirects to onboarding", async () => {
    const response = await GET(request("/auth/callback?code=secret"));
    expect(response.headers.get("location")).toBe("https://acadyra.test/onboarding/student");
    expect(mocks.sync).toHaveBeenCalledWith(expect.objectContaining({ id: "auth-id" }));
    expect(mocks.signOut).not.toHaveBeenCalled();
  });

  it("never synchronizes an unverified or mismatched identity", async () => {
    mocks.user.mockResolvedValue({ data: { user: { id: "other", email_confirmed_at: null } }, error: null });
    expect((await GET(request("/auth/callback?code=secret"))).headers.get("location")).toBe("/login?error=callback");
    expect(mocks.sync).not.toHaveBeenCalled();
    expect(mocks.signOut).toHaveBeenCalled();
  });
});
