import { useId } from "react";

export interface ProgressProps {
  label: string;
  value: number | null;
  max: number | null;
  variant?: "bar" | "ring";
  unavailableText?: string;
}

/** Display an existing quantity and its scale. No grading, rounding or target logic. */
export function Progress({
  label,
  value,
  max,
  variant = "bar",
  unavailableText = "Unavailable",
}: ProgressProps) {
  const fractionId = useId();
  if (
    value === null ||
    max === null ||
    !Number.isFinite(value) ||
    !Number.isFinite(max) ||
    value < 0 ||
    max <= 0 ||
    value > max ||
    max > Number.MAX_SAFE_INTEGER
  ) {
    return <p className="ux-description">{label} — {unavailableText.trim() || "Unavailable"}</p>;
  }

  const fraction = `${value} / ${max}`;
  const ring = variant === "ring";
  return (
    <div className={`ux-progress ux-progress-${variant}`}>
      <div className="ux-progress-caption" aria-hidden="true">
        <span className="ux-label">{label}</span>
        <span id={fractionId} className="ux-unit">{fraction}</span>
      </div>
      <progress
        className={ring ? "sr-only" : "ux-track"}
        aria-label={label}
        aria-describedby={fractionId}
        value={value}
        max={max}
      />
      {ring && (
        <svg viewBox="0 0 80 80" width="80" height="80" aria-hidden="true" focusable="false">
          <circle cx="40" cy="40" r="35" />
          <circle
            cx="40"
            cy="40"
            r="35"
            pathLength="1"
            strokeDasharray="1"
            strokeDashoffset={1 - value / max}
            transform="rotate(-90 40 40)"
          />
        </svg>
      )}
    </div>
  );
}

interface StatisticProps {
  label: string;
  /** Use the existing formatter's string to retain precision and localized text. */
  value: string | number | null;
  unit?: string;
}

export function Statistic({ label, value, unit }: StatisticProps) {
  const known = typeof value === "string"
    ? value.trim().length > 0
    : value !== null && Number.isFinite(value) && Math.abs(value) <= Number.MAX_SAFE_INTEGER;
  return (
    <dl className="ux-statistic">
      <dt className="ux-description">{label}</dt>
      <dd className="ux-stat">
        {known ? value : "Unavailable"}
        {known && unit && <span className="ux-unit"> {unit}</span>}
      </dd>
    </dl>
  );
}
