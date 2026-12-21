import { createElement } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Badge } from "./badge";
import { Button } from "./button";
import { Card, CardContent, CardFooter, CardHeader } from "./card";
import { Progress, Statistic } from "./progress";
import { StatusMessage } from "./status-message";

describe("opt-in presentation", () => {
  it("keeps legacy defaults, card slots, and native button attributes", () => {
    const markup = render(createElement(Card, null,
      createElement(CardHeader, null, "Heading"),
      createElement(CardContent, null,
        createElement(Badge, null, "Draft"),
      ),
      createElement(CardFooter, null,
        createElement(Button, { name: "edit", className: "custom" }, "Edit"),
      ),
    ));

    expect(markup).not.toContain("ux-");
    for (const expected of [
      "bg-surface", "border-b", "p-5 sm:p-6", "border-t", "bg-surface-muted",
      'type="button"', "bg-brand-navy", 'name="edit"', "custom", ">Edit</button>",
      'data-card-slot="header"', 'data-card-slot="content"', 'data-card-slot="footer"',
    ]) expect(markup).toContain(expected);
  });

  it.each([
    ["primary", "bg-brand-navy"],
    ["secondary", "bg-surface-muted"],
    ["outline", "bg-surface"],
  ] as const)("preserves the legacy %s button variant", (variant, expectedClass) => {
    const markup = render(createElement(Button, { variant, type: "submit", disabled: true }, "Send"));
    expect(markup).toContain(expectedClass);
    expect(markup).toContain('type="submit"');
    expect(markup).toContain('disabled=""');
    expect(markup).not.toContain("ux-button");
  });

  it.each(["premium-primary", "premium-secondary", "premium-outline", "premium-danger"] as const)(
    "keeps %s caller-controlled and native",
    (variant) => {
      const markup = render(createElement(
        Button,
        { variant, type: "submit", disabled: true, "aria-busy": true, name: "intent", value: "save" },
        "Saving",
      ));
      for (const expected of [
        `ux-${variant}`, 'type="submit"', 'disabled=""', 'aria-busy="true"',
        'name="intent"', 'value="save"', "Saving",
      ]) expect(markup).toContain(expected);
    },
  );

  it.each(["standard", "raised", "highlighted", "metric", "advisory"] as const)(
    "opts into the %s card surface without extra wrappers",
    (surface) => {
      const markup = render(createElement(Card, { surface, className: "custom", "aria-label": "Summary" }, "Content"));
      expect(markup).toContain(`ux-card-${surface} custom`);
      expect(markup).toContain('aria-label="Summary"');
      expect(markup.match(/<div/g)).toHaveLength(1);
    },
  );

  it.each(["neutral", "success", "warning", "danger", "info"] as const)(
    "preserves the %s badge label and status semantics",
    (variant) => {
      const markup = render(createElement(Badge, { premium: true, variant, role: "status" }, variant));
      expect(markup).toContain(`ux-badge-${variant}`);
      expect(markup).toContain('role="status"');
      expect(markup).toContain(`>${variant}</span>`);
      expect(render(createElement(Badge, { variant }, variant))).not.toContain("ux-badge");
    },
  );

  it("announces loading and error messages while leaving empty content passive", () => {
    const loading = render(createElement(StatusMessage, { variant: "loading" }, "Loading records"));
    const empty = render(createElement(StatusMessage, { variant: "empty" }, "No records yet"));
    const error = render(createElement(StatusMessage, { variant: "error" }, "Could not load records"));
    const success = render(createElement(StatusMessage, { variant: "success" }, "Changes saved"));

    expect(loading).toContain('role="status"');
    expect(loading).toContain('aria-busy="true"');
    expect(empty).not.toContain("role=");
    expect(empty).toContain("No records yet");
    expect(error).toContain('role="alert"');
    expect(success).toContain('role="status"');
  });
});

describe("supplied values", () => {
  it.each([0, 75, 100])("displays %i without assigning academic status", (value) => {
    for (const variant of ["bar", "ring"] as const) {
      const markup = render(createElement(Progress, { variant, label: "Reviewed", value, max: 100 }));
      expect(markup).toContain('aria-label="Reviewed"');
      expect(markup).toContain(`${value} / 100`);
      expect(markup).toContain(`value="${value}"`);
      expect(markup.match(/<progress/g)).toHaveLength(1);
      expect(markup.includes("<svg")).toBe(variant === "ring");
      expect(markup).not.toMatch(/success|warning|danger/);
    }
  });

  it.each([
    [0, 0], [null, 1], [1, null], [2, 1], [-1, 10], [1, -2],
    [NaN, 4], [1, Infinity], [Infinity, Infinity],
  ])("withholds progress for %s of %s", (value, max) => {
    const markup = render(createElement(Progress, { label: "Entries", value, max, variant: "ring" }));
    expect(markup).toContain("Entries — Unavailable");
    expect(markup).not.toMatch(/<progress|<svg|NaN|Infinity/);
  });

  it("preserves supplied statistic precision and marks unknown values", () => {
    expect(render(createElement(Statistic, { label: "Rate", value: "75.00", unit: "%" })))
      .toContain("75.00");
    expect(render(createElement(Statistic, { label: "Items", value: 0 }))).toContain(">0</dd>");
    expect(render(createElement(Statistic, { label: "Rate", value: null, unit: "%" })))
      .toContain("Unavailable");
  });
});
