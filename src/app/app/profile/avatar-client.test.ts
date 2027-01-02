import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { avatarFeatureEnabled, PHOTO_BYTES, PHOTO_SIDE, PHOTO_SOURCE_BYTES, PHOTO_SOURCE_PIXELS } from "./avatar-contract";
import { loadPhoto, photoInputIssue, requestPhoto, squareCrop } from "./avatar-client";
import { AVATAR_MAX_BYTES, AVATAR_SIDE } from "@/lib/foundation-preview/avatar-image";

describe("profile photo editor contract", () => {
  afterEach(() => { vi.unstubAllGlobals(); });
  it("shares the server feature gate and normalized image limits", () => {
    expect(avatarFeatureEnabled(null, { ACADYRA_AVATARS_ENABLED: "1" })).toBe(false);
    expect(avatarFeatureEnabled({ mode: "local" }, {})).toBe(true);
    for (const mode of ["hosted", "hosted-dev"] as const) {
      expect(avatarFeatureEnabled({ mode }, {})).toBe(false);
      expect(avatarFeatureEnabled({ mode }, { ACADYRA_AVATARS_ENABLED: "0" })).toBe(false);
      expect(avatarFeatureEnabled({ mode }, { ACADYRA_AVATARS_ENABLED: "1" })).toBe(true);
    }
    expect(PHOTO_BYTES).toBe(AVATAR_MAX_BYTES);
    expect(PHOTO_SIDE).toBe(AVATAR_SIDE);
  });
  it("validates source MIME, empty images and source byte limits", () => {
    expect(photoInputIssue({ type: "image/jpeg", size: PHOTO_SOURCE_BYTES })).toBeNull();
    expect(photoInputIssue({ type: "image/png", size: 2 })).toBeNull();
    expect(photoInputIssue({ type: "image/webp", size: 2 })).toBeNull();
    expect(photoInputIssue({ type: "image/svg+xml", size: 2 })).not.toBeNull();
    expect(photoInputIssue({ type: "image/jpeg", size: 0 })).not.toBeNull();
    expect(photoInputIssue({ type: "image/jpeg", size: PHOTO_SOURCE_BYTES + 1 })).not.toBeNull();
  });
  it("uses a centered square crop and bounds decoded dimensions", () => {
    expect(squareCrop(400, 200)).toEqual({ x: 100, y: 0, side: 200 });
    expect(squareCrop(200, 400)).toEqual({ x: 0, y: 100, side: 200 });
    expect(squareCrop(600, 600)).toEqual({ x: 0, y: 0, side: 600 });
    expect(() => squareCrop(0, 100)).toThrow();
    expect(() => squareCrop(PHOTO_SOURCE_PIXELS + 1, 1)).toThrow();
  });
  it("distinguishes absent, invalid, unavailable and changed-session responses", async () => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    const signal = new AbortController().signal;
    for (const [status, error, kind] of [[404, "no_avatar", "missing"], [404, "unavailable", "unavailable"], [422, "invalid_avatar", "invalid"], [503, "unavailable", "unavailable"], [401, "sign_in_required", "session"], [409, "session_changed", "session"]] as const) {
      fetcher.mockResolvedValueOnce(Response.json({ error }, { status }));
      expect(await loadPhoto("owner", signal)).toEqual({ kind });
    }
    fetcher.mockRejectedValueOnce(new Error("network"));
    expect(await loadPhoto("owner", signal)).toEqual({ kind: "unavailable" });
  });
  it("uses the same-origin endpoint, private fetch and owner consistency header", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetcher);
    const signal = new AbortController().signal;
    const blob = new Blob(["fixture"], { type: "image/jpeg" });
    await requestPhoto("owner", "POST", signal, blob);
    expect(fetcher).toHaveBeenCalledWith("/app/profile/avatar", expect.objectContaining({ method: "POST", credentials: "same-origin", cache: "no-store", redirect: "error", body: blob, signal }));
    const headers = fetcher.mock.calls[0][1].headers as Headers;
    expect(headers.get("X-Acadyra-Avatar-Owner")).toBe("owner");
    expect(headers.get("Content-Type")).toBe("image/jpeg");
  });
  it("requests only the fixed shortcut rendition for an explicit GET", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetcher);
    const signal = new AbortController().signal;
    await requestPhoto("owner", "GET", signal, undefined, "shortcut");
    expect(fetcher).toHaveBeenLastCalledWith("/app/profile/avatar?size=shortcut", expect.objectContaining({ method: "GET", cache: "no-store", credentials: "same-origin", signal }));
    expect((fetcher.mock.calls[0][1].headers as Headers).get("X-Acadyra-Avatar-Owner")).toBe("owner");
    await requestPhoto("owner", "GET", signal);
    expect(fetcher).toHaveBeenLastCalledWith("/app/profile/avatar", expect.objectContaining({ method: "GET" }));
    await requestPhoto("owner", "DELETE", signal, undefined, "shortcut");
    expect(fetcher).toHaveBeenLastCalledWith("/app/profile/avatar", expect.objectContaining({ method: "DELETE" }));
  });
  it("keeps the editor optional, owner-keyed and outside the persistent header", () => {
    const page = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");
    const editor = readFileSync(new URL("./profile-avatar-editor.tsx", import.meta.url), "utf8");
    const css = readFileSync(new URL("./profile-avatar.css", import.meta.url), "utf8");
    const layout = readFileSync(new URL("../layout.tsx", import.meta.url), "utf8");
    expect(page).toContain("avatarFeatureEnabled(previewConfig(process.env), process.env)");
    const edit = readFileSync(new URL("./edit/page.tsx", import.meta.url), "utf8");
    expect(edit).toContain("<ProfileAvatarEditor key={user.id} ownerId={user.id}");
    expect(page).toContain("readOnly>{identity}");
    expect(editor).toContain("{!readOnly && <>");
    expect(page).toContain('className="profile-avatar" aria-hidden="true"');
    expect(layout).not.toContain("ProfileAvatarEditor");
    expect(editor).toContain("unoptimized");
    expect(editor).toContain("if (method === \"DELETE\" && !confirmRemove) return;");
    expect(editor).toContain("controller.abort()");
    expect(editor).toContain("useLayoutEffect(() => () => {");
    expect(editor).toContain('window.addEventListener("pagehide", hide)');
    expect(editor).not.toMatch(/localStorage|sessionStorage|getPublicUrl|createSignedUrl/);
    expect(css).toContain("min-height: 44px");
    expect(css).toContain("outline-color: Highlight");
  });
});
