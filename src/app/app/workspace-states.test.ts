import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { WorkspaceLoading } from "./workspace-loading";
import FoundationError from "./error";
import NotFound from "../not-found";

describe("workspace recovery presentation", () => {
  it("renders one focusable main and a single truthful loading announcement", () => {
    const html = renderToStaticMarkup(createElement(WorkspaceLoading, { message: "Loading attendance…" }));
    expect(html.match(/<main/g)).toHaveLength(1);
    expect(html).toContain('id="foundation-main"');
    expect(html).toContain('tabindex="-1"');
    expect(html.match(/role="status"/g)).toHaveLength(1);
    expect(html).toContain("Loading attendance…");
    expect(html).toContain('role="status" class="ux-state-loading-label"');
    expect(html).not.toContain("<progress");
    expect(html).toContain('class="workspace-placeholder" aria-hidden="true"');
    expect(html).toContain("workspace-placeholder-panel");
  });
  it("keeps retry non-submitting and does not reveal internal error text", () => {
    const html = renderToStaticMarkup(createElement(FoundationError, { error: new Error("private detail"), reset: () => {} }));
    expect(html).toContain('type="button"');
    expect(html).toContain("Try loading again");
    expect(html).toContain("check saved records before attempting it again");
    expect(html).toContain('href="/app"');
    expect(html.match(/role="alert"/g)).toHaveLength(1);
    expect(html).not.toContain("private detail");
    expect(html).not.toContain("<form");
  });
  it("provides a branded not-found main and real navigation", () => {
    const html = renderToStaticMarkup(createElement(NotFound));
    expect(html.match(/<main/g)).toHaveLength(1);
    expect(html).toContain('id="public-main"');
    expect(html).toContain('href="#public-main"');
    expect(html).toContain("404");
    expect(html).toContain('href="/"');
    expect(html).toContain('href="/app"');
  });
  it("keeps loading surfaces static and scoped", () => {
    const css = readFileSync(new URL("../globals.css", import.meta.url), "utf8").split("/* UXP-11:")[1];
    expect(css).toContain("overflow-wrap: anywhere");
    expect(css).toContain("min-height: 48px");
    expect(css).toContain("forced-colors: active");
    expect(css).not.toMatch(/animation:|@keyframes/);
  });
});

describe("UXV3-11 visible system feedback", () => {
  it("shows loading text without exposing placeholder content or inventing progress", () => {
    const html = renderToStaticMarkup(createElement(WorkspaceLoading, { message: "Loading your workspace…" }));
    expect(html).toContain('data-system-state="loading"');
    expect(html).toContain('role="status" class="ux-state-loading-label"');
    expect(html.match(/Loading your workspace…/g)).toHaveLength(1);
    expect(html).toContain('class="workspace-placeholder" aria-hidden="true"');
    expect(html).not.toContain("<progress");
  });

  it("keeps error and missing-route recovery distinct without adding submit or reload actions", () => {
    const error = renderToStaticMarkup(createElement(FoundationError, { error: new Error("internal detail"), reset: () => {} }));
    const missing = renderToStaticMarkup(createElement(NotFound));
    expect(error).toContain('data-system-state="error"');
    expect(error).toContain('type="button"');
    expect(error).not.toContain("internal detail");
    expect(error).not.toContain("<form");
    expect(missing).toContain('data-system-state="not-found"');
    expect(missing).toContain('href="/help"');
  });

  it("keeps recovery appearance opt-in, motion-free and safe-area aware", () => {
    const refinement = readFileSync(new URL("../globals.css", import.meta.url), "utf8").split("/* UXV3-11:")[1];
    expect(refinement).toContain(".ux-state-shell[data-system-state]");
    expect(refinement).toContain("var(--ux-pending)");
    expect(refinement).toContain("var(--ux-danger)");
    expect(refinement).toContain("env(safe-area-inset-left, 0px)");
    expect(refinement).toContain("env(safe-area-inset-right, 0px)");
    expect(refinement).toContain("min-height: 48px");
    expect(refinement).toContain("outline-color: Highlight");
    expect(refinement).not.toMatch(/animation:|@keyframes|touch-action|overscroll-behavior|position\s*:\s*(fixed|sticky)|overflow\s*:\s*(hidden|clip)/);
  });
});
