import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import HelpPage from "../../app/help/page";
import ContactPage from "../../app/contact/page";
import PrivacyPage from "../../app/privacy/page";
import TermsPage from "../../app/terms/page";
import Home from "../../app/page";
import NotFound from "../../app/not-found";

const styles = readFileSync(new URL("./public-info.module.css", import.meta.url), "utf8");

describe("UXV3-03 information page presentation", () => {
  it.each([
    [HelpPage, "help"],
    [ContactPage, "contact"],
    [PrivacyPage, "legal"],
    [TermsPage, "legal"],
  ] as const)("keeps the title, topic navigation and related links in the information layout", (Page, kind) => {
    const html = renderToStaticMarkup(createElement(Page));
    expect(html).toContain('data-info-page="' + kind + '"');
    expect(html.match(/<h1\b/g)).toHaveLength(1);
    expect(html).toContain('aria-label="On this page"');
    expect(html).toContain('aria-label="Related information"');
    const ids = [...html.matchAll(/<h2 id="([^"]+)" tabindex="-1">/g)].map(match => match[1]);
    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) expect(html).toContain('href="#' + id + '"');
  });

  it("does not opt the landing or not-found page into the information layout", () => {
    expect(renderToStaticMarkup(createElement(Home))).not.toContain("data-info-page");
    expect(renderToStaticMarkup(createElement(NotFound))).not.toContain("data-info-page");
  });

  it("preserves contact as a mailto action, not a submitted support ticket", () => {
    const html = renderToStaticMarkup(createElement(ContactPage));
    expect(html).toContain('href="mailto:acadyra.support@gmail.com"');
    expect(html).toContain("No support ticket or message is submitted through this website.");
    expect(html).not.toContain("<form");
  });

  it("preserves responsive native flow, theme roles and focus states", () => {
    expect(styles).toContain("grid-template-columns: minmax(0, 1fr)");
    expect(styles).toContain("grid-template-columns: minmax(0, 17rem) minmax(0, 1fr)");
    expect(styles).toContain("min-height: 44px");
    expect(styles).toContain("var(--ux-action)");
    expect(styles).toContain("var(--ux-on-action)");
    expect(styles).toContain("outline-color: Highlight");
    expect(styles).not.toMatch(/position:\s*(fixed|sticky)|overflow:\s*(hidden|clip)|touch-action:|overscroll-behavior:/);
  });
});
