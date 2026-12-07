import type { HTMLAttributes } from "react";

export type BadgeVariant = "neutral" | "success" | "warning" | "danger" | "info";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

const variantClasses: Record<BadgeVariant, string> = {
  neutral: "border-border bg-surface-muted text-foreground",
  success: "border-success/30 bg-success/10 text-brand-navy",
  warning: "border-warning/30 bg-warning/10 text-brand-navy",
  danger: "border-danger/30 bg-danger/10 text-brand-navy",
  info: "border-info/30 bg-info/10 text-brand-navy",
};

export function Badge({
  className,
  variant = "neutral",
  ...props
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium leading-5 ${variantClasses[variant]} ${
        className ?? ""
      }`.trim()}
      {...props}
    />
  );
}
