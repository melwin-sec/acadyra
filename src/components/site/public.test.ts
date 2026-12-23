import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import Home from "../../app/page";
import { PublicInfo } from "./public-info";
import { SiteFooter } from "./site-footer";

describe("public navigation contracts", () => {
  it("retains entry links, feature copy and a focusable skip destination", () => {
    const html = renderToStaticMarkup(createElement(Home));
    expect(html).toContain('href="#public-main"');
    expect(html).toMatch(/id="public-main" tabindex="-1"/);
    expect(html.match(/href="\/app"/g)).toHaveLength(2);
    expect(html.match(/>Get started /g)).toHaveLength(1);
    for (const text of ["Stay on track.", "Study smarter.", "Beyond the Classroom.", "Only recorded classes count toward attendance.", "Workspace preview", "Attendance", "Timetable", "Subjects", "Insights"]) {
      expect(html).toContain(text);
    }
    expect(html).not.toContain("Explore the Help Center");
    expect(html).not.toContain("Your academic workspace");
    expect(html).not.toContain("Open ACADYRA");
  });
  it("keeps the visible tagline outside the named home link", () => {
    const html = renderToStaticMarkup(createElement(PublicInfo, {title:"Help",intro:"Introduction"}, "Body"));
    const link = html.match(/<a[^>]*aria-label="ACADYRA home"[^>]*>(.*?)<\/a>/)?.[1];
    expect(link).toContain('alt="ACADYRA"');
    expect(link).not.toContain("Beyond the Classroom.");
    expect(html).toContain('id="public-main" tabindex="-1"');
    expect(html).toContain("Introduction");
  });
  it("preserves all footer destinations and legal attribution", () => {
    const html = renderToStaticMarkup(createElement(SiteFooter));
    for (const href of ["/","/app","/help","/contact","/privacy","/terms"]) expect(html).toContain(`href="${href}"`);
    expect(html).toContain("© 2026 ACADYRA. An independent BitGL product. Not affiliated with or endorsed by KTU.");
  });
});
