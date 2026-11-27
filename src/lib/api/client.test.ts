import { afterEach, describe, expect, it, vi } from "vitest";
import { getApiList } from "./client";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("API list client", () => {
  it("returns the contract data and sends an uncached JSON request", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ data: [{ id: "one" }], meta: { count: 1 } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(getApiList<{ id: string }>("/api/v1/progress")).resolves.toEqual([
      { id: "one" },
    ]);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v1/progress",
      expect.objectContaining({ cache: "no-store" }),
    );
  });

  it("surfaces safe server errors and rejects invalid response bodies", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(JSON.stringify({ error: { message: "Sign in to continue." } }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );
    await expect(getApiList("/api/v1/timetable")).rejects.toThrow(
      "Sign in to continue.",
    );

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ data: null }), { status: 200 })),
    );
    await expect(getApiList("/api/v1/timetable")).rejects.toThrow(
      "invalid response",
    );
  });
});
