import { afterEach, describe, expect, it, vi } from "vitest";
import { getSiteOrigin } from "./config";

describe("site origin", () => {
  afterEach(() => vi.unstubAllEnvs());
  it.each(["", "not a url", "http://example.com", "https://example.com/path", "https://user:pass@example.com", "https://example.com/?next=x"])("rejects invalid configured value", (value) => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", value);
    expect(() => getSiteOrigin()).toThrow();
  });
  it("accepts a canonical https origin", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://acadyra.vercel.app/");
    expect(getSiteOrigin()).toBe("https://acadyra.vercel.app");
  });
});
