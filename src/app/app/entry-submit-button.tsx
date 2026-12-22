"use client";

import { useFormStatus } from "react-dom";
import { Button, type ButtonVariant } from "@/components/ui/button";

interface EntrySubmitButtonProps {
  children: string;
  pendingLabel: string;
  className?: string;
  variant: ButtonVariant;
}

export function EntrySubmitButton({
  children,
  pendingLabel,
  className,
  variant,
}: EntrySubmitButtonProps) {
  const { pending } = useFormStatus();

  return (
    <Button
      type="submit"
      variant={variant}
      className={className}
      disabled={pending}
      aria-busy={pending || undefined}
    >
      <span aria-live="polite" aria-atomic="true">
        {pending ? pendingLabel : children}
      </span>
    </Button>
  );
}
