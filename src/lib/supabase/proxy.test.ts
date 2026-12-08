import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createServerClient } from "@supabase/ssr";
import { getSupabasePublicConfig } from "./config";
import { updateSupabaseSession } from "./proxy";
import { proxy as routeProxy } from "@/proxy";

vi.mock("server-only", () => ({}));
vi.mock("@supabase/ssr", () => ({
  createServerClient: vi.fn(),
}));
vi.mock("./config", () => ({
  getSupabasePublicConfig: vi.fn(),
}));

const createServerClientMock = vi.mocked(createServerClient);
const configMock = vi.mocked(getSupabasePublicConfig);

function createRequest(cookie?: string) {
  return new NextRequest("https://acadyra.test/signup", {
    headers: cookie ? { cookie } : undefined,
  });
}

function createAuthClient() {
  return {
    auth: {
      getClaims: vi.fn(),
      signOut: vi.fn().mockResolvedValue({ error: null }),
    },
  };
}

describe("updateSupabaseSession", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    configMock.mockReturnValue({ url: "https://project.example.supabase.co", publishableKey: "test-publishable-key" });
  });

  it("allows public unauthenticated requests when there is no session", async () => {
    const client = createAuthClient();
    client.auth.getClaims.mockResolvedValue({ data: null, error: null });
    createServerClientMock.mockReturnValue(client as never);

    const result = await updateSupabaseSession(createRequest());

    expect(result.claims).toBeNull();
    expect(result.response.status).toBe(200);
    expect(client.auth.signOut).not.toHaveBeenCalled();
  });

  it("returns verified claims for a valid session", async () => {
    const client = createAuthClient();
    const claims = { sub: "verified-user-id", role: "authenticated" };
    client.auth.getClaims.mockResolvedValue({
      data: { claims },
      error: null,
    });
    createServerClientMock.mockReturnValue(client as never);

    const result = await updateSupabaseSession(createRequest());

    expect(result.claims).toEqual(claims);
    expect(client.auth.signOut).not.toHaveBeenCalled();
  });

  it("clears an invalid or expired session and continues as unauthenticated", async () => {
    const client = createAuthClient();
    const expiredSessionError = Object.assign(
      new Error("session expired"),
      { name: "AuthSessionMissingError" },
    );
    client.auth.getClaims.mockResolvedValue({
      data: null,
      error: expiredSessionError,
    });
    createServerClientMock.mockImplementation((_url, _key, options) => {
      client.auth.signOut.mockImplementation(async () => {
        options.cookies.setAll?.(
          [
            {
              name: "sb-project-auth-token",
              value: "",
              options: { path: "/", maxAge: 0 },
            },
          ],
          {
            "cache-control": "private, no-store",
            expires: "0",
            pragma: "no-cache",
          },
        );
        return { error: null };
      });
      return client as never;
    });

    const result = await updateSupabaseSession(createRequest(
      "sb-project-auth-token=old-session",
    ));

    expect(result.claims).toBeNull();
    expect(client.auth.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(
      result.response.cookies.get("sb-project-auth-token")?.maxAge,
    ).toBe(0);
  });

  it("fails closed without clearing a session on provider verification failures", async () => {
    const client = createAuthClient();
    const authError = Object.assign(new Error("internal auth detail"), {
      name: "AuthApiError",
      code: "unexpected_failure",
    });
    client.auth.getClaims.mockResolvedValue({ data: null, error: authError });
    createServerClientMock.mockReturnValue(client as never);

    const result = await updateSupabaseSession(createRequest());
    expect(result.claims).toBeNull();
    expect(client.auth.signOut).not.toHaveBeenCalled();
  });

  it("handles thrown verification errors without an unhandled proxy exception", async () => {
    const client = createAuthClient();
    client.auth.getClaims.mockRejectedValue(
      new Error("internal verification detail"),
    );
    createServerClientMock.mockReturnValue(client as never);

    const result = await updateSupabaseSession(createRequest());
    expect(result.claims).toBeNull();
    expect(client.auth.signOut).not.toHaveBeenCalled();
  });

  it("does not log unrecognized provider error details", async () => {
    const client = createAuthClient();
    const error = Object.assign(new Error("private message"), { name: "private name", code: "private code" });
    client.auth.getClaims.mockResolvedValue({ data: null, error });
    createServerClientMock.mockReturnValue(client as never);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const result = await updateSupabaseSession(createRequest());
      expect(result.claims).toBeNull();
      const logged = JSON.stringify(warn.mock.calls);
      expect(logged).not.toContain("private message");
      expect(logged).not.toContain("private name");
      expect(logged).not.toContain("private code");
    } finally { warn.mockRestore(); }
  });

  it("fails closed when public auth configuration is missing", async () => {
    configMock.mockImplementation(() => { throw new Error("private configuration detail"); });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const result = await updateSupabaseSession(createRequest("sb-project-auth-token=private-session"));
      expect(result.claims).toBeNull();
      expect(createServerClientMock).not.toHaveBeenCalled();
      expect(result.response.cookies.getAll()).toEqual([]);
      expect(JSON.stringify(warn.mock.calls)).not.toContain("private configuration detail");
    } finally { warn.mockRestore(); }
  });

  it("keeps protected pages behind login when the client cannot initialize", async () => {
    createServerClientMock.mockImplementation(() => { throw new TypeError("private invalid URL"); });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const response = await routeProxy(new NextRequest("https://acadyra.test/app/attendance"));
      expect(response.status).toBe(307);
      expect(new URL(response.headers.get("location")!).pathname).toBe("/login");
      expect(response.cookies.getAll()).toEqual([]);
      expect(JSON.stringify(warn.mock.calls)).not.toContain("private invalid URL");
    } finally { warn.mockRestore(); }
  });

  it("persists refreshed cookies and cache headers on the proxy response", async () => {
    const client = createAuthClient();
    const claims = { sub: "verified-user-id" };
    client.auth.getClaims.mockResolvedValue({
      data: { claims },
      error: null,
    });
    createServerClientMock.mockImplementation((_url, _key, options) => {
      options.cookies.setAll?.(
        [
          {
            name: "sb-project-auth-token",
            value: "refreshed-session",
            options: { path: "/", httpOnly: true },
          },
        ],
        {
          "cache-control": "private, no-store",
          expires: "0",
          pragma: "no-cache",
        },
      );
      return client as never;
    });

    const request = createRequest("sb-project-auth-token=expired-session");
    const result = await updateSupabaseSession(request);

    expect(result.claims).toEqual(claims);
    expect(request.cookies.get("sb-project-auth-token")?.value).toBe(
      "refreshed-session",
    );
    expect(result.response.cookies.get("sb-project-auth-token")?.value).toBe(
      "refreshed-session",
    );
    expect(result.response.headers.get("cache-control")).toBe(
      "private, no-store",
    );
    expect(result.response.headers.get("expires")).toBe("0");
    expect(result.response.headers.get("pragma")).toBe("no-cache");
  });
});
