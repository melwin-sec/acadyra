import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ProfileFacts } from "./profile-facts";

const base = { degree: "B.Tech", branch: "Computer Science and Engineering", college: null, admissionYear: null, semester: "Semester 1", unavailable: false };
describe("minimal profile academic facts", () => {
  it("shows verified academic facts and omits empty optional values", () => {
    const html = renderToStaticMarkup(createElement(ProfileFacts, base));
    expect(html).toContain("B.Tech");
    expect(html).toContain("Computer Science and Engineering");
    expect(html).toContain("Semester 1");
    expect(html).not.toContain(">College<");
    expect(html).not.toContain(">Admission year<");
    expect(html).not.toContain("Not provided");
  });
  it("shows populated college and admission year", () => {
    const html = renderToStaticMarkup(createElement(ProfileFacts, { ...base, college: "Example College", admissionYear: 2024 }));
    expect(html).toContain("Example College");
    expect(html).toContain("2024");
  });
  it("distinguishes unavailable academic data from unconfigured setup", () => {
    const empty = { ...base, degree: null, branch: null, semester: null };
    expect(renderToStaticMarkup(createElement(ProfileFacts, { ...empty, unavailable: true }))).toContain("Some academic information is unavailable.");
    expect(renderToStaticMarkup(createElement(ProfileFacts, empty))).toContain("Academic setup not configured.");
  });
});
