import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import TermsPage from "./page";
import PrivacyPage from "../privacy/page";

const html = renderToStaticMarkup(createElement(TermsPage));
const privacy = renderToStaticMarkup(createElement(PrivacyPage));

describe("PUB-03 terms of service", () => {
  it("preserves the public legal layout, original anchors and related destinations", () => {
    expect(html).toContain('data-info-page="legal"');
    expect(html.match(/<h1\b/g)).toHaveLength(1);
    const ids = [...html.matchAll(/<h2 id="([^"]+)" tabindex="-1">/g)].map(match => match[1]);
    expect(ids).toHaveLength(11);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(html).toContain('href="#' + id + '"');
    for (const id of ["about-the-service", "account-access", "your-academic-information", "attendance-calculations", "acceptable-use", "availability-and-changes", "ending-use-and-support"]) {
      expect(ids).toContain(id);
    }
    for (const href of ["/privacy", "/help", "/contact", "mailto:acadyra.support@gmail.com"]) {
      expect(html).toContain('href="' + href + '"');
    }
    expect(html).not.toContain("<form");
  });

  it("retains the independent academic service and calculation limitations", () => {
    for (const text of ["not affiliated with or endorsed by KTU", "75% and 85% reference targets", "do not determine examination eligibility", "simulations are not actual recorded attendance", "baseline totals are not a dated history of individual classes"]) {
      expect(html).toContain(text);
    }
  });

  it("keeps eligibility and account closure consistent with the privacy notice", () => {
    for (const text of ["under 18", "guardian-consent verification", "Self-service account deletion is disabled", "Requests are reviewed manually"]) {
      expect(html).toContain(text);
      expect(privacy).toContain(text);
    }
    expect(html).toContain("does not automatically delete or export information");
    expect(html).toContain("Closing an ACADYRA account does not delete your Google account");
    const gate = readFileSync(new URL("../../lib/foundation-preview/account-deletion-intent.ts", import.meta.url), "utf8");
    expect(gate).toContain("export const DELETION_ENABLED = false;");
  });

  it("preserves statutory remedies and avoids ownership or availability guarantees", () => {
    for (const text of ["You retain the rights you have in the information you provide", "do not transfer ownership of your personal records", "error-free calculations are not guaranteed", "Nothing in these terms removes rights or remedies that cannot lawfully be excluded", "do not require you to waive access to a competent court"]) {
      expect(html).toContain(text);
    }
  });
});
