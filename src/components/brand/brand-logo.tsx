import type { ImgHTMLAttributes } from "react";

type BrandVariant = "auto" | "primary" | "inverse";

export interface BrandLogoProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, "alt" | "src"> {
  variant?: BrandVariant;
  alt?: string;
}

const sources = {
  primary: "/brand/logo-primary.svg",
  inverse: "/brand/logo-inverse.svg",
} as const;

/** The approved horizontal ACADYRA mark. Use alt="" when it is decorative. */
export function BrandLogo({ variant = "auto", alt = "ACADYRA", className, width = 194, height = 40, ...props }: BrandLogoProps) {
  return (
    <picture className={`brand-asset brand-logo brand-logo-${variant} ${className ?? ""}`.trim()}>
      {variant === "auto" ? <source media="(prefers-color-scheme: dark)" srcSet={sources.inverse} /> : null}
      <img src={variant === "inverse" ? sources.inverse : sources.primary} width={width} height={height} alt={alt} aria-hidden={alt ? undefined : true} {...props} />
    </picture>
  );
}
