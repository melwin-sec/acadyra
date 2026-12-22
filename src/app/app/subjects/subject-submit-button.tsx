"use client";

import { useFormStatus } from "react-dom";

export function SubjectSubmitButton({ children, pendingLabel, className }: {
  children: string;
  pendingLabel: string;
  className: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending} aria-busy={pending || undefined}>
      <span aria-live="polite" aria-atomic="true">{pending ? pendingLabel : children}</span>
    </button>
  );
}
