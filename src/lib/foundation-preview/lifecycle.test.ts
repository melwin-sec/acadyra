import { describe, expect, it } from "vitest";
import { callbackUrl, readCallback, readEmail, readNewPassword } from "./lifecycle";
import { hasPreviewSessionCookie, previewConfig } from "./config";
describe("preview auth lifecycle", () => {
  it("accepts a single PKCE code and known intent only", () => {
    expect(readCallback(new URLSearchParams("intent=confirm&code=abc-123"))).toEqual({intent:"confirm",code:"abc-123"});
    for (const value of ["intent=recovery","intent=other&code=abc","intent=confirm&code=abc&code=def","intent=confirm&intent=recovery&code=abc","intent=confirm&code=abc&error=denied","intent=confirm&code=https://bad"]) expect(readCallback(new URLSearchParams(value))).toBeNull();
  });
  it("uses fixed local callback paths and ignores arbitrary redirects", () => {
    expect(callbackUrl("http://localhost:3000","recovery")).toBe("http://localhost:3000/foundation-preview/callback?intent=recovery");
    const env = { NODE_ENV:"development", ACADYRA_FOUNDATION_PREVIEW:"1", ACADYRA_FOUNDATION_URL:"http://127.0.0.1:54321", ACADYRA_FOUNDATION_ANON_KEY:"sb_publishable_fixture" };
    expect(previewConfig({...env,ACADYRA_FOUNDATION_ORIGIN:"https://example.com"})).toBeNull();
    expect(previewConfig(env)?.origin).toBe("http://localhost:3000");
  });
  it("distinguishes session chunks from pending PKCE verifier", () => {
    expect(hasPreviewSessionCookie(["acadyra-foundation-preview-code-verifier","legacy-session"])).toBe(false);
    expect(hasPreviewSessionCookie(["acadyra-foundation-preview.0"])).toBe(true);
    expect(hasPreviewSessionCookie(["acadyra-foundation-preview"])).toBe(true);
  });
  it("validates email and matching password without accepting identity fields", () => {
    const form = new FormData(); form.set("email"," sample@example.com "); form.set("password","synthetic-password"); form.set("confirmation","synthetic-password"); form.set("user_id","other");
    expect(readEmail(form)).toBe("sample@example.com");
    expect(readNewPassword(form)).toBe("synthetic-password");
    form.set("confirmation","wrong"); expect(readNewPassword(form)).toBeNull();
    form.set("email","not an email"); expect(readEmail(form)).toBeNull();
  });
});
