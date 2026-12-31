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

describe("minimal hosted Google entry", () => {
  it("keeps exactly one provider action with a decorative Google icon and a readable name", () => {
    const props: Parameters<typeof EntrySubmitButton>[0] = {
      children: "Continue with Google",
      pendingLabel: "Connecting to Google…",
      variant: "premium-secondary",
      googleIcon: true,
    };
    const markup = renderToStaticMarkup(
      createElement(EntrySubmitButton, props),
    );
    expect(markup.match(/<button/g)).toHaveLength(1);
    expect(markup).toContain("Continue with Google");
    expect(markup).toContain('aria-hidden="true"');
    expect(markup).toContain("#4285F4");
    const page = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");
    const google = page.split("const googleEntry =")[1].split("if (googleOnlyEntry) {")[0];
    expect(google).toContain("action={previewGoogleSignIn}");
    expect(google).toContain('role="alert"');
    expect(google).not.toMatch(/Account access|New accounts are subject|entry-panel-title|Use the same Google account/);
    expect(page).toContain('googleOnlyEntry ? <h1 className="entry-google-title">Sign in to Acadyra</h1>');
  });
  it("keeps four accessible icon-only entry footer destinations and no entry divider", () => {
    const layout = readFileSync(new URL("./layout.tsx", import.meta.url), "utf8");
    const footer = layout.split('aria-label="Footer navigation"')[1].split("</nav>")[0];
    for (const [href, label] of [["/privacy","Privacy Policy"],["/terms","Terms of Service"],["/help","Help Center"],["/contact","Contact and Support"]]) {
      expect(footer).toContain('href="'+href+'" aria-label="'+label+'" title="'+label+'"><EntryFooterIcon href="'+href+'" /></Link>');
    }
    const shell = readFileSync(new URL("./workspace.css", import.meta.url), "utf8").split("/* Minimal entry shell:")[1];
    expect(shell).toContain("border-top: 0");
    expect(shell).toContain("min-width: 44px");
    expect(shell).toContain("outline-color: Highlight");
    expect(shell).not.toMatch(/touch-action|overscroll-behavior|position:\s*(fixed|sticky)/);
  });
});

describe("Google entry mobile viewport and landing navigation", () => {
  it("uses the same dynamic viewport minimum for the document and entry shell without clipping content", () => {
    const shell = readFileSync(new URL("./workspace.css", import.meta.url), "utf8").split("/* Minimal entry shell:")[1];
    expect(shell).toMatch(/html:has\(\.foundation-workspace > \.entry-main-google\),\s*body:has\(\.foundation-workspace > \.entry-main-google\)\s*\{\s*min-height: 100vh;\s*min-height: 100dvh;/);
    expect(shell).toMatch(/\.foundation-workspace:has\(\.entry-main-google\)\s*\{[^}]*min-height: 100dvh;[^}]*box-sizing: border-box;/);
    expect(shell).toContain("padding-block: calc(3.5rem + env(safe-area-inset-top, 0px))");
    expect(shell).toContain("flex-shrink: 0");
    expect(shell).toContain("padding-block-end: .75rem");
    expect(shell).not.toMatch(/overflow(?:-[xy])?:\s*(hidden|clip)|touch-action:|overscroll-behavior:|position:\s*fixed/);
  });

  it("provides an accessible top-left link to the landing page only in Google entry", () => {
    const page = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");
    expect(page).toContain('{googleOnlyEntry && <Link href="/" className="entry-back-link" aria-label="Back to landing page" title="Back to landing page">');
    expect(page).toContain("let googleOnlyEntry = !user && !emailEnabled;");
    const back = styles.split("/* Google entry back control:")[1];
    expect(back).toContain("position: absolute");
    expect(back).toContain("env(safe-area-inset-top, 0px)");
    expect(back).toContain("env(safe-area-inset-left, 0px)");
    expect(back).toContain("min-width: 44px");
    expect(back).toContain("min-height: 44px");
    expect(back).toContain("outline-color: Highlight");
    expect(back).not.toMatch(/touch-action:|overscroll-behavior:|position:\s*fixed/);
  });
});

describe("minimal student setup", () => {
  it("renders a compact heading only for signed-in setup, retaining environment safeguards", () => {
    const page = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");
    expect(page).toContain('const studentSetup = Boolean(user) && !googleOnlyEntry && !studentDashboardActive && !(emailEnabled && query.mode === "password");');
    expect(page).toContain('studentSetup ? `entry-main entry-main-setup${academicSetup ? " entry-main-academic" : ""}` : "entry-main"');
    expect(page).toContain('studentSetup ? <h1 className="entry-setup-title">Complete your setup</h1> : <EntryIntro');
    expect(page).toContain('google: "Signed in with Google"');
    expect(page).toContain('studentSetup && (config?.mode === "hosted-dev" || config?.mode === "local")');
    expect(page).toContain("entry-setup-notice");
  });

  it("retains profile, semester and subject controls, truthful progress and back navigation", () => {
    const page = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");
    expect(page).toContain('<form action={previewSaveProfile}');
    expect(page).toContain('<OnboardingProgress stage="profile" />');
    expect(page).toContain('name="name" autoComplete="name" minLength={2} maxLength={100} required');
    expect(page).toContain('<OnboardingProgress stage="academic" />');
    expect(page).toContain('action={previewPath} method="get" className="entry-semester-form" aria-describedby="semester-change-warning"');
    expect(page).toContain("Only verified semesters are listed. Loading subjects clears unsaved choices; confirm to save.");
    expect(page).toContain('<details className="entry-required-subjects">');
    expect(page).toContain("plan.fixed.map(row =>");
    expect(page).toContain('<form action={previewStartSemester}');
    expect(page).toContain('name="choice" aria-label={labels[group.slot] ?? group.slot} defaultValue="" required');
    expect(page).toContain("Confirm subjects and start semester");
    expect(page).toContain('{user && !studentSetup && !googleOnlyEntry && <form action={previewSignOut}');
    expect(page).toContain('<form action={previewRestartSetup} className="entry-setup-back-form">');
    expect(page).toContain('aria-label="Back to profile"');
    expect(page).toContain('readOnly={Boolean(profile.data)}');
    expect(page).toContain("Timetable setup is optional after confirmation.");
  });

  it("keeps the onboarding card centered, accessible and able to grow for long subject lists", () => {
    const setup = styles.split("/* Minimal student setup:")[1];
    expect(setup).toContain("width: min(100%, 38rem)");
    expect(setup).toContain("grid-template-columns: minmax(0, 1fr)");
    expect(setup).toContain('onboarding-progress [aria-current="step"]');
    expect(setup).toContain('onboarding-progress [data-step-state="saved"]');
    expect(setup).toContain("min-height: 44px");
    expect(setup).toContain("outline-color: Highlight");
    const shell = readFileSync(new URL("./workspace.css", import.meta.url), "utf8").split("/* Minimal student setup shell:")[1];
    expect(shell).toContain("body:has(.foundation-workspace > .entry-main-setup)");
    expect(shell).toContain("min-height: 100dvh");
    expect(shell).toContain("flex-shrink: 0");
    expect(shell).toContain("env(safe-area-inset-bottom, 0px)");
    expect(setup + shell).not.toMatch(/overflow(?:-[xy])?:\s*(hidden|clip)|touch-action:|overscroll-behavior:|position:\s*(fixed|sticky)/);
  });
});

describe("hosted onboarding continuity", () => {
  it("requires a fresh verified setup journey only for incomplete hosted students", () => {
    const page = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");
    expect(page).toContain('if (!emailEnabled && !profile.error && !active.error && !active.data)');
    expect(page).toContain('query.setup === "1" ? await currentSetupDeadline(client, user) : null');
    expect(page).toContain("googleOnlyEntry = setupExpiresAt === null");
    expect(page).toContain('<input type="hidden" name="setup" value="1"/>');
    expect(page).toContain('<SetupJourneyGuard expiresAt={setupExpiresAt}');
    expect(page).toContain('!active.data && query.step === "profile"');
    const callback = readFileSync(new URL("./callback/route.ts", import.meta.url), "utf8");
    expect(callback).toContain("?notice=google&setup=1");
    const navigation = readFileSync(new URL("./setup-navigation.tsx", import.meta.url), "utf8");
    expect(navigation).toContain('window.location.replace("/app")');
    expect(navigation).toContain('sessionStorage.getItem(key) !== marker');
    expect(navigation).toContain('url.searchParams.delete("notice")');
    expect(navigation).toContain('navigation?.type === "reload" || navigation?.type === "back_forward"');
    expect(navigation).toContain("if (event.persisted) restart()");
    expect(navigation).toContain("window.setTimeout(restart");
  });
});
