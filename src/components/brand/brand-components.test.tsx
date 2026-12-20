import { describe, expect, it } from "vitest";
import { BrandLogo } from "./brand-logo";
import { renderToStaticMarkup } from "react-dom/server";
import { BrandSymbol } from "./brand-symbol";

describe("brand components", () => {
  it("selects explicit logo variants and preserves accessible labels", () => {
    expect(BrandLogo({ variant: "inverse", alt: "ACADYRA" }).props.children.props.src).toBe("/brand/logo-inverse.svg");
    expect(BrandSymbol({ variant: "primary", alt: "" }).props.children.props["aria-hidden"]).toBe(true);
  });
  it("reserves intrinsic dimensions and supports explicit overrides", () => {
    expect(renderToStaticMarkup(<BrandLogo />)).toContain('width="194"');
    expect(renderToStaticMarkup(<BrandSymbol />)).toContain('height="32"');
    expect(renderToStaticMarkup(<BrandLogo width={146} height={30} />)).toContain('height="30"');
  });
  it("renders system fallback and explicit variant classes", () => {
    expect(renderToStaticMarkup(<BrandLogo />)).toContain("prefers-color-scheme: dark");
    expect(renderToStaticMarkup(<BrandSymbol variant="inverse" />)).toContain("brand-symbol-inverse");
    expect(renderToStaticMarkup(<BrandLogo variant="primary" />)).not.toContain("<source");
    expect(renderToStaticMarkup(<BrandSymbol alt="" />)).toContain('aria-hidden="true"');
  });
});
