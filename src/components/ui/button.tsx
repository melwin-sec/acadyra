import type { ButtonHTMLAttributes } from "react";

export type ButtonVariant = "primary" | "secondary" | "outline";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "border border-transparent bg-brand-navy text-on-brand hover:bg-brand-indigo active:bg-brand-blue",
  secondary:
    "border border-transparent bg-surface-muted text-brand-navy hover:bg-border active:bg-brand-navy active:text-on-brand",
  outline:
    "border border-border bg-surface text-brand-navy hover:bg-surface-muted active:bg-border",
};

export function Button({
  className,
  disabled,
  type = "button",
  variant = "primary",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={`inline-flex min-h-10 items-center justify-center rounded-[var(--radius-button)] px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 ${variantClasses[variant]} ${
        className ?? ""
      }`.trim()}
      {...props}
    />
  );
}
