import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { InsightsTarget } from "./insights-target";

describe("attendance Insights fragment target", () => {
  it("always renders a labelled, focusable section around empty content", () => {
    const html = renderToStaticMarkup(
      createElement(
        InsightsTarget,
        null,
        createElement("p", null, "No active subjects are available for attendance insights."),
      ),
    );

    expect(html).toContain('id="insights"');
    expect(html).toContain('tabindex="-1"');
    expect(html).toContain('aria-labelledby="insights-heading"');
    expect(html).toContain('id="insights-heading"');
    expect(html).toContain("No active subjects are available for attendance insights.");
  });
});
