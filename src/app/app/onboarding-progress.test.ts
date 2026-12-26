import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { OnboardingProgress } from "./onboarding-progress";

it("shows the profile as current without claiming a saved profile", () => {
  const html = renderToStaticMarkup(createElement(OnboardingProgress, { stage: "profile" }));
  expect(html).toContain('aria-current="step">1. Profile');
  expect(html).not.toContain("saved");
});

it("resumes at academic setup with only the persisted profile marked saved", () => {
  const html = renderToStaticMarkup(createElement(OnboardingProgress, { stage: "academic" }));
  expect(html).toContain("saved");
  expect(html).toContain('aria-current="step">2. Academic setup');
  expect(html.match(/aria-current/g)).toHaveLength(1);
});

it("distinguishes current, upcoming and persisted steps without claiming completion early", () => {
  const profile = renderToStaticMarkup(createElement(OnboardingProgress, { stage: "profile" }));
  const academic = renderToStaticMarkup(createElement(OnboardingProgress, { stage: "academic" }));
  expect(profile).toContain('data-step-state="current" aria-current="step">1. Profile');
  expect(profile).toContain('data-step-state="upcoming">2. Academic setup');
  expect(profile).not.toContain('data-step-state="saved"');
  expect(academic).toContain('data-step-state="saved">1. Profile');
  expect(academic).toContain('data-step-state="current" aria-current="step">2. Academic setup');
});
