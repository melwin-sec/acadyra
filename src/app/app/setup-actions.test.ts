import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  config: vi.fn(), client: vi.fn(), user: vi.fn(), deadline: vi.fn(),
  from: vi.fn(), select: vi.fn(), eq: vi.fn(), maybeSingle: vi.fn(),
  signOut: vi.fn(), oauth: vi.fn(), rpc: vi.fn(), revalidate: vi.fn(),
}));
vi.mock("next/navigation", () => ({ redirect: (path: string) => { throw new Error(path); } }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));
vi.mock("@/lib/foundation-preview/config", () => ({ previewConfig: mocks.config, previewPath: "/app" }));
vi.mock("@/lib/foundation-preview/server", () => ({ previewClient: mocks.client, verifiedPreviewUser: mocks.user }));
vi.mock("./setup-session", () => ({ currentSetupDeadline: mocks.deadline }));
import { previewGoogleSignIn, previewRestartSetup, previewSaveProfile, previewStartSemester } from "./actions";

const cfg = { mode: "hosted", url: "https://fixture.supabase.co", origin: "https://fixture.example.com" };
const authorize = cfg.url + "/auth/v1/authorize?" + new URLSearchParams({
  provider: "google", redirect_to: cfg.origin + "/app/callback?intent=google",
  code_challenge_method: "s256", code_challenge: "a".repeat(43),
});

describe("incomplete student setup actions", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv("ACADYRA_GOOGLE_AUTH", "1");
    mocks.config.mockReturnValue(cfg);
    mocks.user.mockResolvedValue({id:"student-a"});
    mocks.deadline.mockResolvedValue(Date.now() + 1000);
    const query = { select: mocks.select, eq: mocks.eq, maybeSingle: mocks.maybeSingle };
    mocks.from.mockReturnValue(query);
    mocks.select.mockReturnValue(query);
    mocks.eq.mockReturnValue(query);
    mocks.maybeSingle.mockResolvedValue({data:null,error:null});
    mocks.signOut.mockResolvedValue({error:null});
    mocks.oauth.mockResolvedValue({data:{url:authorize},error:null});
    mocks.client.mockResolvedValue({from:mocks.from,rpc:mocks.rpc,auth:{signOut:mocks.signOut,signInWithOAuth:mocks.oauth}});
  });
  afterEach(() => { vi.unstubAllEnvs(); });

  it("restarts only the current incomplete session and requests Google account selection", async () => {
    await expect(previewGoogleSignIn()).rejects.toThrow(authorize);
    expect(mocks.eq).toHaveBeenCalledWith("user_id","student-a");
    expect(mocks.eq).toHaveBeenCalledWith("status","active");
    expect(mocks.signOut).toHaveBeenCalledWith({scope:"local"});
    expect(mocks.oauth).toHaveBeenCalledWith(expect.objectContaining({provider:"google",options:expect.objectContaining({queryParams:{prompt:"select_account"}})}));
    expect(mocks.signOut.mock.invocationCallOrder[0]).toBeLessThan(mocks.oauth.mock.invocationCallOrder[0]);
  });
  it("does not revoke completed student sessions or sessions with uncertain setup state", async () => {
    mocks.maybeSingle.mockResolvedValueOnce({data:{id:"active"},error:null});
    await expect(previewGoogleSignIn()).rejects.toThrow("/app?error=signout");
    mocks.maybeSingle.mockResolvedValueOnce({data:null,error:{message:"unavailable"}});
    await expect(previewRestartSetup()).rejects.toThrow("/app?error=retry");
    expect(mocks.signOut).not.toHaveBeenCalled();
    expect(mocks.oauth).not.toHaveBeenCalled();
  });
  it("back from profile ends only the incomplete local session and returns to sign-in", async () => {
    await expect(previewRestartSetup()).rejects.toThrow("/app");
    expect(mocks.signOut).toHaveBeenCalledWith({scope:"local"});
    expect(mocks.oauth).not.toHaveBeenCalled();
  });
  it("blocks expired hosted setup submissions before reading or mutating student data", async () => {
    mocks.deadline.mockResolvedValue(null);
    for (const action of [previewSaveProfile, previewStartSemester]) {
      await expect(action(new FormData())).rejects.toThrow("/app?error=setup_expired");
    }
    expect(mocks.from).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("retains a saved profile on back/continue and keeps the verified journey", async () => {
    mocks.maybeSingle.mockResolvedValue({data:{id:"student-a"},error:null});
    const form = new FormData(); form.set("name","Saved student");
    await expect(previewSaveProfile(form)).rejects.toThrow("/app?setup=1");
    expect(mocks.from).toHaveBeenCalledWith("profiles");
    expect(mocks.revalidate).toHaveBeenCalledWith("/app","layout");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("keeps local email setup unchanged and preserves hosted validation feedback", async () => {
    await expect(previewSaveProfile(new FormData())).rejects.toThrow("/app?setup=1&error=profile");
    mocks.config.mockReturnValue({mode:"local"});
    mocks.deadline.mockClear();
    await expect(previewSaveProfile(new FormData())).rejects.toThrow("/app?error=profile");
    expect(mocks.deadline).not.toHaveBeenCalled();
  });
});
