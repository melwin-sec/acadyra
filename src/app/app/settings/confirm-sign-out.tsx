"use client";

import { previewSignOut } from "../actions";
import { useFormStatus } from "react-dom";

function SignOutButton() {
  const { pending } = useFormStatus();
  return <button type="submit" className="minimal-signout" disabled={pending} aria-busy={pending || undefined}>
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 4H4v16h6m4-4 4-4-4-4m-6 4h10"/></svg>
    <span>{pending ? "Signing out…" : "Sign out"}</span>
  </button>;
}

export function ConfirmSignOut() {
  return <form action={previewSignOut} className="minimal-signout-form" onSubmit={event => {
    if (!window.confirm("Sign out of Acadyra?")) event.preventDefault();
  }}><SignOutButton/></form>;
}
