import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ProfileShortcutFace, WorkspaceProfilePhoto, WorkspaceProfileProvider } from "./workspace-profile-photo";

describe("profile shortcut photo", () => {
  it("uses the existing icon without a registered photo owner", () => {
    const html = renderToStaticMarkup(createElement(WorkspaceProfileProvider, null, createElement(WorkspaceProfilePhoto)));
    expect(html).toContain("data-profile-shortcut-default");
    expect(html).toContain("data-profile-shortcut-frame");
    expect(html).toContain('width="28" height="28"');
    expect(html).not.toContain("<img");
  });
  it("uses a circular decorative image, not an additional text label", () => {
    const html = renderToStaticMarkup(createElement(ProfileShortcutFace, { src: "data:image/jpeg;base64,AAAA" }));
    expect(html).toContain("data-profile-shortcut-photo");
    expect(html).toContain("data-profile-shortcut-frame");
    expect(html).toContain('width="28" height="28"');
    expect(html).toContain('alt=""');
    expect(html).not.toContain("<svg");
    expect(html).not.toContain("data-profile-shortcut-default");
  });
  it("retains owner-scoped loading and the existing 44px shortcut", () => {
    const source = readFileSync(new URL("./workspace-profile-photo.tsx", import.meta.url), "utf8");
    const css = readFileSync(new URL("./workspace.css", import.meta.url), "utf8");
    expect(source).toContain('loadPhoto(ownerId, request.signal, "shortcut")');
    expect(source).toContain("key={ownerId}");
    expect(source).toContain("controller?.abort()");
    expect(source).toContain('document.addEventListener("visibilitychange", visibility)');
    expect(source).not.toMatch(/localStorage|sessionStorage|createPublicUrl|fetch\(/);
    expect(css).toContain(".foundation-account-shortcuts .foundation-profile-link { min-width: 44px; min-height: 44px; }");
    expect(css).toMatch(/\.workspace-profile-photo-ring\s*\{[^}]*width: 34px;[^}]*height: 34px;/);
    expect(css).toMatch(/\.workspace-profile-photo-ring :is\(img, svg\)\s*\{[^}]*width: 28px;[^}]*height: 28px;/);
    expect(css).toContain("border-radius: 50%");
    expect(css).toContain("border-color: var(--ux-selected)");
  });
});
