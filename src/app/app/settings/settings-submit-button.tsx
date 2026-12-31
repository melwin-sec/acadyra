"use client";
import { useFormStatus } from "react-dom";

export function SettingsSubmitButton() {
  const { pending } = useFormStatus();
  return <button type="submit" className="settings-primary" disabled={pending} aria-busy={pending || undefined}>
    <span aria-live="polite" aria-atomic="true">{pending ? "Saving attendance preference…" : "Save attendance preference"}</span>
  </button>;
}
