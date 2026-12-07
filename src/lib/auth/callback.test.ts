import { describe, expect, it } from "vitest";
import { validateAuthCallbackParams } from "./callback";

describe("PKCE callback validation", () => {
  it("requires a non-empty bounded code and defaults to student onboarding", () => {
    expect(validateAuthCallbackParams("pkce-code", null)).toEqual({
      code: "pkce-code",
      nextPath: "/onboarding/student",
    });
    expect(validateAuthCallbackParams("", "/app")).toBeNull();
    expect(validateAuthCallbackParams("code with spaces", "/app")).toBeNull();
    expect(validateAuthCallbackParams("x".repeat(4097), "/app")).toBeNull();
  });

  it("does not allow a callback URL to redirect outside approved local routes", () => {
    expect(
      validateAuthCallbackParams("pkce-code", "https://attacker.example"),
    ).toEqual({
      code: "pkce-code",
      nextPath: "/onboarding/student",
    });
  });
});
