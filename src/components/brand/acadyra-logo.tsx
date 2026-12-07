export interface AcadyraLogoProps {
  className?: string;
  variant?: "full" | "compact";
  showTagline?: boolean;
}

export function AcadyraLogo({
  className,
  variant = "full",
  showTagline = false,
}: AcadyraLogoProps) {
  return (
    <div className={`inline-flex flex-col ${className ?? ""}`.trim()}>
      <span
        className={`font-bold leading-none text-brand-navy ${
          variant === "compact"
            ? "text-base tracking-[0.08em]"
            : "text-xl tracking-[0.12em]"
        }`}
      >
        ACADYRA
      </span>
      {showTagline ? (
        <span className="mt-1 text-xs leading-snug text-muted">
          Beyond the Classroom.
        </span>
      ) : null}
    </div>
  );
}
