import { describe, expect, it, vi } from "vitest";
import { createServerCookieMethods } from "./cookies";

describe("server Supabase cookie methods", () => {
  it("ignores refresh-cookie writes in read-only Server Component contexts", () => {
    const cookieStore = {
      getAll: vi.fn(() => [{ name: "session", value: "old-token" }]),
      set: vi.fn(),
    };
    const cookies = createServerCookieMethods(cookieStore, "read-only");

    expect(() =>
      cookies.setAll(
        [{ name: "session", value: "refreshed-token", options: { path: "/" } }],
        {},
      ),
    ).not.toThrow();
    expect(cookieStore.set).not.toHaveBeenCalled();
  });

  it("persists cookie writes in mutable Server Action and Route Handler contexts", () => {
    const cookieStore = {
      getAll: vi.fn(() => []),
      set: vi.fn(),
    };
    const cookies = createServerCookieMethods(cookieStore, "mutable");
    const refreshedCookie = {
      name: "session",
      value: "refreshed-token",
      options: { path: "/" },
    };

    cookies.setAll([refreshedCookie], {});

    expect(cookieStore.set).toHaveBeenCalledWith(
      refreshedCookie.name,
      refreshedCookie.value,
      refreshedCookie.options,
    );
  });
});
