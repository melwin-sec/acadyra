"use client";

import { useFormStatus } from "react-dom";
import { Button, type ButtonVariant } from "@/components/ui/button";
import { GoogleSignInIcon } from "./entry-icons";

interface EntrySubmitButtonProps {
  children: string;
  pendingLabel: string;
  className?: string;
  variant: ButtonVariant;
  googleIcon?: boolean;
}

export function EntrySubmitButton({
  children,
  pendingLabel,
  className,
  variant,
  googleIcon = false,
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
      {googleIcon && <GoogleSignInIcon />}
      <span aria-live="polite" aria-atomic="true">
        {pending ? pendingLabel : children}
      </span>
    </Button>
  );
}
