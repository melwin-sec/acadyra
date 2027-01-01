import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import PrivacyPage from "./page";

const html = renderToStaticMarkup(createElement(PrivacyPage));

describe("PUB-02 privacy notice", () => {
  it("keeps the public legal layout, unique section links and existing anchors", () => {
    expect(html).toContain('data-info-page="legal"');
    expect(html.match(/<h1\b/g)).toHaveLength(1);
    const ids = [...html.matchAll(/<h2 id="([^"]+)" tabindex="-1">/g)].map(match => match[1]);
    expect(ids).toHaveLength(11);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(html).toContain('href="#' + id + '"');
    for (const id of ["who-operates-acadyra", "information-we-receive", "how-we-use-information", "cookies-and-browser-storage", "service-providers-and-sharing", "security", "retention-and-your-choices", "students-and-changes-to-this-notice"]) {
      expect(ids).toContain(id);
    }
    expect(html).toContain('href="mailto:acadyra.support@gmail.com"');
    expect(html).toContain('href="https://myaccount.google.com/connections"');
    expect(html).toContain('href="/contact"');
    expect(html).not.toContain("<form");
  });
  it("discloses identity, academic records, photo handling, providers and storage", () => {
    for (const text of ["Google account identifier", "Supabase Auth", "correction and void reasons", "private, account-scoped Supabase Storage", "Secure, HttpOnly and SameSite", "Vercel", "does not request access to your Gmail messages", "does not automatically erase your ACADYRA records", "we do not promise immediate removal from every copy"]) {
      expect(html).toContain(text);
    }
  });
  it("describes available manual requests without inventing an active deletion or age gate", () => {
    expect(html).toContain("Self-service account deletion is disabled");
    expect(html).toContain("Requests are reviewed manually");
    expect(html).toContain("There is no automatic export or deletion tool currently available");
    expect(html).toContain("no published fixed account-retention or automatic deletion schedule");
    expect(html).toContain("does not currently provide an automated age or guardian-consent verification process");
    expect(html).not.toContain("disabled account deletion control");
    const deletionGate = readFileSync(new URL("../../lib/foundation-preview/account-deletion-intent.ts", import.meta.url), "utf8");
    expect(deletionGate).toContain("export const DELETION_ENABLED = false;");
  });
});
