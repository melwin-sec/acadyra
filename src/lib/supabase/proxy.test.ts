import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createServerClient } from "@supabase/ssr";
import { updateSupabaseSession } from "./proxy";

vi.mock("server-only", () => ({}));
vi.mock("@supabase/ssr", () => ({
  createServerClient: vi.fn(),
}));
vi.mock("./config", () => ({
  getSupabasePublicConfig: () => ({
    url: "https://project.example.supabase.co",
    publishableKey: "test-publishable-key",
  }),
}));

const createServerClientMock = vi.mocked(createServerClient);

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
