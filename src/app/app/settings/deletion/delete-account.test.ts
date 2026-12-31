import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DeleteAccount } from "./delete-account";
import { DELETION_ENABLED } from "@/lib/foundation-preview/account-deletion-intent";

describe("gated deletion UI", () => {
  it("renders a named native dialog with explicit warning and disabled initial continuation", () => {
    const html = renderToStaticMarkup(createElement(DeleteAccount, { ownerId: "synthetic-owner" }));
    expect(html).toContain("<dialog");
    expect(html).toContain('aria-labelledby="deletion-title"');
    expect(html).toContain("This is permanent and cannot be undone.");
    expect(html).toContain("your Google account will not be deleted");
    expect(html).toContain("Type DELETE to continue");
    expect(html).toContain('disabled=""');
    expect(html).toContain("Continue to Google verification");
    expect(html).not.toContain("Permanently delete my account");
    expect(html).not.toContain("synthetic-owner");
  });
  it("never claims completion on acceptance or an uncertain response", () => {
    const source = readFileSync(new URL("./delete-account.tsx", import.meta.url), "utf8");
    expect(source).toContain("Deletion request accepted for processing. Completion has not yet been verified.");
    expect(source).toContain("We could not confirm whether the deletion request was accepted. Do not submit again.");
    expect(source).not.toContain("Your account has been deleted");
  });
  it("keeps production disabled and rejects stale callbacks", () => {
    expect(DELETION_ENABLED).toBe(false);
    const source = readFileSync(new URL("./delete-account.tsx", import.meta.url), "utf8");
    expect(source).toContain('essential_claims: "auth_time"');
    expect(source).toContain('auto_select: false');
    expect(source).toContain("generation.current !== attempt");
    expect(source).toContain("credential.current = null");
    expect(source).toContain('if (stageRef.current === "submitting") return;');
    expect(source).not.toMatch(/localStorage|sessionStorage|console\.log/);
  });
});
