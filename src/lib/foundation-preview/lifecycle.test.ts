import { describe, expect, it } from "vitest";
import { callbackUrl, emailAuthEnabled, authIntentEnabled, googleAuthEnabled, googleAuthorizeUrl, readCallback, readEmail, readNewPassword } from "./lifecycle";
import { hasPreviewSessionCookie, previewConfig } from "./config";
describe("preview auth lifecycle", () => {
  it("accepts a single PKCE code and known intent only", () => {
    expect(readCallback(new URLSearchParams("intent=confirm&code=abc-123"))).toEqual({intent:"confirm",code:"abc-123"});
    for (const value of ["intent=recovery","intent=other&code=abc","intent=confirm&code=abc&code=def","intent=confirm&intent=recovery&code=abc","intent=confirm&code=abc&error=denied","intent=confirm&code=https://bad"]) expect(readCallback(new URLSearchParams(value))).toBeNull();
  });
  it("uses fixed local callback paths and ignores arbitrary redirects", () => {
    expect(callbackUrl("http://localhost:3000","recovery")).toBe("http://localhost:3000/app/callback?intent=recovery");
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

describe("hosted Google OAuth", () => {
  const cfg = { mode:"hosted-dev" as const, url:"https://fixture.supabase.co", key:"fixture", origin:"http://127.0.0.1:3000", cookieName:"fixture" };
  const opt = { ACADYRA_GOOGLE_AUTH:"1" };
  const authorize = (patch: Record<string,string> = {}) => cfg.url+"/auth/v1/authorize?"+new URLSearchParams({provider:"google",redirect_to:callbackUrl(cfg.origin,"google"),code_challenge_method:"s256",code_challenge:"a".repeat(43),...patch});
  it("requires explicit hosted opt-in and preserves disposable mode", () => {
    expect(googleAuthEnabled(cfg,opt)).toBe(true);
    expect(googleAuthEnabled({...cfg,mode:"hosted"},opt)).toBe(true);
    expect(googleAuthEnabled(cfg,{})).toBe(false);
    expect(googleAuthEnabled(cfg,{ACADYRA_GOOGLE_AUTH:"0"})).toBe(false);
    expect(googleAuthEnabled(null,opt)).toBe(false);
    expect(googleAuthEnabled({...cfg,mode:"local"},opt)).toBe(false);
  });
  it("permits email actions and callbacks only in disposable local mode", () => {
    for(const config of [cfg,{...cfg,mode:"hosted" as const},null]) {
      expect(emailAuthEnabled(config)).toBe(false);
      expect(authIntentEnabled("confirm",config,opt)).toBe(false);
      expect(authIntentEnabled("recovery",config,opt)).toBe(false);
    }
    const local={...cfg,mode:"local" as const};
    expect(emailAuthEnabled(local)).toBe(true);
    expect(authIntentEnabled("confirm",local,opt)).toBe(true);
    expect(authIntentEnabled("recovery",local,opt)).toBe(true);
    expect(authIntentEnabled("google",local,opt)).toBe(false);
    expect(authIntentEnabled("google",cfg,opt)).toBe(true);
    expect(authIntentEnabled("google",cfg,{})).toBe(false);
  });
  it("constructs an exact Google callback and rejects malformed callbacks", () => {
    expect(callbackUrl(cfg.origin,"google")).toBe("http://127.0.0.1:3000/app/callback?intent=google");
    expect(readCallback(new URLSearchParams("intent=google&code=abc-123"))).toEqual({intent:"google",code:"abc-123"});
    for(const query of ["intent=google&code=a&error_code=access_denied","intent=google&code=a&error_description=denied","intent=google","intent=google&code=a&code=b","intent=google&code=a&intent=recovery","intent=google&code=a&error=access_denied","intent=google&code=https://evil.invalid"]) expect(readCallback(new URLSearchParams(query))).toBeNull();
  });
  it("accepts only the configured Supabase PKCE authorize URL", () => {
    expect(googleAuthorizeUrl(authorize(),cfg)).toBe(authorize());
    for(const value of [null,"https://evil.invalid/auth/v1/authorize",authorize().replace("/authorize","/token"),authorize({provider:"github"}),authorize({redirect_to:"https://evil.invalid"}),authorize({code_challenge:""}),authorize({code_challenge_method:"plain"}),authorize()+"&code_challenge_method=plain",authorize()+"&provider=google",authorize()+"&redirect_to=https://evil.invalid",authorize()+"#token",authorize().replace("https://","https://user@")]) expect(googleAuthorizeUrl(value,cfg)).toBeNull();
  });
});
