import { BrandLogo } from "./brand-logo";
import { BrandSymbol } from "./brand-symbol";

export interface AcadyraLogoProps {
  className?: string;
  variant?: "full" | "compact";
  showTagline?: boolean;
}

export function AcadyraLogo({ className, variant = "full", showTagline = false }: AcadyraLogoProps) {
  return (
    <div className={`inline-flex min-w-0 max-w-full flex-col ${className ?? ""}`.trim()}>
      {variant === "compact" ? <BrandSymbol /> : <BrandLogo />}
      {showTagline ? <span className="mt-1 text-xs leading-snug text-muted">Beyond the Classroom.</span> : null}
    </div>
  );
}
