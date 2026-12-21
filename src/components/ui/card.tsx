import type { HTMLAttributes } from "react";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  surface?: "standard" | "raised" | "highlighted" | "metric" | "advisory";
}

export function Card({
  className,
  surface,
  ...props
}: CardProps) {
  const classes = surface
    ? `ux-card ux-card-${surface}`
    : "w-full rounded-[var(--radius-card)] border border-border bg-surface";
  return (
    <div
      className={`${classes} ${className ?? ""}`.trim()}
      {...props}
    />
  );
}

export function CardHeader({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-card-slot="header"
      className={`border-b border-border p-5 sm:p-6 ${className ?? ""}`.trim()}
      {...props}
    />
  );
}

export function CardContent({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-card-slot="content"
      className={`p-5 sm:p-6 ${className ?? ""}`.trim()}
      {...props}
    />
  );
}

export function CardFooter({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-card-slot="footer"
      className={`border-t border-border p-5 sm:p-6 ${className ?? ""}`.trim()}
      {...props}
    />
  );
}
