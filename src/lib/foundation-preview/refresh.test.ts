import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createServerClient } from "@supabase/ssr";
import { previewConfig, resumeCookieName, type NativeConfig } from "./config";
import { proxy } from "@/proxy";

vi.mock("server-only", () => ({}));
vi.mock("@supabase/ssr", () => ({ createServerClient: vi.fn() }));
vi.mock("./config", async (importOriginal) => ({
  ...await importOriginal<typeof import("./config")>(),
  previewConfig: vi.fn(),
}));

const config: NativeConfig = {
  mode: "hosted",
  origin: "https://acadyra-fixture.com",
  url: "https://fixture.supabase.co",
  key: "fixture-publishable",
  cookieName: "acadyra-native-fixture",
};
const hint = resumeCookieName(config);

function request(path: string, cookie?: string, host = new URL(config.origin).host) {
  return new NextRequest(config.origin + path, { headers: { host, ...(cookie ? { cookie } : {}) } });
}

describe("returning student root routing", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(previewConfig).mockReturnValue(config);
  });

  it("redirects only a navigation hint to the configured app without authenticating it", async () => {
    const response = await proxy(request("/", hint + "=1"));
    expect(response.status).toBe(307);
    expect(new URL(response.headers.get("location") ?? "", config.origin).href).toBe(config.origin + "/app");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(createServerClient).not.toHaveBeenCalled();
  });

  it("leaves guest, unknown host and unconfigured root requests public", async () => {
    for (const input of [request("/"), request("/", hint + "=0"), request("/", hint + "=1", "other.example.com")]) {
      const response = await proxy(input);
      expect(response.status).toBe(200);
      expect(response.headers.get("location")).toBeNull();
    }
    vi.mocked(previewConfig).mockReturnValue(null);
    expect((await proxy(request("/", hint + "=1"))).status).toBe(200);
    expect(createServerClient).not.toHaveBeenCalled();
  });

  it("does not treat a navigation hint as a session and clears it without auth cookies", async () => {
    const response = await proxy(request("/app/session-status", hint + "=1"));
    expect(response.status).toBe(401);
    expect(await response.text()).toBe("");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.cookies.get(hint)).toMatchObject({value:"",path:"/",httpOnly:true,secure:true,maxAge:0,expires:new Date(0)});
    expect(response.headers.get("set-cookie")).toContain("Max-Age=0");
    expect(response.headers.get("set-cookie")).toContain("Expires=Thu, 01 Jan 1970 00:00:00 GMT");
    expect(createServerClient).not.toHaveBeenCalled();
  });

  it.each(["hosted", "local"] as const)("expires only the hint on document and probe responses in %s mode", async (mode) => {
    const fixture: NativeConfig = mode === "hosted" ? config : {...config,mode,origin:"http://localhost:3000"};
    vi.mocked(previewConfig).mockReturnValue(fixture);
    for (const path of ["/app","/app/session-status"]) {
      const response = await proxy(new NextRequest(fixture.origin + path, {
        headers:{host:new URL(fixture.origin).host,cookie:hint+"=1"},
      }));
      expect(response.status).toBe(path === "/app" ? 200 : 401);
      expect(response.headers.get("cache-control")).toBe("private, no-store");
      expect(response.cookies.getAll()).toHaveLength(1);
      expect(response.cookies.get(hint)).toMatchObject({
        value:"",path:"/",httpOnly:true,sameSite:"lax",secure:mode==="hosted",maxAge:0,expires:new Date(0),
      });
      const header=response.headers.get("set-cookie") ?? "";
      expect(header).toContain(hint+"=");
      expect(header).toContain("Path=/");
      expect(header).toContain("Max-Age=0");
      expect(header).toContain("Expires=Thu, 01 Jan 1970 00:00:00 GMT");
      expect(header).not.toContain(fixture.cookieName+"=");
      if(path.endsWith("/session-status"))expect(await response.text()).toBe("");
    }
    expect(createServerClient).not.toHaveBeenCalled();
  });

  it("sets a root hint only after the server verifies a confirmed non-anonymous user", async () => {
    const getSession = vi.fn().mockResolvedValue({ error: null });
    const getUser = vi.fn().mockResolvedValue({ error: null, data: { user: { email_confirmed_at: "2027-01-02", is_anonymous: false } } });
    vi.mocked(createServerClient).mockReturnValue({ auth: { getSession, getUser } } as never);
    const response = await proxy(request("/app/session-status", config.cookieName + "=fixture"));
    expect(response.status).toBe(204);
    expect(await response.text()).toBe("");
    expect(getUser).toHaveBeenCalledOnce();
    expect(response.cookies.get(hint)).toMatchObject({ value: "1", path: "/", httpOnly: true, secure: true });
    getUser.mockResolvedValueOnce({ error: null, data: { user: { email_confirmed_at: "2027-01-02", is_anonymous: true } } });
    const denied = await proxy(request("/app/session-status", config.cookieName + "=fixture"));
    expect(denied.status).toBe(401);
    expect(denied.cookies.get(hint)).toBeUndefined();
  });
});
