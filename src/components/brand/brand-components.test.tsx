import { describe, expect, it } from "vitest";
import { BrandLogo } from "./brand-logo";
import { BrandSymbol } from "./brand-symbol";

describe("brand components", () => {
  it("selects explicit logo variants and preserves accessible labels", () => {
    expect(BrandLogo({ variant: "inverse", alt: "ACADYRA" }).props.children.props.src).toBe("/brand/logo-inverse.svg");
    expect(BrandSymbol({ variant: "primary", alt: "" }).props.children.props["aria-hidden"]).toBe(true);
  });
});
