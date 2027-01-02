import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import Home from "../../app/page";
import HelpPage from "../../app/help/page";
import ContactPage from "../../app/contact/page";
import PrivacyPage from "../../app/privacy/page";
import TermsPage from "../../app/terms/page";
import NotFound from "../../app/not-found";
import { PublicInfo } from "./public-info";
import { SiteFooter } from "./site-footer";

describe("public navigation contracts", () => {
  it("renders approved product copy, one entry CTA, authentic brand and focusable skip destination", () => {
    const html = renderToStaticMarkup(createElement(Home));
    expect(html).toContain('href="#public-main"');
    expect(html).toMatch(/id="public-main" tabindex="-1"/);
    expect(html.match(/href="\/app"/g)).toHaveLength(1);
    expect(html.match(/>Get started /g)).toHaveLength(1);
    for (const text of ["Know your attendance.", "Plan your next leave.", "Your academic workspace", "Attendance intelligence", "Leave planning", "Academic management", "Already mid-semester?"]) expect(html).toContain(text);
    for (const text of ["Stay on track.", "Study smarter.", "Made with AI", "Beyond the Classroom.", "Attendance and leave planning.", "Open ACADYRA"]) expect(html).not.toContain(text);
    expect(html).not.toContain("—");
    expect(html).toContain('aria-label="Public navigation"');
    expect(html).toContain('href="/help"');
    expect(html).toContain('/brand/symbol-inverse.svg');
    expect(html).toContain('/brand/symbol-primary.svg');
    expect(html).toContain('brand-symbol-auto');
    expect(html).toContain('>Acadyra</span>');
    expect(html).not.toContain('/brand/logo-inverse.svg');
    expect(html).toContain('aria-label="ACADYRA home"');
    expect(html).not.toContain('aria-label="Reload page"');
    expect(html.match(/<button\b/g)).toHaveLength(1);
    expect(html).toContain('aria-label="Switch to light appearance"');
    expect(html).toContain('aria-describedby="landing-sign-in-disclosure"');
  });
  it("keeps the visible tagline outside the named home link", () => {
    const html = renderToStaticMarkup(createElement(PublicInfo, {title:"Help",intro:"Introduction"}, "Body"));
    const link = html.match(/<a[^>]*aria-label="ACADYRA home"[^>]*>(.*?)<\/a>/)?.[1];
    expect(link).toContain('alt="ACADYRA"');
    expect(link).not.toContain("Attendance and leave planning.");
    expect(html).toContain("Attendance and leave planning.");
    expect(html).toContain('id="public-main" tabindex="-1"');
    expect(html).toContain("Introduction");
    expect(html).not.toContain('aria-label="Reload page"');
  });
  it("renders only the three essential landing footer destinations and copyright", () => {
    const html = renderToStaticMarkup(createElement(SiteFooter, {landing:true}));
    expect([...html.matchAll(/href="([^"]+)"/g)].map(match => match[1])).toEqual(["/privacy", "/terms", "/contact"]);
    expect(html).toContain("© 2027 Acadyra");
    expect(html).toContain("Independent of KTU.");
    expect(html).toContain("Privacy Policy");
    expect(html).toContain("Terms of Service");
    expect(html).toContain("Contact and Support");
    expect(html).not.toContain("<svg");
    for (const label of ["Privacy Policy", "Terms of Service", "Contact and Support"]) {
      expect(html).toContain('aria-label="' + label + '"');
      expect(html).toContain('title="' + label + '"');
    }
    expect(html).not.toContain("Student workspace");
    expect(html).not.toContain("Help Center");
  });
  it("preserves all non-landing footer destinations and legal attribution", () => {
    const html = renderToStaticMarkup(createElement(SiteFooter));
    for (const href of ["/","/app","/help","/contact","/privacy","/terms"]) expect(html).toContain(`href="${href}"`);
    expect(html).toContain("© 2027 ACADYRA. An independent BitGL product. Not affiliated with or endorsed by KTU.");
  });
});

describe("UXV2-16 public guidance", () => {
  it("provides working section links on all information pages", () => {
    for (const Page of [HelpPage, ContactPage, PrivacyPage, TermsPage]) {
      const html = renderToStaticMarkup(createElement(Page));
      expect(html).toContain('aria-label="On this page"');
      const ids = [...html.matchAll(/<h2 id="([^"]+)" tabindex="-1">/g)].map(match => match[1]);
      expect(ids.length).toBeGreaterThan(0);
      expect(new Set(ids).size).toBe(ids.length);
      for (const id of ids) expect(html).toContain('href="#' + id + '"');
      expect(html).toContain('aria-label="Related information"');
    }
  });
  it("explains current workspace destinations without promising self-service deletion", () => {
    const help = renderToStaticMarkup(createElement(HelpPage));
    for (const path of ["attendance", "timetable", "subjects", "insights", "settings"]) {
      expect(help).toContain('href="/app/' + path + '"');
    }
    expect(help).toContain("90-day horizon");
    expect(help).toContain("Self-service deletion is currently unavailable");
    const privacy = renderToStaticMarkup(createElement(PrivacyPage));
    expect(privacy).toContain("Self-service account deletion is disabled");
    expect(privacy).toContain("we do not promise immediate removal from every copy");
    const contact = renderToStaticMarkup(createElement(ContactPage));
    expect(contact).toContain('href="mailto:acadyra.support@gmail.com"');
    expect(contact).toContain("Sending an email does not automatically delete or export any information");
  });
  it("keeps public not-found recovery destinations and a skip target", () => {
    const html = renderToStaticMarkup(createElement(NotFound));
    expect(html).toContain("404");
    expect(html).toContain('id="public-main" tabindex="-1"');
    for (const path of ["/", "/app", "/help"]) expect(html).toContain('href="' + path + '"');
  });
});

describe("public route prefetch policy", () => {
  it("keeps the primary CTA shell-prefetched and avoids secondary private route fan-out", () => {
    const landing = readFileSync(new URL("../../app/page.tsx", import.meta.url), "utf8");
    const header = readFileSync(new URL("./site-header.tsx", import.meta.url), "utf8");
    const footer = readFileSync(new URL("./site-footer.tsx", import.meta.url), "utf8");
    const help = readFileSync(new URL("../../app/help/page.tsx", import.meta.url), "utf8");
    expect(landing).toContain('href="/app" prefetch={null}');
    expect(header).toContain('href="/app" prefetch={null}');
    expect(footer).toContain('prefetch={href === "/app" ? false : null}');
    expect(help.match(/href="\/app(?:\/[a-z]+)?" prefetch=\{false\}/g)).toHaveLength(7);
  });
});

describe("single-screen landing scope", () => {
  it("opts only the landing page into viewport-sized presentation", () => {
    expect(renderToStaticMarkup(createElement(Home))).toContain('data-landing="single-screen"');
    for (const Page of [HelpPage, ContactPage, PrivacyPage, TermsPage, NotFound]) {
      expect(renderToStaticMarkup(createElement(Page))).not.toContain("data-landing");
    }
    const css = readFileSync(new URL("./public.module.css", import.meta.url), "utf8");
    const landing = css.slice(css.indexOf("/* Single-screen landing:"));
    expect(landing).toContain("min-height: 100dvh");
    expect(landing).toContain("min-height: min(100dvh, var(--landing-visible-height, 100dvh))");
    expect(landing).toContain("min-height: 100svh");
    expect(landing).not.toMatch(/display-mode:\s*(standalone|fullscreen)/);
    expect(landing).toContain("touch-action: pan-x pan-y");
    expect(landing).toContain("overscroll-behavior-x: none");
    expect(landing).toContain("overscroll-behavior-y: auto");
    expect(landing).not.toMatch(/overscroll-behavior(?:-y)?:\s*(none|contain)\s*;/);
    const page = readFileSync(new URL("../../app/page.tsx", import.meta.url), "utf8");
    expect(page).toContain('viewportFit: "cover"');
    expect(page).toContain('initialScale: 1');
    expect(page).toContain("maximumScale: 1");
    expect(page).toContain("userScalable: false");
    const root = readFileSync(new URL("../../app/layout.tsx", import.meta.url), "utf8");
    expect(root).toContain("initialScale: 1");
    expect(root).toContain("maximumScale: 1");
    expect(root).toContain("userScalable: false");
    const sync = readFileSync(new URL("./landing-viewport.tsx", import.meta.url), "utf8");
    expect(sync).toContain("Math.abs(visual.scale - 1) > .01");
    expect(sync).toContain('visual?.removeEventListener("resize", schedule)');
    expect(sync).toContain('shell.style.removeProperty("--landing-visible-height")');
    expect(sync).toContain('if (pathname !== "/") return');
    expect(sync).toContain('root.dataset.landingActive = "true"');
    expect(sync).toContain('delete root.dataset.landingActive');
    expect(landing).toContain('html[data-landing-active="true"]');
    expect(landing).not.toContain(':global(html):has(.landingShell)');
    expect(landing).toContain("background: var(--ux-canvas);");
    expect(landing).toContain("color: var(--ux-text);");
    expect(landing).toContain("color: var(--ux-accent);");
    expect(landing).not.toMatch(/--ux-(?:canvas|surface|raised|text|muted|rule|accent|focus)[\w-]*\s*:/);
    expect(landing).not.toContain("color-scheme: dark");
    expect(landing).toContain("env(safe-area-inset-bottom");
    expect(landing).toContain("border-radius: 9px");
    expect(landing).not.toMatch(/(?:linear|radial|conic)-gradient\(/);
    expect(landing).not.toContain(".landingFooterLabel { display: none; }");
    expect(landing).toContain("grid-template-columns: minmax(0, 1fr)");
    expect(landing).not.toMatch(/overflow\s*:\s*(hidden|clip)/);
    expect(landing).not.toMatch(/position\s*:\s*fixed/);
  });
});

describe("REL-02 homepage data-use disclosure", () => {
  it("renders the public application purpose and Google identity explanation before the single CTA", () => {
    const html = renderToStaticMarkup(createElement(Home));
    const disclosure = html.match(/<p[^>]*data-landing-disclosure[^>]*>([^<]+)<\/p>/);
    expect(disclosure?.[1]).toBe("Continue with Google. Sign-in uses your email and basic profile to identify your account.");
    expect(html.indexOf("data-landing-disclosure")).toBeLessThan(html.indexOf('href="/app"'));
    expect(html.match(/href="\/app"/g)).toHaveLength(1);
    expect(html).toContain('href="/privacy"');
    expect(html).not.toContain('aria-label="Reload page"');
  });
});
