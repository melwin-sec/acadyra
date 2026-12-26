import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EntrySubmitButton } from "./entry-submit-button";
import { EntryIntro } from "./entry-presentation";

const styles = readFileSync(new URL("./entry.css", import.meta.url), "utf8");

describe("entry presentation", () => {
  it("renders a named submit control with the premium button treatment", () => {
    const props: Parameters<typeof EntrySubmitButton>[0] = {
      children: "Sign in",
      pendingLabel: "Signing in…",
      variant: "premium-primary",
    };
    const markup = renderToStaticMarkup(
      createElement(EntrySubmitButton, props),
    );

    expect(markup).toContain('type="submit"');
    expect(markup).toContain("ux-button");
    expect(markup).toContain("Sign in");
  });

  it("retains touch sizing, wrapping, and visible keyboard focus", () => {
    expect(styles).toMatch(/\.entry-field\s*\{[\s\S]*?min-height:\s*48px/);
    expect(styles).toContain("overflow-wrap: anywhere");
    expect(styles).toContain(".entry-panel :is(button, input, select, a):focus-visible");
    expect(styles).toContain("outline: 2px solid var(--ux-focus)");
  });

  it("uses a compact centered authentication presentation", () => {
    expect(styles).toContain("width: min(100%, 34rem)");
    expect(styles).toContain("margin-inline: auto");
    expect(styles).toContain(".entry-layout-auth .entry-intro");
  });

  it("separates authentication and onboarding copy", () => {
    const auth = renderToStaticMarkup(
      createElement(EntryIntro, { authenticated: false, environmentSummary: "Local test environment — synthetic accounts only." }),
    );
    const setup = renderToStaticMarkup(
      createElement(EntryIntro, { authenticated: true, environmentSummary: "Local test environment — synthetic accounts only." }),
    );

    expect(auth).toContain("Continue to ACADYRA");
    expect(auth).toContain("Sign in to manage attendance, timetable and subjects.");
    expect(auth).not.toContain("Complete your student setup");
    expect(setup).toContain("Complete your student setup");
    expect(setup).not.toContain("Sign in to manage attendance, timetable and subjects.");
    expect(auth + setup).not.toContain("entry-utility-links");
  });

  it("supports reduced motion and system forced-colour presentation", () => {
    expect(styles).toContain("@media (prefers-reduced-motion: reduce)");
    expect(styles).toContain("@media (forced-colors: active)");
    expect(styles).toContain("outline-color: Highlight");
    expect(styles).toContain("background: Canvas");
  });
});

describe("UXV3-04 entry-only refinement", () => {
  it("keeps sign-in and setup surfaces on canonical theme roles", () => {
    const refinement = styles.split("/* UXV3-04:")[1].split("@media (prefers-reduced-motion: reduce)")[0];
    expect(refinement).toContain("var(--ux-surface)");
    expect(refinement).toContain("var(--ux-focus)");
    expect(refinement).toContain("var(--ux-warning)");
    expect(refinement).toContain("min-height: 48px");
    expect(refinement).toContain("env(safe-area-inset-left, 0px)");
    expect(refinement).toContain("env(safe-area-inset-right, 0px)");
    expect(refinement).not.toMatch(/position:\s*(fixed|sticky)|overflow:\s*(hidden|clip)|touch-action:|overscroll-behavior:/);
  });

  it("keeps the Google provider control neutral and pending feedback readable", () => {
    expect(styles).toContain(".entry-main .entry-google.ux-button { --action-fill: var(--ux-surface); }");
    expect(styles).toContain(".entry-main .entry-google.ux-button:disabled { --action-fill: var(--ux-raised); }");
    expect(styles).toMatch(/\.entry-google:disabled\s*\{\s*opacity: 1;/);
    expect(styles).toContain(".entry-main .entry-feedback.ux-message");
  });
});
