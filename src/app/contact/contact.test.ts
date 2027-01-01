import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import ContactPage from "./page";

const html = renderToStaticMarkup(createElement(ContactPage));
const styles = readFileSync(new URL("./contact.module.css", import.meta.url), "utf8");

describe("PUB-04 contact and support", () => {
  it("preserves public navigation and existing section anchors", () => {
    expect(html).toContain('data-info-page="contact"');
    expect(html.match(/<h1\b/g)).toHaveLength(1);
    const ids = [...html.matchAll(/<h2 id="([^"]+)" tabindex="-1">/g)].map(match => match[1]);
    expect(ids).toHaveLength(7);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(html).toContain('href="#' + id + '"');
    for (const id of ["email-support", "choose-the-right-support-request", "how-we-can-help", "what-to-include-in-a-bug-report", "privacy-and-account-requests", "before-contacting-us"]) expect(ids).toContain(id);
    for (const href of ["/privacy", "/terms", "/help"]) expect(html).toContain('href="' + href + '"');
  });

  it("uses only fixed subjects and the existing support mailbox without automatic submission or private data", () => {
    const links = [...html.matchAll(/href="(mailto:[^"]+)"/g)].map(match => match[1]);
    const base = "mailto:acadyra.support@gmail.com";
    expect(links).toEqual([base, ...["Sign-in issue", "Attendance discrepancy", "Technical or accessibility issue", "Privacy request", "Security concern", "Feedback"].map(subject => base + "?subject=" + encodeURIComponent(subject))]);
    expect(html).toContain("No support ticket or message is submitted through this website.");
    expect(html).toContain("No student records or account information are automatically included.");
    expect(html).not.toContain("<form");
  });

  it("preserves privacy limitations and safe reporting guidance", () => {
    for (const text of ["Self-service account deletion is disabled", "Sending an email does not automatically delete or export any information", "Requests are reviewed manually", "Never send passwords, session tokens, verification codes", "Redact personal information", "Do not send authentication credentials", "Report vulnerabilities responsibly", "Follow up on unresolved grievances"]) expect(html).toContain(text);
    expect(html).toContain("If no email application opens");
  });

  it("uses scoped responsive topic cards and accessible native links", () => {
    expect(html.match(/<h3\b/g)).toHaveLength(6);
    expect(styles).toContain("grid-template-columns: minmax(0, 1fr)");
    expect(styles).toContain("repeat(2, minmax(0, 1fr))");
    expect(styles).toContain("min-height: 44px");
    expect(styles).toContain(":focus-visible");
    expect(styles).toContain("forced-colors: active");
    expect(styles).not.toMatch(/position:\s*(fixed|sticky)|overflow:\s*(hidden|clip)|touch-action:|overscroll-behavior:/);
  });
});
