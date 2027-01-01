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

describe("PUB-06 integrated information design", () => {
  it.each([
    [PrivacyPage, "Legal information", 11],
    [TermsPage, "Legal information", 11],
    [ContactPage, "Support", 7],
    [HelpPage, "Student guide", 14],
  ] as const)("provides native skip and return links with accurate section counts", (Page, category, count) => {
    const html = renderToStaticMarkup(createElement(Page));
    expect(html).toContain("ACADYRA · " + category);
    expect(html).toContain(count + " sections");
    expect(html).toContain('id="public-topics" tabindex="-1"');
    expect(html).toContain('id="public-content" tabindex="-1"');
    expect(html.match(/href="#public-content"/g)).toHaveLength(1);
    expect(html.match(/href="#public-topics"/g)).toHaveLength(1);
    expect(html).toContain("Skip to page content");
    expect(html).toContain("Back to page topics");
    expect(html).toContain('aria-label="Related information"');
    const ids = [...html.matchAll(/<h2 id="([^"]+)" tabindex="-1">/g)].map(match => match[1]);
    expect(ids).toHaveLength(count);
    for (const id of ids) expect(html).toContain('href="#' + id + '"');
    expect(html).not.toContain("<form");
  });

  it("does not change landing or not-found navigation", () => {
    for (const Page of [Home, NotFound]) {
      const html = renderToStaticMarkup(createElement(Page));
      expect(html).not.toContain('id="public-topics"');
      expect(html).not.toContain('id="public-content"');
    }
  });

  it("keeps native scrolling, accessible focus and theme-based contrast roles", () => {
    const css = readFileSync(new URL("./public-info.module.css", import.meta.url), "utf8");
    const source = readFileSync(new URL("./public-info.tsx", import.meta.url), "utf8");
    expect(css).toContain(".contents:focus-visible");
    expect(css).toContain(".body:focus-visible");
    expect(css).toContain("var(--ux-control-edge)");
    expect(css).toContain("var(--ux-focus)");
    expect(css).toContain("forced-colors: active");
    expect(css).toContain("max-width: 72ch");
    expect(css).not.toMatch(/position:\s*(fixed|sticky)|overflow:\s*(hidden|clip)|touch-action:|overscroll-behavior:/);
    expect(source).not.toContain('"use client"');
  });
});
