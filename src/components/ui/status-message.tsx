import type { HTMLAttributes } from "react";

export type StatusMessageVariant = "loading" | "empty" | "error" | "success";

export interface StatusMessageProps extends HTMLAttributes<HTMLDivElement> {
  variant: StatusMessageVariant;
}

export function StatusMessage({
  className,
  variant,
  ...props
}: StatusMessageProps) {
  const semantics = variant === "error"
    ? { role: "alert" as const }
    : variant === "loading" || variant === "success"
      ? { role: "status" as const }
      : {};

  return (
    <div
      className={`ux-message ux-message-${variant} ${className ?? ""}`.trim()}
      aria-busy={variant === "loading" ? true : undefined}
      {...semantics}
      {...props}
    />
  );
}
