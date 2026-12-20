import type { BrandLogoProps } from "./brand-logo";

export type BrandSymbolProps = Omit<BrandLogoProps, "src">;

/** The approved standalone ACADYRA symbol. Use alt="" when it is decorative. */
export function BrandSymbol({ variant = "auto", alt = "ACADYRA", className, ...props }: BrandSymbolProps) {
  const primary = "/brand/symbol-primary.svg";
  const inverse = "/brand/symbol-inverse.svg";
  return (
    <picture className={`brand-asset brand-symbol brand-symbol-${variant} ${className ?? ""}`.trim()}>
      {variant === "auto" ? <source media="(prefers-color-scheme: dark)" srcSet={inverse} /> : null}
      <img src={variant === "inverse" ? inverse : primary} alt={alt} aria-hidden={alt ? undefined : true} {...props} />
    </picture>
  );
}
