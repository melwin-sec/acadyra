"use client";
import { useFormStatus } from "react-dom";

export function SettingsSubmitButton() {
  const { pending } = useFormStatus();
  return <button type="submit" className="settings-primary" aria-label="Save attendance preference" disabled={pending} aria-busy={pending || undefined}>
    <span aria-live="polite" aria-atomic="true">{pending ? "Saving…" : "Save"}</span>
  </button>;
}
